import { Router } from 'express';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import customerRoutes from './customer.routes';
import vehicleRoutes from './vehicle.routes';
import workOrderRoutes from './workOrder.routes';
import inspectionRoutes from './inspection.routes';
import productRoutes from './product.routes';
import supplierRoutes from './supplier.routes';

const router = Router();

// Rutas públicas
router.use('/auth', authRoutes);

// Rutas protegidas (requieren autenticación)
router.use('/users', userRoutes);
router.use('/customers', customerRoutes);
router.use('/vehicles', vehicleRoutes);
router.use('/work-orders', workOrderRoutes);
router.use('/inspections', inspectionRoutes);
router.use('/products', productRoutes);
router.use('/suppliers', supplierRoutes);

export default router;
