import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import {
  createWorkOrder,
  getWorkOrders,
  getWorkOrderById,
  updateWorkOrder,
  changeStatus,
  assignMechanic,
  trackOrder,
} from '../controllers/workOrder.controller';

const router = Router();

/**
 * @route   GET /api/work-orders/track/:orderNumber
 * @desc    Tracking público de orden (sin autenticación)
 * @access  Public
 */
router.get('/track/:orderNumber', trackOrder);

// El resto de las rutas requieren autenticación
router.use(authenticate);

/**
 * @route   GET /api/work-orders
 * @desc    Listar órdenes de trabajo con filtros
 * @access  Private
 * @query   status, customerId, vehicleId, page, limit, search
 */
router.get('/', getWorkOrders);

/**
 * @route   POST /api/work-orders
 * @desc    Crear nueva orden de trabajo
 * @access  Private (Admin, Recepcionista)
 */
router.post('/', authorize(['ADMIN', 'RECEPCIONISTA']), createWorkOrder);

/**
 * @route   GET /api/work-orders/:id
 * @desc    Obtener orden de trabajo completa por ID
 * @access  Private
 */
router.get('/:id', getWorkOrderById);

/**
 * @route   PUT /api/work-orders/:id
 * @desc    Actualizar orden de trabajo
 * @access  Private (Admin, Recepcionista)
 */
router.put('/:id', authorize(['ADMIN', 'RECEPCIONISTA']), updateWorkOrder);

/**
 * @route   PATCH /api/work-orders/:id/status
 * @desc    Cambiar estado de la orden
 * @access  Private (Admin, Recepcionista, Mecánico)
 */
router.patch(
  '/:id/status',
  authorize(['ADMIN', 'RECEPCIONISTA', 'MECANICO']),
  changeStatus
);

/**
 * @route   PATCH /api/work-orders/:id/assign
 * @desc    Asignar mecánico a la orden
 * @access  Private (Admin, Recepcionista)
 */
router.patch('/:id/assign', authorize(['ADMIN', 'RECEPCIONISTA']), assignMechanic);

export default router;
