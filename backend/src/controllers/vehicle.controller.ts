import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import { AppError } from '../middlewares/errorHandler';
import { logger } from '../utils/logger';
import { VehicleType } from '@prisma/client';

/**
 * Controlador de Vehículos
 * Maneja operaciones CRUD de vehículos y su historial
 */

// ============================================
// SCHEMAS DE VALIDACIÓN
// ============================================

const createVehicleSchema = z.object({
  customerId: z.string().uuid('ID de cliente inválido'),
  licensePlate: z.string().min(6, 'Patente inválida').max(10).toUpperCase(),
  brand: z.string().min(2, 'Marca requerida'),
  model: z.string().min(1, 'Modelo requerido'),
  year: z.number().int().min(1900).max(new Date().getFullYear() + 1),
  vin: z.string().optional(),
  color: z.string().optional(),
  type: z.nativeEnum(VehicleType).default('AUTO'),
  engineNumber: z.string().optional(),
  kilometers: z.number().int().min(0).default(0),
  fuelType: z.enum(['GASOLINA', 'DIESEL', 'ELECTRICO', 'HIBRIDO', 'GAS']).optional(),
  transmission: z.enum(['MANUAL', 'AUTOMATICA', 'CVT']).optional(),
  notes: z.string().optional(),
});

const updateVehicleSchema = createVehicleSchema.partial().omit({
  customerId: true,
  licensePlate: true
});

const updateKilometersSchema = z.object({
  kilometers: z.number().int().min(0),
  notes: z.string().optional(),
});

// ============================================
// CONTROLADORES
// ============================================

/**
 * Crear nuevo vehículo
 * POST /api/vehicles
 */
