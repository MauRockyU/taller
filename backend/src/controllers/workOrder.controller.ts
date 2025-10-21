import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import { AppError } from '../middlewares/errorHandler';
import { logger } from '../utils/logger';
import { WorkOrderStatus, WorkOrderPriority, ItemType } from '@prisma/client';
import crypto from 'crypto';

/**
 * Controlador de Órdenes de Trabajo
 * Maneja el ciclo completo de órdenes de trabajo con estados y transiciones
 */

// ============================================
// SCHEMAS DE VALIDACIÓN
// ============================================

const workOrderItemSchema = z.object({
  type: z.nativeEnum(ItemType),
  description: z.string().min(3),
  quantity: z.number().int().positive(),
  unitPrice: z.number().positive(),
  discount: z.number().min(0).max(100).default(0),
  productId: z.string().uuid().optional(),
});

const createWorkOrderSchema = z.object({
  customerId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  description: z.string().min(10, 'Descripción muy corta'),
  priority: z.nativeEnum(WorkOrderPriority).default('NORMAL'),
  estimatedCompletionDate: z.string().datetime().optional(),
  internalNotes: z.string().optional(),
  items: z.array(workOrderItemSchema).min(1, 'Debe incluir al menos un item'),
});

const updateWorkOrderSchema = z.object({
  description: z.string().min(10).optional(),
  priority: z.nativeEnum(WorkOrderPriority).optional(),
  estimatedCompletionDate: z.string().datetime().optional(),
  internalNotes: z.string().optional(),
  items: z.array(workOrderItemSchema).optional(),
});

const changeStatusSchema = z.object({
  newStatus: z.nativeEnum(WorkOrderStatus),
  notes: z.string().optional(),
});

// ============================================
// UTILIDADES
// ============================================

/**
 * Genera un código único de tracking para la orden
 */
function generateTrackingCode(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `OT-${timestamp}-${random}`;
}

/**
 * Calcula el total de la orden a partir de los items
 */
function calculateOrderTotal(items: any[]): {
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
} {
  let subtotal = 0;
  let discountAmount = 0;

  items.forEach(item => {
    const itemSubtotal = item.quantity * item.unitPrice;
    const itemDiscount = itemSubtotal * (item.discount / 100);

    subtotal += itemSubtotal;
    discountAmount += itemDiscount;
  });

  const totalAmount = subtotal - discountAmount;

  return {
    subtotal,
    discountAmount,
    totalAmount,
  };
}

/**
 * Valida transición de estados
 * Define qué estados son válidos desde el estado actual
 */
function isValidStatusTransition(currentStatus: WorkOrderStatus, newStatus: WorkOrderStatus): boolean {
  const validTransitions: Record<WorkOrderStatus, WorkOrderStatus[]> = {
    RECIBIDO: ['EN_DIAGNOSTICO', 'CANCELADO'],
    EN_DIAGNOSTICO: ['ESPERANDO_APROBACION', 'ESPERANDO_REPUESTO', 'CANCELADO'],
    ESPERANDO_APROBACION: ['EN_REPARACION', 'RECHAZADO', 'CANCELADO'],
    ESPERANDO_REPUESTO: ['EN_REPARACION', 'CANCELADO'],
    EN_REPARACION: ['LISTO_PARA_ENTREGAR', 'ESPERANDO_REPUESTO', 'CANCELADO'],
    LISTO_PARA_ENTREGAR: ['ENTREGADO', 'EN_REPARACION'],
    ENTREGADO: [],
    RECHAZADO: [],
    CANCELADO: [],
  };

  return validTransitions[currentStatus]?.includes(newStatus) || false;
}

// ============================================
// CONTROLADORES
// ============================================

/**
 * Crear nueva orden de trabajo
 * POST /api/work-orders
 */
