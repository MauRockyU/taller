import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import {
  createVehicle,
  getVehicles,
  getVehicleById,
  updateVehicle,
  updateKilometers,
  deleteVehicle,
  getMaintenanceHistory,
  getReminders,
} from '../controllers/vehicle.controller';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

/**
 * @route   GET /api/vehicles
 * @desc    Listar todos los vehículos con paginación
 * @access  Private
 * @query   page, limit, customerId, search
 */
router.get('/', getVehicles);

/**
 * @route   POST /api/vehicles
 * @desc    Crear nuevo vehículo
 * @access  Private (Admin, Recepcionista)
 */
router.post('/', authorize(['ADMIN', 'RECEPCIONISTA']), createVehicle);

/**
 * @route   GET /api/vehicles/:id
 * @desc    Obtener vehículo por ID con historial completo
 * @access  Private
 */
router.get('/:id', getVehicleById);

/**
 * @route   GET /api/vehicles/:id/maintenance-history
 * @desc    Obtener historial de mantenimiento del vehículo
 * @access  Private
 */
router.get('/:id/maintenance-history', getMaintenanceHistory);

/**
 * @route   GET /api/vehicles/:id/reminders
 * @desc    Obtener recordatorios de mantenimiento
 * @access  Private
 */
router.get('/:id/reminders', getReminders);

/**
 * @route   PUT /api/vehicles/:id
 * @desc    Actualizar vehículo
 * @access  Private (Admin, Recepcionista, Mecánico)
 */
router.put('/:id', authorize(['ADMIN', 'RECEPCIONISTA', 'MECANICO']), updateVehicle);

/**
 * @route   PATCH /api/vehicles/:id/kilometers
 * @desc    Actualizar kilometraje del vehículo
 * @access  Private (Admin, Recepcionista, Mecánico)
 */
router.patch(
  '/:id/kilometers',
  authorize(['ADMIN', 'RECEPCIONISTA', 'MECANICO']),
  updateKilometers
);

/**
 * @route   DELETE /api/vehicles/:id
 * @desc    Eliminar vehículo
 * @access  Private (Admin)
 */
router.delete('/:id', authorize(['ADMIN']), deleteVehicle);

export default router;