export async function createVehicle(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = createVehicleSchema.parse(req.body);

    // Verificar que el cliente existe
    const customer = await prisma.customer.findUnique({
      where: { id: validatedData.customerId },
    });

    if (!customer) {
      throw new AppError('Cliente no encontrado', 404);
    }

    // Verificar que no existe otro vehículo con la misma patente
    const existingVehicle = await prisma.vehicle.findUnique({
      where: { licensePlate: validatedData.licensePlate },
    });

    if (existingVehicle) {
      throw new AppError('Ya existe un vehículo con esa patente', 400);
    }

    // Verificar VIN si se proporciona
    if (validatedData.vin) {
      const existingVin = await prisma.vehicle.findUnique({
        where: { vin: validatedData.vin },
      });

      if (existingVin) {
        throw new AppError('Ya existe un vehículo con ese VIN', 400);
      }
    }

    const vehicle = await prisma.vehicle.create({
      data: validatedData,
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    logger.info(`Vehículo creado: ${vehicle.id} - ${vehicle.licensePlate}`);

    res.status(201).json({
      status: 'success',
      data: vehicle,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Listar todos los vehículos con paginación
 * GET /api/vehicles?page=1&limit=10&customerId=xxx&search=patente
 */
export async function getVehicles(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const customerId = req.query.customerId as string;
    const search = req.query.search as string;

    const skip = (page - 1) * limit;

    const where: any = {};

    if (customerId) {
      where.customerId = customerId;
    }

    if (search) {
      where.OR = [
        { licensePlate: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
        { vin: { contains: search, mode: 'insensitive' } },
      ];
    }

    const total = await prisma.vehicle.count({ where });

    const vehicles = await prisma.vehicle.findMany({
      where,
      skip,
      take: limit,
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        _count: {
          select: {
            workOrders: true,
            inspections: true,
            maintenanceLogs: true,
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
        vehicles,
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
 * Obtener vehículo por ID con historial completo
 * GET /api/vehicles/:id
 */
export async function getVehicleById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
      include: {
        customer: true,
        workOrders: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalAmount: true,
            description: true,
            createdAt: true,
            completedAt: true,
          },
        },
        inspections: {
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: {
            photos: {
              select: {
                id: true,
                url: true,
                description: true,
              },
            },
          },
        },
        maintenanceLogs: {
          orderBy: { maintenanceDate: 'desc' },
          take: 10,
        },
        _count: {
          select: {
            workOrders: true,
            inspections: true,
            maintenanceLogs: true,
            reminders: true,
          },
        },
      },
    });

    if (!vehicle) {
      throw new AppError('Vehículo no encontrado', 404);
    }

    res.status(200).json({
      status: 'success',
      data: vehicle,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Actualizar vehículo
 * PUT /api/vehicles/:id
 */
export async function updateVehicle(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const validatedData = updateVehicleSchema.parse(req.body);

    const existingVehicle = await prisma.vehicle.findUnique({
      where: { id },
    });

    if (!existingVehicle) {
      throw new AppError('Vehículo no encontrado', 404);
    }

    // Verificar VIN si se está actualizando
    if (validatedData.vin && validatedData.vin !== existingVehicle.vin) {
      const vinInUse = await prisma.vehicle.findFirst({
        where: {
          vin: validatedData.vin,
          id: { not: id },
        },
      });

      if (vinInUse) {
        throw new AppError('VIN ya está en uso', 400);
      }
    }

    const updatedVehicle = await prisma.vehicle.update({
      where: { id },
      data: validatedData,
      include: {
        customer: true,
      },
    });

    logger.info(`Vehículo actualizado: ${updatedVehicle.id}`);

    res.status(200).json({
      status: 'success',
      data: updatedVehicle,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Actualizar kilometraje del vehículo
 * PATCH /api/vehicles/:id/kilometers
 */
export async function updateKilometers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const { kilometers, notes } = updateKilometersSchema.parse(req.body);

    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
    });

    if (!vehicle) {
      throw new AppError('Vehículo no encontrado', 404);
    }

    // Verificar que el nuevo kilometraje sea mayor al actual
    if (kilometers < vehicle.kilometers) {
      throw new AppError(
        `El kilometraje no puede ser menor al actual (${vehicle.kilometers} km)`,
        400
      );
    }

    // Actualizar vehículo y crear log de mantenimiento
    const [updatedVehicle, maintenanceLog] = await prisma.$transaction([
      prisma.vehicle.update({
        where: { id },
        data: { kilometers },
      }),
      prisma.maintenanceLog.create({
        data: {
          vehicleId: id,
          maintenanceType: 'ACTUALIZACION_KM',
          description: notes || `Actualización de kilometraje a ${kilometers} km`,
          maintenanceDate: new Date(),
          kilometers,
        },
      }),
    ]);

    logger.info(`Kilometraje actualizado: ${vehicle.licensePlate} - ${kilometers} km`);

    res.status(200).json({
      status: 'success',
      data: {
        vehicle: updatedVehicle,
        log: maintenanceLog,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Eliminar vehículo
 * DELETE /api/vehicles/:id
 */
export async function deleteVehicle(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            workOrders: true,
          },
        },
      },
    });

    if (!vehicle) {
      throw new AppError('Vehículo no encontrado', 404);
    }

    // Verificar si tiene órdenes de trabajo activas
    const activeWorkOrders = await prisma.workOrder.count({
      where: {
        vehicleId: id,
        status: {
          in: ['RECIBIDO', 'EN_DIAGNOSTICO', 'ESPERANDO_APROBACION', 'EN_REPARACION'],
        },
      },
    });

    if (activeWorkOrders > 0) {
      throw new AppError(
        'No se puede eliminar el vehículo. Tiene órdenes de trabajo activas.',
        400
      );
    }

    await prisma.vehicle.delete({
      where: { id },
    });

    logger.info(`Vehículo eliminado: ${vehicle.id} - ${vehicle.licensePlate}`);

    res.status(200).json({
      status: 'success',
      message: 'Vehículo eliminado correctamente',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener historial de mantenimiento
 * GET /api/vehicles/:id/maintenance-history
 */
export async function getMaintenanceHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
    });

    if (!vehicle) {
      throw new AppError('Vehículo no encontrado', 404);
    }

    const history = await prisma.maintenanceLog.findMany({
      where: { vehicleId: id },
      orderBy: { maintenanceDate: 'desc' },
    });

    res.status(200).json({
      status: 'success',
      data: history,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener recordatorios de mantenimiento pendientes
 * GET /api/vehicles/:id/reminders
 */
export async function getReminders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
    });

    if (!vehicle) {
      throw new AppError('Vehículo no encontrado', 404);
    }

    const reminders = await prisma.reminder.findMany({
      where: {
        vehicleId: id,
        isActive: true,
      },
      orderBy: {
        nextReminderDate: 'asc',
      },
    });

    res.status(200).json({
      status: 'success',
      data: reminders,
    });
  } catch (error) {
    next(error);
  }
}
