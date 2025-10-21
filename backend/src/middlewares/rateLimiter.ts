import rateLimit from 'express-rate-limit';

export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // límite de 100 requests por ventana por IP
  message: {
    status: 'error',
    message: 'Demasiadas solicitudes, por favor intente más tarde',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5, // límite de 5 intentos de login
  message: {
    status: 'error',
    message: 'Demasiados intentos de inicio de sesión, por favor intente más tarde',
  },
  skipSuccessfulRequests: true,
});
