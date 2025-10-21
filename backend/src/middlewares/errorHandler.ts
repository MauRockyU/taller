import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { logger } from '../utils/logger';
import { config } from '../config/config';

export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;

  constructor(message: string, statusCode: number = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let statusCode = 500;
  let message = 'Error interno del servidor';
  let errors: any = null;

  // Log del error
  logger.error(`Error: ${err.message}`, {
    stack: err.stack,
    url: req.url,
    method: req.method,
  });

  // AppError personalizado
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  }

  // Errores de validación Zod
  else if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Error de validación';
    errors = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
  }

  // Errores de Prisma
  else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    statusCode = 400;

    switch (err.code) {
      case 'P2002':
        message = 'Ya existe un registro con estos datos únicos';
        errors = {
          field: err.meta?.target,
          message: 'Valor duplicado',
        };
        break;
      case 'P2025':
        message = 'Registro no encontrado';
        statusCode = 404;
        break;
      case 'P2003':
        message = 'Error de relación con otro registro';
        break;
      default:
        message = 'Error de base de datos';
    }
  }

  // Error de JWT
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Token inválido';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expirado';
  }

  // Respuesta de error
  const response: any = {
    status: 'error',
    message,
  };

  if (errors) {
    response.errors = errors;
  }

  // Incluir stack trace en desarrollo
  if (config.env === 'development') {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};