export async function createWorkOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = createWorkOrderSchema.parse(req.body);
    const userId = req.user!.userId;

    // Verificar que cliente y vehículo existen
    const [customer, vehicle] = await Promise.all([
      prisma.customer.findUnique({ where: { id: validatedData.customerId } }),
      prisma.vehicle.findUnique({ where: { id: validatedData.vehicleId } }),
    ]);

    if (!customer) {
      throw new AppError('Cliente no encontrado', 404);
    }

    if (!vehicle) {
      throw new AppError('Vehículo no encontrado', 404);
    }

    if (vehicle.customerId !== validatedData.customerId) {
      throw new AppError('El vehículo no pertenece a este cliente', 400);
    }

    // Calcular totales
    const { subtotal, discountAmount, totalAmount } = calculateOrderTotal(validatedData.items);

    // Generar número de orden y código de tracking
    const orderNumber = generateTrackingCode();

    // Crear orden con items en transacción
    const workOrder = await prisma.$transaction(async (tx) => {
      // Crear la orden
      const order = await tx.workOrder.create({
        data: {
          orderNumber,
          customerId: validatedData.customerId,
          vehicleId: validatedData.vehicleId,
          description: validatedData.description,
          priority: validatedData.priority,
          status: 'RECIBIDO',
          subtotal,
          discountAmount,
          totalAmount,
          estimatedCompletionDate: validatedData.estimatedCompletionDate
            ? new Date(validatedData.estimatedCompletionDate)
            : undefined,
          internalNotes: validatedData.internalNotes,
          createdByUserId: userId,
        },
      });

      // Crear los items
      await tx.workOrderItem.createMany({
        data: validatedData.items.map(item => ({
          workOrderId: order.id,
          type: item.type,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
          subtotal: item.quantity * item.unitPrice,
          total: (item.quantity * item.unitPrice) * (1 - item.discount / 100),
          productId: item.productId,
        })),
      });

      // Crear historial de estado
      await tx.workOrderStatusHistory.create({
        data: {
          workOrderId: order.id,
          status: 'RECIBIDO',
          notes: 'Orden de trabajo creada',
          changedByUserId: userId,
        },
      });

      return order;
    });

    // Obtener orden completa
    const completeOrder = await prisma.workOrder.findUnique({
      where: { id: workOrder.id },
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
        vehicle: {
          select: {
            id: true,
            licensePlate: true,
            brand: true,
            model: true,
            year: true,
          },
        },
        items: true,
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    logger.info(`Orden de trabajo creada: ${workOrder.id} - ${orderNumber}`);

    res.status(201).json({
      status: 'success',
      data: completeOrder,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Listar órdenes de trabajo con filtros
 * GET /api/work-orders?status=EN_REPARACION&page=1&limit=10
 */
export async function getWorkOrders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const status = req.query.status as WorkOrderStatus;
    const customerId = req.query.customerId as string;
    const vehicleId = req.query.vehicleId as string;
    const search = req.query.search as string;

    const skip = (page - 1) * limit;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (vehicleId) {
      where.vehicleId = vehicleId;
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const total = await prisma.workOrder.count({ where });

    const workOrders = await prisma.workOrder.findMany({
      where,
      skip,
      take: limit,
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        vehicle: {
          select: {
            id: true,
            licensePlate: true,
            brand: true,
            model: true,
          },
        },
        assignedTo: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        _count: {
          select: {
            items: true,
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
        workOrders,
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
 * Obtener orden de trabajo por ID
 * GET /api/work-orders/:id
 */
export async function getWorkOrderById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const workOrder = await prisma.workOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        vehicle: true,
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
        },
        assignedTo: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        statusHistory: {
          orderBy: {
            changedAt: 'desc',
          },
          include: {
            changedBy: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        inspections: {
          include: {
            photos: true,
          },
        },
      },
    });

    if (!workOrder) {
      throw new AppError('Orden de trabajo no encontrada', 404);
    }

    res.status(200).json({
      status: 'success',
      data: workOrder,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Actualizar orden de trabajo
 * PUT /api/work-orders/:id
 */
export async function updateWorkOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const validatedData = updateWorkOrderSchema.parse(req.body);

    const workOrder = await prisma.workOrder.findUnique({
      where: { id },
    });

    if (!workOrder) {
      throw new AppError('Orden de trabajo no encontrada', 404);
    }

    // No permitir edición si está entregada o cancelada
    if (['ENTREGADO', 'CANCELADO', 'RECHAZADO'].includes(workOrder.status)) {
      throw new AppError('No se puede editar una orden finalizada', 400);
    }

    let updateData: any = {
      description: validatedData.description,
      priority: validatedData.priority,
      estimatedCompletionDate: validatedData.estimatedCompletionDate
        ? new Date(validatedData.estimatedCompletionDate)
        : undefined,
      internalNotes: validatedData.internalNotes,
    };

    // Si se actualizan los items, recalcular totales
    if (validatedData.items) {
      const { subtotal, discountAmount, totalAmount } = calculateOrderTotal(validatedData.items);

      updateData.subtotal = subtotal;
      updateData.discountAmount = discountAmount;
      updateData.totalAmount = totalAmount;

      // Actualizar items en transacción
      await prisma.$transaction(async (tx) => {
        // Eliminar items anteriores
        await tx.workOrderItem.deleteMany({
          where: { workOrderId: id },
        });

        // Crear nuevos items
        await tx.workOrderItem.createMany({
          data: validatedData.items!.map(item => ({
            workOrderId: id,
            type: item.type,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
            subtotal: item.quantity * item.unitPrice,
            total: (item.quantity * item.unitPrice) * (1 - item.discount / 100),
            productId: item.productId,
          })),
        });

        // Actualizar orden
        await tx.workOrder.update({
          where: { id },
          data: updateData,
        });
      });
    } else {
      await prisma.workOrder.update({
        where: { id },
        data: updateData,
      });
    }

    const updatedWorkOrder = await prisma.workOrder.findUnique({
      where: { id },
      include: {
        items: true,
        customer: true,
        vehicle: true,
      },
    });

    logger.info(`Orden de trabajo actualizada: ${id}`);

    res.status(200).json({
      status: 'success',
      data: updatedWorkOrder,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cambiar estado de la orden
 * PATCH /api/work-orders/:id/status
 */
export async function changeStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const { newStatus, notes } = changeStatusSchema.parse(req.body);
    const userId = req.user!.userId;

    const workOrder = await prisma.workOrder.findUnique({
      where: { id },
    });

    if (!workOrder) {
      throw new AppError('Orden de trabajo no encontrada', 404);
    }

    // Validar transición de estado
    if (!isValidStatusTransition(workOrder.status, newStatus)) {
      throw new AppError(
        `No se puede cambiar de ${workOrder.status} a ${newStatus}`,
        400
      );
    }

    // Actualizar orden y crear historial
    await prisma.$transaction(async (tx) => {
      // Actualizar estado
      const updateData: any = { status: newStatus };

      if (newStatus === 'ENTREGADO') {
        updateData.completedAt = new Date();
      }

      await tx.workOrder.update({
        where: { id },
        data: updateData,
      });

      // Crear registro en historial
      await tx.workOrderStatusHistory.create({
        data: {
          workOrderId: id,
          status: newStatus,
          notes,
          changedByUserId: userId,
        },
      });
    });

    const updatedWorkOrder = await prisma.workOrder.findUnique({
      where: { id },
      include: {
        statusHistory: {
          orderBy: { changedAt: 'desc' },
          take: 5,
        },
      },
    });

    logger.info(`Estado cambiado: ${workOrder.orderNumber} - ${newStatus}`);

    res.status(200).json({
      status: 'success',
      data: updatedWorkOrder,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Asignar mecánico a la orden
 * PATCH /api/work-orders/:id/assign
 */
export async function assignMechanic(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const { mechanicId } = z.object({ mechanicId: z.string().uuid() }).parse(req.body);

    const [workOrder, mechanic] = await Promise.all([
      prisma.workOrder.findUnique({ where: { id } }),
      prisma.user.findUnique({ where: { id: mechanicId } }),
    ]);

    if (!workOrder) {
      throw new AppError('Orden de trabajo no encontrada', 404);
    }

    if (!mechanic || mechanic.role !== 'MECANICO') {
      throw new AppError('Mecánico no encontrado', 404);
    }

    const updatedWorkOrder = await prisma.workOrder.update({
      where: { id },
      data: { assignedToUserId: mechanicId },
      include: {
        assignedTo: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    logger.info(`Mecánico asignado: OT ${workOrder.orderNumber} -> ${mechanic.firstName} ${mechanic.lastName}`);

    res.status(200).json({
      status: 'success',
      data: updatedWorkOrder,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener tracking público de la orden (sin autenticación)
 * GET /api/work-orders/track/:orderNumber
 */
export async function trackOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { orderNumber } = req.params;

    const workOrder = await prisma.workOrder.findUnique({
      where: { orderNumber },
      select: {
        orderNumber: true,
        status: true,
        description: true,
        createdAt: true,
        estimatedCompletionDate: true,
        vehicle: {
          select: {
            licensePlate: true,
            brand: true,
            model: true,
            year: true,
          },
        },
        statusHistory: {
          orderBy: { changedAt: 'asc' },
          select: {
            status: true,
            notes: true,
            changedAt: true,
          },
        },
      },
    });

    if (!workOrder) {
      throw new AppError('Orden de trabajo no encontrada', 404);
    }

    res.status(200).json({
      status: 'success',
      data: workOrder,
    });
  } catch (error) {
    next(error);
  }
}
