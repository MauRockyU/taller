import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import { AppError } from '../middlewares/errorHandler';
import { logger } from '../utils/logger';

/**
 * Controlador de Clientes
 * Maneja todas las operaciones CRUD de clientes del taller
 */

// ============================================
// SCHEMAS DE VALIDACIÓN
// ============================================

// Validación de RUT chileno (formato básico)
const rutRegex = /^\d{7,8}-[\dkK]$/;

const createCustomerSchema = z.object({
  rut: z.string().regex(rutRegex, 'RUT inválido. Formato: 12345678-9'),
  firstName: z.string().min(2, 'Nombre muy corto').max(100),
  lastName: z.string().min(2, 'Apellido muy corto').max(100),
  email: z.string().email('Email inválido'),
  phone: z.string().min(8, 'Teléfono inválido').max(20),
  address: z.string().optional(),
  city: z.string().optional(),
  region: z.string().optional(),
  birthDate: z.string().datetime().optional(),
  notes: z.string().optional(),
});

const updateCustomerSchema = createCustomerSchema.partial().omit({ rut: true });

const querySchema = z.object({
  page: z.string().optional().transform(val => parseInt(val || '1', 10)),
  limit: z.string().optional().transform(val => parseInt(val || '10', 10)),
  search: z.string().optional(),
  isActive: z.enum(['true', 'false']).optional().transform(val => val === 'true'),
});

// ============================================
// CONTROLADORES
// ============================================

/**
 * Crear nuevo cliente
 * POST /api/customers
 */
