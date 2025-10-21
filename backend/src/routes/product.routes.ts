import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  createInventoryMovement,
  getInventoryMovements,
  getLowStockProducts,
  getInventoryStats,
  getCategories,
} from '../controllers/product.controller';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// ============================================
// RUTAS DE PRODUCTOS
// ============================================

/**
 * @route   GET /api/products
 * @desc    Listar productos con filtros
 * @access  Private
 * @query   page, limit, category, lowStock, search, isActive
 */
router.get('/', getProducts);

/**
 * @route   GET /api/products/categories
 * @desc    Obtener lista de categorías
 * @access  Private
 */
router.get('/categories', getCategories);

/**
 * @route   POST /api/products
 * @desc    Crear nuevo producto
 * @access  Private (Admin, Vendedor)
 */
router.post('/', authorize(['ADMIN', 'VENDEDOR']), createProduct);

/**
 * @route   GET /api/products/:id
 * @desc    Obtener producto por ID con historial
 * @access  Private
 */
router.get('/:id', getProductById);

/**
 * @route   PUT /api/products/:id
 * @desc    Actualizar producto
 * @access  Private (Admin, Vendedor)
 */
router.put('/:id', authorize(['ADMIN', 'VENDEDOR']), updateProduct);

/**
 * @route   DELETE /api/products/:id
 * @desc    Eliminar producto (soft delete)
 * @access  Private (Admin)
 */
router.delete('/:id', authorize(['ADMIN']), deleteProduct);

// ============================================
// RUTAS DE INVENTARIO
// ============================================

/**
 * @route   GET /api/products/inventory/stats
 * @desc    Obtener estadísticas generales de inventario
 * @access  Private (Admin, Vendedor)
 */
router.get('/inventory/stats', authorize(['ADMIN', 'VENDEDOR']), getInventoryStats);

/**
 * @route   GET /api/products/inventory/low-stock
 * @desc    Obtener productos con stock bajo
 * @access  Private (Admin, Vendedor)
 */
router.get('/inventory/low-stock', authorize(['ADMIN', 'VENDEDOR']), getLowStockProducts);

/**
 * @route   GET /api/products/inventory/movements
 * @desc    Obtener historial de movimientos de inventario
 * @access  Private (Admin, Vendedor)
 * @query   productId, type, page, limit
 */
router.get('/inventory/movements', authorize(['ADMIN', 'VENDEDOR']), getInventoryMovements);

/**
 * @route   POST /api/products/inventory/movement
 * @desc    Registrar movimiento de inventario (entrada/salida)
 * @access  Private (Admin, Vendedor)
 */
router.post('/inventory/movement', authorize(['ADMIN', 'VENDEDOR']), createInventoryMovement);

export default router;
