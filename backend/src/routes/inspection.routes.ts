import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import {
  createInspection,
  getInspections,
  getInspectionById,
  updateInspection,
  addPhotos,
  deletePhoto,
  deleteInspection,
  getInspectionStats,
  getChecklistTemplate,
  uploadPhotos,
} from '../controllers/inspection.controller';

const router = Router();

/**
 * @route   GET /api/inspections/checklist-template
 * @desc    Obtener template de checklist predeterminado
 * @access  Private
 */
router.get('/checklist-template', authenticate, getChecklistTemplate);

// El resto de las rutas requieren autenticación
router.use(authenticate);

/**
 * @route   GET /api/inspections
 * @desc    Listar inspecciones con filtros
 * @access  Private
 * @query   vehicleId, workOrderId, status, inspectorUserId, page, limit
 */
router.get('/', getInspections);

/**
 * @route   POST /api/inspections
 * @desc    Crear nueva inspección
 * @access  Private (Admin, Recepcionista, Mecánico)
 */
router.post(
  '/',
  authorize(['ADMIN', 'RECEPCIONISTA', 'MECANICO']),
  createInspection
);

/**
 * @route   GET /api/inspections/:id
 * @desc    Obtener inspección completa por ID
 * @access  Private
 */
router.get('/:id', getInspectionById);

/**
 * @route   GET /api/inspections/:id/stats
 * @desc    Obtener estadísticas de la inspección
 * @access  Private
 */
router.get('/:id/stats', getInspectionStats);

/**
 * @route   PUT /api/inspections/:id
 * @desc    Actualizar inspección
 * @access  Private (Admin, Recepcionista, Mecánico)
 */
router.put(
  '/:id',
  authorize(['ADMIN', 'RECEPCIONISTA', 'MECANICO']),
  updateInspection
);

/**
 * @route   POST /api/inspections/:id/photos
 * @desc    Agregar fotos a la inspección (multipart/form-data)
 * @access  Private (Admin, Recepcionista, Mecánico)
 */
router.post(
  '/:id/photos',
  authorize(['ADMIN', 'RECEPCIONISTA', 'MECANICO']),
  uploadPhotos,
  addPhotos
);

/**
 * @route   DELETE /api/inspections/:id/photos/:photoId
 * @desc    Eliminar foto de la inspección
 * @access  Private (Admin, Recepcionista, Mecánico)
 */
router.delete(
  '/:id/photos/:photoId',
  authorize(['ADMIN', 'RECEPCIONISTA', 'MECANICO']),
  deletePhoto
);

/**
 * @route   DELETE /api/inspections/:id
 * @desc    Eliminar inspección completa
 * @access  Private (Admin)
 */
router.delete('/:id', authorize(['ADMIN']), deleteInspection);

export default router;
