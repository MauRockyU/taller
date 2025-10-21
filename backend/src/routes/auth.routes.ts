import { Router } from 'express';
import { login, register, refreshToken, logout } from '../controllers/auth.controller';
import { authRateLimiter } from '../middlewares/rateLimiter';

const router = Router();

// POST /api/auth/register - Registrar nuevo usuario
router.post('/register', authRateLimiter, register);

// POST /api/auth/login - Iniciar sesión
router.post('/login', authRateLimiter, login);

// POST /api/auth/refresh - Refrescar token
router.post('/refresh', refreshToken);

// POST /api/auth/logout - Cerrar sesión
router.post('/logout', logout);

export default router;
