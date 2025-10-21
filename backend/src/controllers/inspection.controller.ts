import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import { AppError } from '../middlewares/errorHandler';
import { logger } from '../utils/logger';
import { uploadFile, deleteFile, deleteMultipleFiles } from '../services/storage.service';
import multer from 'multer';
import { InspectionStatus } from '@prisma/client';

/**
 * Controlador de Inspecciones
 * Maneja inspecciones de vehículos con upload de fotos y checklist
 */

// ============================================
// CONFIGURACIÓN DE MULTER PARA UPLOAD
// ============================================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 10, // Máximo 10 fotos por inspección
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de archivo no permitido. Solo: JPEG, PNG, WebP'));
    }
  },
});

export const uploadPhotos = upload.array('photos', 10);

// ============================================
// SCHEMAS DE VALIDACIÓN
// ============================================

const checklistItemSchema = z.object({
  item: z.string().min(3),
  status: z.enum(['OK', 'ATENCION', 'DEFICIENTE', 'NO_APLICA']),
  notes: z.string().optional(),
});

const createInspectionSchema = z.object({
  vehicleId: z.string().uuid(),
  workOrderId: z.string().uuid().optional(),
  inspectorUserId: z.string().uuid(),
  status: z.nativeEnum(InspectionStatus).default('EN_PROGRESO'),
  generalNotes: z.string().optional(),
  recommendations: z.string().optional(),
  checklist: z.array(checklistItemSchema).optional(),
});

const updateInspectionSchema = z.object({
  status: z.nativeEnum(InspectionStatus).optional(),
  generalNotes: z.string().optional(),
  recommendations: z.string().optional(),
  checklist: z.array(checklistItemSchema).optional(),
});

const addPhotoSchema = z.object({
  description: z.string().optional(),
  category: z.enum(['EXTERIOR', 'INTERIOR', 'MOTOR', 'NEUMATICOS', 'FRENOS', 'SUSPENSION', 'OTRO']).default('OTRO'),
});

// ============================================
// CONTROLADORES
// ============================================

/**
 * Crear nueva inspección (sin fotos inicialmente)
 * POST /api/inspections
 */
