import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

router.get('/', authorize('ADMIN'), (req, res) => {
  res.json({ message: 'Listar usuarios - Pendiente de implementar' });
});

export default router;
