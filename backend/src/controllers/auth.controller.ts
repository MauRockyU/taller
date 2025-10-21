import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import prisma from '../config/database';
import { config } from '../config/config';
import { AppError } from '../middlewares/errorHandler';
import { JwtPayload } from '../middlewares/auth';

// Schemas de validación
const registerSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  firstName: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  lastName: z.string().min(2, 'El apellido debe tener al menos 2 caracteres'),
  phone: z.string().optional(),
  role: z.enum(['ADMIN', 'MECANICO', 'RECEPCIONISTA', 'VENDEDOR']).optional(),
});

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'La contraseña es requerida'),
});

// Generar tokens JWT
const generateTokens = (payload: JwtPayload) => {
  const accessToken = jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });

  const refreshToken = jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn,
  });

  return { accessToken, refreshToken };
};

// Registrar nuevo usuario
export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    // Validar datos de entrada
    const validatedData = registerSchema.parse(req.body);

    // Verificar si el email ya existe
    const existingUser = await prisma.user.findUnique({
      where: { email: validatedData.email },
    });

    if (existingUser) {
      throw new AppError('El email ya está registrado', 400);
    }

    // Hash de la contraseña
    const hashedPassword = await bcrypt.hash(validatedData.password, 10);

    // Crear usuario
    const user = await prisma.user.create({
      data: {
        ...validatedData,
        password: hashedPassword,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        phone: true,
        isActive: true,
        createdAt: true,
      },
    });

    // Generar tokens
    const tokens = generateTokens({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    res.status(201).json({
      status: 'success',
      message: 'Usuario registrado exitosamente',
      data: {
        user,
        ...tokens,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Iniciar sesión
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    // Validar datos de entrada
    const validatedData = loginSchema.parse(req.body);

    // Buscar usuario por email
    const user = await prisma.user.findUnique({
      where: { email: validatedData.email },
    });

    if (!user) {
      throw new AppError('Credenciales inválidas', 401);
    }

    // Verificar si el usuario está activo
    if (!user.isActive) {
      throw new AppError('Usuario inactivo', 401);
    }

    // Verificar contraseña
    const isPasswordValid = await bcrypt.compare(
      validatedData.password,
      user.password
    );

    if (!isPasswordValid) {
      throw new AppError('Credenciales inválidas', 401);
    }

    // Generar tokens
    const tokens = generateTokens({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    // Respuesta (no incluir password)
    const { password, ...userWithoutPassword } = user;

    res.json({
      status: 'success',
      message: 'Inicio de sesión exitoso',
      data: {
        user: userWithoutPassword,
        ...tokens,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Refrescar token
export const refreshToken = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new AppError('Refresh token no proporcionado', 401);
    }

    // Verificar refresh token
    const decoded = jwt.verify(
      refreshToken,
      config.jwt.refreshSecret
    ) as JwtPayload;

    // Generar nuevos tokens
    const tokens = generateTokens({
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    });

    res.json({
      status: 'success',
      data: tokens,
    });
  } catch (error) {
    next(error);
  }
};

// Cerrar sesión
export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    // En una implementación real, aquí invalidarías el token
    // Por ejemplo, guardándolo en una lista negra en Redis

    res.json({
      status: 'success',
      message: 'Sesión cerrada exitosamente',
    });
  } catch (error) {
    next(error);
  }
};