export async function createCustomer(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = createCustomerSchema.parse(req.body);

    // Verificar si ya existe un cliente con ese RUT o email
    const existingCustomer = await prisma.customer.findFirst({
      where: {
        OR: [
          { rut: validatedData.rut },
          { email: validatedData.email },
        ],
      },
    });

    if (existingCustomer) {
      if (existingCustomer.rut === validatedData.rut) {
        throw new AppError('Ya existe un cliente con ese RUT', 400);
      }
      if (existingCustomer.email === validatedData.email) {
        throw new AppError('Ya existe un cliente con ese email', 400);
      }
    }

    const customer = await prisma.customer.create({
      data: {
        ...validatedData,
        birthDate: validatedData.birthDate ? new Date(validatedData.birthDate) : undefined,
      },
      include: {
        vehicles: true,
      },
    });

    logger.info(`Cliente creado: ${customer.id} - ${customer.firstName} ${customer.lastName}`);

    res.status(201).json({
      status: 'success',
      data: customer,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Listar todos los clientes con paginación y búsqueda
 * GET /api/customers?page=1&limit=10&search=nombre&isActive=true
 */
export async function getCustomers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { page, limit, search, isActive } = querySchema.parse(req.query);

    const skip = (page - 1) * limit;

    // Construir filtros
    const where: any = {};

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { rut: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Obtener total de registros
    const total = await prisma.customer.count({ where });

    // Obtener clientes
    const customers = await prisma.customer.findMany({
      where,
      skip,
      take: limit,
      include: {
        vehicles: {
          select: {
            id: true,
            licensePlate: true,
            brand: true,
            model: true,
            year: true,
          },
        },
        _count: {
          select: {
            workOrders: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    res.status(200).json({
      status: 'success',
      data: {
        customers,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener un cliente por ID
 * GET /api/customers/:id
 */
export async function getCustomerById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        vehicles: {
          include: {
            _count: {
              select: {
                workOrders: true,
                maintenanceLogs: true,
              },
            },
          },
        },
        workOrders: {
          take: 10,
          orderBy: {
            createdAt: 'desc',
          },
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalAmount: true,
            createdAt: true,
            vehicle: {
              select: {
                licensePlate: true,
                brand: true,
                model: true,
              },
            },
          },
        },
        _count: {
          select: {
            workOrders: true,
            quotes: true,
            invoices: true,
          },
        },
      },
    });

    if (!customer) {
      throw new AppError('Cliente no encontrado', 404);
    }

    res.status(200).json({
      status: 'success',
      data: customer,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Actualizar cliente
 * PUT /api/customers/:id
 */
export async function updateCustomer(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const validatedData = updateCustomerSchema.parse(req.body);

    // Verificar que el cliente existe
    const existingCustomer = await prisma.customer.findUnique({
      where: { id },
    });

    if (!existingCustomer) {
      throw new AppError('Cliente no encontrado', 404);
    }

    // Si se está actualizando el email, verificar que no esté en uso
    if (validatedData.email && validatedData.email !== existingCustomer.email) {
      const emailInUse = await prisma.customer.findFirst({
        where: {
          email: validatedData.email,
          id: { not: id },
        },
      });

      if (emailInUse) {
        throw new AppError('Email ya está en uso', 400);
      }
    }

    const updatedCustomer = await prisma.customer.update({
      where: { id },
      data: {
        ...validatedData,
        birthDate: validatedData.birthDate ? new Date(validatedData.birthDate) : undefined,
      },
      include: {
        vehicles: true,
      },
    });

    logger.info(`Cliente actualizado: ${updatedCustomer.id}`);

    res.status(200).json({
      status: 'success',
      data: updatedCustomer,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Eliminar cliente (soft delete)
 * DELETE /api/customers/:id
 */
export async function deleteCustomer(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            workOrders: true,
            vehicles: true,
          },
        },
      },
    });

    if (!customer) {
      throw new AppError('Cliente no encontrado', 404);
    }

    // Verificar si tiene órdenes de trabajo activas
    const activeWorkOrders = await prisma.workOrder.count({
      where: {
        customerId: id,
        status: {
          in: ['RECIBIDO', 'EN_DIAGNOSTICO', 'ESPERANDO_APROBACION', 'EN_REPARACION'],
        },
      },
    });

    if (activeWorkOrders > 0) {
      throw new AppError(
        'No se puede eliminar el cliente. Tiene órdenes de trabajo activas.',
        400
      );
    }

    // Soft delete (marcar como inactivo)
    const deletedCustomer = await prisma.customer.update({
      where: { id },
      data: { isActive: false },
    });

    logger.info(`Cliente eliminado (soft delete): ${deletedCustomer.id}`);

    res.status(200).json({
      status: 'success',
      message: 'Cliente desactivado correctamente',
      data: deletedCustomer,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Reactivar cliente
 * PATCH /api/customers/:id/reactivate
 */
export async function reactivateCustomer(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id },
    });

    if (!customer) {
      throw new AppError('Cliente no encontrado', 404);
    }

    if (customer.isActive) {
      throw new AppError('El cliente ya está activo', 400);
    }

    const reactivatedCustomer = await prisma.customer.update({
      where: { id },
      data: { isActive: true },
    });

    logger.info(`Cliente reactivado: ${reactivatedCustomer.id}`);

    res.status(200).json({
      status: 'success',
      message: 'Cliente reactivado correctamente',
      data: reactivatedCustomer,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener estadísticas del cliente
 * GET /api/customers/:id/stats
 */
export async function getCustomerStats(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id },
    });

    if (!customer) {
      throw new AppError('Cliente no encontrado', 404);
    }

    const [
      totalWorkOrders,
      completedWorkOrders,
      totalSpent,
      vehiclesCount,
    ] = await Promise.all([
      prisma.workOrder.count({ where: { customerId: id } }),
      prisma.workOrder.count({ where: { customerId: id, status: 'ENTREGADO' } }),
      prisma.workOrder.aggregate({
        where: { customerId: id, status: 'ENTREGADO' },
        _sum: { totalAmount: true },
      }),
      prisma.vehicle.count({ where: { customerId: id } }),
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        totalWorkOrders,
        completedWorkOrders,
        pendingWorkOrders: totalWorkOrders - completedWorkOrders,
        totalSpent: totalSpent._sum.totalAmount || 0,
        vehiclesCount,
      },
    });
  } catch (error) {
    next(error);
  }
}