export async function createInspection(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = createInspectionSchema.parse(req.body);

    // Verificar que el vehículo existe
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: validatedData.vehicleId },
    });

    if (!vehicle) {
      throw new AppError('Vehículo no encontrado', 404);
    }

    // Verificar que el inspector existe y es mecánico
    const inspector = await prisma.user.findUnique({
      where: { id: validatedData.inspectorUserId },
    });

    if (!inspector || inspector.role !== 'MECANICO') {
      throw new AppError('Inspector inválido', 400);
    }

    // Si hay orden de trabajo, verificarla
    if (validatedData.workOrderId) {
      const workOrder = await prisma.workOrder.findUnique({
        where: { id: validatedData.workOrderId },
      });

      if (!workOrder) {
        throw new AppError('Orden de trabajo no encontrada', 404);
      }

      if (workOrder.vehicleId !== validatedData.vehicleId) {
        throw new AppError('La orden no corresponde a este vehículo', 400);
      }
    }

    // Crear inspección
    const inspection = await prisma.$transaction(async (tx) => {
      const newInspection = await tx.inspection.create({
        data: {
          vehicleId: validatedData.vehicleId,
          workOrderId: validatedData.workOrderId,
          inspectorUserId: validatedData.inspectorUserId,
          status: validatedData.status,
          generalNotes: validatedData.generalNotes,
          recommendations: validatedData.recommendations,
        },
        include: {
          vehicle: {
            select: {
              licensePlate: true,
              brand: true,
              model: true,
              year: true,
            },
          },
          inspector: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
      });

      // Crear items del checklist si existen
      if (validatedData.checklist && validatedData.checklist.length > 0) {
        await tx.inspectionChecklistItem.createMany({
          data: validatedData.checklist.map(item => ({
            inspectionId: newInspection.id,
            item: item.item,
            status: item.status,
            notes: item.notes,
          })),
        });
      }

      return newInspection;
    });

    logger.info(`Inspección creada: ${inspection.id} - Vehículo ${vehicle.licensePlate}`);

    res.status(201).json({
      status: 'success',
      data: inspection,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Listar inspecciones con filtros
 * GET /api/inspections?vehicleId=xxx&workOrderId=xxx&status=COMPLETADA
 */
export async function getInspections(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const vehicleId = req.query.vehicleId as string;
    const workOrderId = req.query.workOrderId as string;
    const status = req.query.status as InspectionStatus;
    const inspectorUserId = req.query.inspectorUserId as string;

    const skip = (page - 1) * limit;

    const where: any = {};

    if (vehicleId) where.vehicleId = vehicleId;
    if (workOrderId) where.workOrderId = workOrderId;
    if (status) where.status = status;
    if (inspectorUserId) where.inspectorUserId = inspectorUserId;

    const total = await prisma.inspection.count({ where });

    const inspections = await prisma.inspection.findMany({
      where,
      skip,
      take: limit,
      include: {
        vehicle: {
          select: {
            id: true,
            licensePlate: true,
            brand: true,
            model: true,
            year: true,
          },
        },
        inspector: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        workOrder: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
          },
        },
        _count: {
          select: {
            photos: true,
            checklistItems: true,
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
        inspections,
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
 * Obtener inspección por ID con fotos y checklist
 * GET /api/inspections/:id
 */
export async function getInspectionById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const inspection = await prisma.inspection.findUnique({
      where: { id },
      include: {
        vehicle: {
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
        },
        inspector: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        workOrder: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            description: true,
          },
        },
        photos: {
          orderBy: {
            createdAt: 'asc',
          },
        },
        checklistItems: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });

    if (!inspection) {
      throw new AppError('Inspección no encontrada', 404);
    }

    res.status(200).json({
      status: 'success',
      data: inspection,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Actualizar inspección
 * PUT /api/inspections/:id
 */
export async function updateInspection(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const validatedData = updateInspectionSchema.parse(req.body);

    const inspection = await prisma.inspection.findUnique({
      where: { id },
    });

    if (!inspection) {
      throw new AppError('Inspección no encontrada', 404);
    }

    // No permitir editar inspecciones finalizadas
    if (inspection.status === 'COMPLETADA') {
      throw new AppError('No se puede editar una inspección completada', 400);
    }

    // Actualizar inspección y checklist
    const updatedInspection = await prisma.$transaction(async (tx) => {
      // Actualizar la inspección
      const updated = await tx.inspection.update({
        where: { id },
        data: {
          status: validatedData.status,
          generalNotes: validatedData.generalNotes,
          recommendations: validatedData.recommendations,
          completedAt: validatedData.status === 'COMPLETADA' ? new Date() : null,
        },
      });

      // Si hay checklist, reemplazar items
      if (validatedData.checklist) {
        // Eliminar items anteriores
        await tx.inspectionChecklistItem.deleteMany({
          where: { inspectionId: id },
        });

        // Crear nuevos items
        if (validatedData.checklist.length > 0) {
          await tx.inspectionChecklistItem.createMany({
            data: validatedData.checklist.map(item => ({
              inspectionId: id,
              item: item.item,
              status: item.status,
              notes: item.notes,
            })),
          });
        }
      }

      return updated;
    });

    // Obtener inspección completa
    const completeInspection = await prisma.inspection.findUnique({
      where: { id },
      include: {
        checklistItems: true,
        photos: true,
      },
    });

    logger.info(`Inspección actualizada: ${id}`);

    res.status(200).json({
      status: 'success',
      data: completeInspection,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Agregar fotos a la inspección
 * POST /api/inspections/:id/photos
 * Multipart form-data con campo 'photos' (array de archivos)
 */
export async function addPhotos(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const files = req.files as Express.Multer.File[];

    if (!files || files.length === 0) {
      throw new AppError('No se proporcionaron fotos', 400);
    }

    const inspection = await prisma.inspection.findUnique({
      where: { id },
    });

    if (!inspection) {
      throw new AppError('Inspección no encontrada', 404);
    }

    // Validar metadata de fotos
    const photoMetadata = addPhotoSchema.parse(req.body);

    // Upload de fotos a MinIO y crear registros en BD
    const uploadedPhotos = [];

    for (const file of files) {
      try {
        // Subir a MinIO
        const uploadResult = await uploadFile(file.buffer, {
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          folder: `inspections/${inspection.id}`,
        });

        // Crear registro en BD
        const photo = await prisma.photo.create({
          data: {
            inspectionId: id,
            url: uploadResult.url,
            storageKey: uploadResult.key,
            description: photoMetadata.description,
            category: photoMetadata.category,
            fileSize: file.size,
            mimeType: file.mimetype,
          },
        });

        uploadedPhotos.push(photo);
      } catch (error) {
        logger.error(`Error al subir foto: ${file.originalname}`, error);
        // Continuar con las demás fotos
      }
    }

    if (uploadedPhotos.length === 0) {
      throw new AppError('No se pudo subir ninguna foto', 500);
    }

    logger.info(`${uploadedPhotos.length} fotos agregadas a inspección ${id}`);

    res.status(201).json({
      status: 'success',
      data: {
        uploaded: uploadedPhotos.length,
        total: files.length,
        photos: uploadedPhotos,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Eliminar foto de la inspección
 * DELETE /api/inspections/:id/photos/:photoId
 */
export async function deletePhoto(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id, photoId } = req.params;

    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
    });

    if (!photo) {
      throw new AppError('Foto no encontrada', 404);
    }

    if (photo.inspectionId !== id) {
      throw new AppError('La foto no pertenece a esta inspección', 400);
    }

    // Eliminar de MinIO
    try {
      await deleteFile(photo.storageKey);
    } catch (error) {
      logger.error('Error al eliminar archivo de MinIO', error);
      // Continuar aunque falle el delete en MinIO
    }

    // Eliminar registro de BD
    await prisma.photo.delete({
      where: { id: photoId },
    });

    logger.info(`Foto eliminada: ${photoId} de inspección ${id}`);

    res.status(200).json({
      status: 'success',
      message: 'Foto eliminada correctamente',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Eliminar inspección completa
 * DELETE /api/inspections/:id
 */
export async function deleteInspection(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const inspection = await prisma.inspection.findUnique({
      where: { id },
      include: {
        photos: true,
      },
    });

    if (!inspection) {
      throw new AppError('Inspección no encontrada', 404);
    }

    // Eliminar fotos de MinIO
    if (inspection.photos.length > 0) {
      const storageKeys = inspection.photos.map(photo => photo.storageKey);
      try {
        await deleteMultipleFiles(storageKeys);
      } catch (error) {
        logger.error('Error al eliminar fotos de MinIO', error);
      }
    }

    // Eliminar inspección (cascade eliminará fotos y checklist)
    await prisma.inspection.delete({
      where: { id },
    });

    logger.info(`Inspección eliminada: ${id}`);

    res.status(200).json({
      status: 'success',
      message: 'Inspección eliminada correctamente',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener estadísticas de inspección
 * GET /api/inspections/:id/stats
 */
export async function getInspectionStats(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const inspection = await prisma.inspection.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            photos: true,
            checklistItems: true,
          },
        },
        checklistItems: true,
      },
    });

    if (!inspection) {
      throw new AppError('Inspección no encontrada', 404);
    }

    // Calcular estadísticas del checklist
    const checklistStats = {
      total: inspection.checklistItems.length,
      ok: inspection.checklistItems.filter(item => item.status === 'OK').length,
      atencion: inspection.checklistItems.filter(item => item.status === 'ATENCION').length,
      deficiente: inspection.checklistItems.filter(item => item.status === 'DEFICIENTE').length,
      noAplica: inspection.checklistItems.filter(item => item.status === 'NO_APLICA').length,
    };

    res.status(200).json({
      status: 'success',
      data: {
        inspectionStatus: inspection.status,
        photosCount: inspection._count.photos,
        checklistStats,
        completedAt: inspection.completedAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener checklist template predeterminado
 * GET /api/inspections/checklist-template
 */
export async function getChecklistTemplate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Template estándar de checklist para vehículos
    const template = [
      // Exterior
      { category: 'EXTERIOR', item: 'Estado de la pintura', status: 'OK' },
      { category: 'EXTERIOR', item: 'Parabrisas y vidrios', status: 'OK' },
      { category: 'EXTERIOR', item: 'Espejos retrovisores', status: 'OK' },
      { category: 'EXTERIOR', item: 'Luces delanteras', status: 'OK' },
      { category: 'EXTERIOR', item: 'Luces traseras', status: 'OK' },
      { category: 'EXTERIOR', item: 'Plumillas limpiaparabrisas', status: 'OK' },

      // Neumáticos
      { category: 'NEUMATICOS', item: 'Neumático delantero izquierdo', status: 'OK' },
      { category: 'NEUMATICOS', item: 'Neumático delantero derecho', status: 'OK' },
      { category: 'NEUMATICOS', item: 'Neumático trasero izquierdo', status: 'OK' },
      { category: 'NEUMATICOS', item: 'Neumático trasero derecho', status: 'OK' },
      { category: 'NEUMATICOS', item: 'Neumático de repuesto', status: 'OK' },
      { category: 'NEUMATICOS', item: 'Presión de neumáticos', status: 'OK' },

      // Motor
      { category: 'MOTOR', item: 'Nivel de aceite', status: 'OK' },
      { category: 'MOTOR', item: 'Nivel de refrigerante', status: 'OK' },
      { category: 'MOTOR', item: 'Nivel de líquido de frenos', status: 'OK' },
      { category: 'MOTOR', item: 'Batería', status: 'OK' },
      { category: 'MOTOR', item: 'Correa de distribución', status: 'OK' },
      { category: 'MOTOR', item: 'Filtro de aire', status: 'OK' },

      // Frenos
      { category: 'FRENOS', item: 'Pastillas de freno delanteras', status: 'OK' },
      { category: 'FRENOS', item: 'Pastillas de freno traseras', status: 'OK' },
      { category: 'FRENOS', item: 'Discos de freno', status: 'OK' },
      { category: 'FRENOS', item: 'Funcionamiento freno de mano', status: 'OK' },

      // Suspensión
      { category: 'SUSPENSION', item: 'Amortiguadores delanteros', status: 'OK' },
      { category: 'SUSPENSION', item: 'Amortiguadores traseros', status: 'OK' },
      { category: 'SUSPENSION', item: 'Terminales de dirección', status: 'OK' },

      // Interior
      { category: 'INTERIOR', item: 'Estado de los asientos', status: 'OK' },
      { category: 'INTERIOR', item: 'Cinturones de seguridad', status: 'OK' },
      { category: 'INTERIOR', item: 'Tablero de instrumentos', status: 'OK' },
      { category: 'INTERIOR', item: 'Sistema de calefacción/AC', status: 'OK' },
      { category: 'INTERIOR', item: 'Radio y sistema de audio', status: 'OK' },
    ];

    res.status(200).json({
      status: 'success',
      data: template,
    });
  } catch (error) {
    next(error);
  }
}
