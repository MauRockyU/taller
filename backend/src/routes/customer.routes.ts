import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import {
  createCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
  reactivateCustomer,
  getCustomerStats,
} from '../controllers/customer.controller';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

/**
 * @route   GET /api/customers
 * @desc    Listar todos los clientes con paginación
 * @access  Private (Admin, Recepcionista, Mecánico, Vendedor)
 * @query   page, limit, search, isActive
 */
router.get('/', getCustomers);

/**
 * @route   POST /api/customers
 * @desc    Crear nuevo cliente
 * @access  Private (Admin, Recepcionista)
 */
router.post('/', authorize(['ADMIN', 'RECEPCIONISTA']), createCustomer);

/**
 * @route   GET /api/customers/:id
 * @desc    Obtener un cliente por ID con detalles completos
 * @access  Private (Admin, Recepcionista, Mecánico, Vendedor)
 */
router.get('/:id', getCustomerById);

/**
 * @route   GET /api/customers/:id/stats
 * @desc    Obtener estadísticas del cliente
 * @access  Private (Admin, Recepcionista)
 */
router.get('/:id/stats', authorize(['ADMIN', 'RECEPCIONISTA']), getCustomerStats);

/**
 * @route   PUT /api/customers/:id
 * @desc    Actualizar cliente
 * @access  Private (Admin, Recepcionista)
 */
router.put('/:id', authorize(['ADMIN', 'RECEPCIONISTA']), updateCustomer);

/**
 * @route   DELETE /api/customers/:id
 * @desc    Eliminar cliente (soft delete)
 * @access  Private (Admin)
 */
router.delete('/:id', authorize(['ADMIN']), deleteCustomer);

/**
 * @route   PATCH /api/customers/:id/reactivate
 * @desc    Reactivar cliente eliminado
 * @access  Private (Admin)
 */
router.patch('/:id/reactivate', authorize(['ADMIN']), reactivateCustomer);

export default router;
