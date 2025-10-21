import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import {
  createSupplier,
  getSuppliers,
  getSupplierById,
  updateSupplier,
  deleteSupplier,
  addProductToSupplier,
  updateSupplierProduct,
  removeProductFromSupplier,
  compareProductPrices,
} from '../controllers/supplier.controller';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// ============================================
// RUTAS DE PROVEEDORES
// ============================================

/**
 * @route   GET /api/suppliers
 * @desc    Listar proveedores con paginación
 * @access  Private
 * @query   page, limit, search, isActive
 */
router.get('/', getSuppliers);

/**
 * @route   GET /api/suppliers/compare/:productId
 * @desc    Comparar precios de un producto entre proveedores
 * @access  Private
 */
router.get('/compare/:productId', compareProductPrices);

/**
 * @route   POST /api/suppliers
 * @desc    Crear nuevo proveedor
 * @access  Private (Admin, Vendedor)
 */
router.post('/', authorize(['ADMIN', 'VENDEDOR']), createSupplier);

/**
 * @route   GET /api/suppliers/:id
 * @desc    Obtener proveedor por ID con productos
 * @access  Private
 */
router.get('/:id', getSupplierById);

/**
 * @route   PUT /api/suppliers/:id
 * @desc    Actualizar proveedor
 * @access  Private (Admin, Vendedor)
 */
router.put('/:id', authorize(['ADMIN', 'VENDEDOR']), updateSupplier);

/**
 * @route   DELETE /api/suppliers/:id
 * @desc    Eliminar proveedor (soft delete)
 * @access  Private (Admin)
 */
router.delete('/:id', authorize(['ADMIN']), deleteSupplier);

// ============================================
// RUTAS DE PRODUCTOS DE PROVEEDORES
// ============================================

/**
 * @route   POST /api/suppliers/:id/products
 * @desc    Agregar producto a proveedor
 * @access  Private (Admin, Vendedor)
 */
router.post(
  '/:id/products',
  authorize(['ADMIN', 'VENDEDOR']),
  addProductToSupplier
);

/**
 * @route   PUT /api/suppliers/:supplierId/products/:productId
 * @desc    Actualizar precio de producto del proveedor
 * @access  Private (Admin, Vendedor)
 */
router.put(
  '/:supplierId/products/:productId',
  authorize(['ADMIN', 'VENDEDOR']),
  updateSupplierProduct
);

/**
 * @route   DELETE /api/suppliers/:supplierId/products/:productId
 * @desc    Eliminar producto de proveedor
 * @access  Private (Admin, Vendedor)
 */
router.delete(
  '/:supplierId/products/:productId',
  authorize(['ADMIN', 'VENDEDOR']),
  removeProductFromSupplier
);

export default router;
