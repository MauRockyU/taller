import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import { AppError } from '../middlewares/errorHandler';
import { logger } from '../utils/logger';
import { MovementType } from '@prisma/client';

/**
 * Controlador de Productos e Inventario
 * Maneja productos, stock y movimientos de inventario
 */

// ============================================
// SCHEMAS DE VALIDACIÓN
// ============================================

const createProductSchema = z.object({
  sku: z.string().min(3, 'SKU muy corto'),
  name: z.string().min(3, 'Nombre muy corto'),
  description: z.string().optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  currentStock: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(5),
  maxStock: z.number().int().min(0).optional(),
  unitCost: z.number().min(0),
  salePrice: z.number().min(0),
  location: z.string().optional(),
  notes: z.string().optional(),
});

const updateProductSchema = createProductSchema.partial().omit({ sku: true });

const inventoryMovementSchema = z.object({
  productId: z.string().uuid(),
  type: z.nativeEnum(MovementType),
  quantity: z.number().int().positive(),
  unitCost: z.number().positive().optional(),
  reason: z.string().min(3),
  reference: z.string().optional(), // Número de OT, OC, etc.
});

// ============================================
// CONTROLADORES DE PRODUCTOS
// ============================================

/**
 * Crear nuevo producto
 * POST /api/products
 */
export async function createProduct(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = createProductSchema.parse(req.body);

    // Verificar que no existe un producto con el mismo SKU
    const existingProduct = await prisma.product.findUnique({
      where: { sku: validatedData.sku },
    });

    if (existingProduct) {
      throw new AppError('Ya existe un producto con ese SKU', 400);
    }

    const product = await prisma.product.create({
      data: validatedData,
    });

    // Si el stock inicial es mayor a 0, crear movimiento de entrada
    if (validatedData.currentStock > 0) {
      await prisma.inventoryMovement.create({
        data: {
          productId: product.id,
          type: 'ENTRADA',
          quantity: validatedData.currentStock,
          unitCost: validatedData.unitCost,
          reason: 'Stock inicial',
          performedByUserId: req.user!.userId,
        },
      });
    }

    logger.info(`Producto creado: ${product.id} - ${product.name}`);

    res.status(201).json({
      status: 'success',
      data: product,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Listar productos con filtros
 * GET /api/products?category=xxx&lowStock=true&search=xxx
 */
export async function getProducts(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const category = req.query.category as string;
    const lowStock = req.query.lowStock === 'true';
    const search = req.query.search as string;
    const isActive = req.query.isActive !== 'false'; // Por defecto true

    const skip = (page - 1) * limit;

    const where: any = { isActive };

    if (category) {
      where.category = category;
    }

    if (lowStock) {
      where.OR = [
        { currentStock: { lte: prisma.product.fields.minStock } },
        { currentStock: { equals: 0 } },
      ];
    }

    if (search) {
      where.OR = [
        { sku: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
      ];
    }

    const total = await prisma.product.count({ where });

    const products = await prisma.product.findMany({
      where,
      skip,
      take: limit,
      include: {
        _count: {
          select: {
            inventoryMovements: true,
            supplierProducts: true,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });

    // Identificar productos con stock bajo
    const productsWithAlerts = products.map(product => ({
      ...product,
      stockAlert: product.currentStock <= product.minStock,
      stockStatus:
        product.currentStock === 0
          ? 'SIN_STOCK'
          : product.currentStock <= product.minStock
          ? 'STOCK_BAJO'
          : product.maxStock && product.currentStock >= product.maxStock
          ? 'SOBRE_STOCK'
          : 'NORMAL',
    }));

    res.status(200).json({
      status: 'success',
      data: {
        products: productsWithAlerts,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener producto por ID con historial
 * GET /api/products/:id
 */
export async function getProductById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        inventoryMovements: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            performedBy: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        supplierProducts: {
          include: {
            supplier: {
              select: {
                id: true,
                name: true,
                contactName: true,
                phone: true,
                email: true,
              },
            },
          },
          orderBy: {
            price: 'asc', // Mostrar el más barato primero
          },
        },
      },
    });

    if (!product) {
      throw new AppError('Producto no encontrado', 404);
    }

    // Calcular estadísticas
    const stockValue = product.currentStock * product.unitCost;
    const potentialRevenue = product.currentStock * product.salePrice;
    const margin = product.salePrice - product.unitCost;
    const marginPercentage = (margin / product.salePrice) * 100;

    res.status(200).json({
      status: 'success',
      data: {
        ...product,
        stats: {
          stockValue,
          potentialRevenue,
          margin,
          marginPercentage: marginPercentage.toFixed(2),
          stockStatus:
            product.currentStock === 0
              ? 'SIN_STOCK'
              : product.currentStock <= product.minStock
              ? 'STOCK_BAJO'
              : 'NORMAL',
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Actualizar producto
 * PUT /api/products/:id
 */
export async function updateProduct(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const validatedData = updateProductSchema.parse(req.body);

    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new AppError('Producto no encontrado', 404);
    }

    // No permitir cambiar el stock directamente, usar movimientos
    if (validatedData.currentStock !== undefined) {
      delete validatedData.currentStock;
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: validatedData,
    });

    logger.info(`Producto actualizado: ${updatedProduct.id}`);

    res.status(200).json({
      status: 'success',
      data: updatedProduct,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Eliminar producto (soft delete)
 * DELETE /api/products/:id
 */
export async function deleteProduct(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new AppError('Producto no encontrado', 404);
    }

    // Soft delete
    await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });

    logger.info(`Producto desactivado: ${product.id} - ${product.name}`);

    res.status(200).json({
      status: 'success',
      message: 'Producto desactivado correctamente',
    });
  } catch (error) {
    next(error);
  }
}

// ============================================
// CONTROLADORES DE INVENTARIO
// ============================================

/**
 * Registrar movimiento de inventario (entrada/salida)
 * POST /api/products/inventory/movement
 */
export async function createInventoryMovement(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = inventoryMovementSchema.parse(req.body);
    const userId = req.user!.userId;

    const product = await prisma.product.findUnique({
      where: { id: validatedData.productId },
    });

    if (!product) {
      throw new AppError('Producto no encontrado', 404);
    }

    // Calcular nuevo stock
    let newStock = product.currentStock;

    if (validatedData.type === 'ENTRADA' || validatedData.type === 'AJUSTE_POSITIVO') {
      newStock += validatedData.quantity;
    } else if (validatedData.type === 'SALIDA' || validatedData.type === 'AJUSTE_NEGATIVO') {
      newStock -= validatedData.quantity;

      if (newStock < 0) {
        throw new AppError('Stock insuficiente para realizar el movimiento', 400);
      }
    }

    // Crear movimiento y actualizar stock en transacción
    const [movement] = await prisma.$transaction([
      prisma.inventoryMovement.create({
        data: {
          productId: validatedData.productId,
          type: validatedData.type,
          quantity: validatedData.quantity,
          previousStock: product.currentStock,
          newStock: newStock,
          unitCost: validatedData.unitCost || product.unitCost,
          reason: validatedData.reason,
          reference: validatedData.reference,
          performedByUserId: userId,
        },
        include: {
          product: {
            select: {
              sku: true,
              name: true,
            },
          },
          performedBy: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
      prisma.product.update({
        where: { id: validatedData.productId },
        data: { currentStock: newStock },
      }),
    ]);

    logger.info(
      `Movimiento de inventario: ${validatedData.type} - ${product.name} - Cantidad: ${validatedData.quantity}`
    );

    res.status(201).json({
      status: 'success',
      data: movement,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener historial de movimientos de inventario
 * GET /api/products/inventory/movements?productId=xxx&type=ENTRADA
 */
export async function getInventoryMovements(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const productId = req.query.productId as string;
    const type = req.query.type as MovementType;

    const skip = (page - 1) * limit;

    const where: any = {};

    if (productId) where.productId = productId;
    if (type) where.type = type;

    const total = await prisma.inventoryMovement.count({ where });

    const movements = await prisma.inventoryMovement.findMany({
      where,
      skip,
      take: limit,
      include: {
        product: {
          select: {
            sku: true,
            name: true,
          },
        },
        performedBy: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    res.status(200).json({
      status: 'success',
      data: {
        movements,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener productos con stock bajo
 * GET /api/products/inventory/low-stock
 */
export async function getLowStockProducts(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        OR: [
          { currentStock: { lte: prisma.product.fields.minStock } },
          { currentStock: 0 },
        ],
      },
      include: {
        supplierProducts: {
          orderBy: {
            price: 'asc',
          },
          take: 1,
          include: {
            supplier: {
              select: {
                name: true,
                phone: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: {
        currentStock: 'asc',
      },
    });

    res.status(200).json({
      status: 'success',
      data: {
        total: products.length,
        products: products.map(product => ({
          id: product.id,
          sku: product.sku,
          name: product.name,
          currentStock: product.currentStock,
          minStock: product.minStock,
          deficit: product.minStock - product.currentStock,
          cheapestSupplier: product.supplierProducts[0] || null,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener estadísticas generales de inventario
 * GET /api/products/inventory/stats
 */
export async function getInventoryStats(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [
      totalProducts,
      activeProducts,
      lowStockProducts,
      outOfStockProducts,
      totalStockValue,
    ] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.product.count({
        where: {
          isActive: true,
          currentStock: { lte: prisma.product.fields.minStock, gt: 0 },
        },
      }),
      prisma.product.count({
        where: { isActive: true, currentStock: 0 },
      }),
      prisma.product.aggregate({
        _sum: {
          currentStock: true,
        },
        where: { isActive: true },
      }),
    ]);

    // Calcular valor total del inventario
    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: {
        currentStock: true,
        unitCost: true,
      },
    });

    const inventoryValue = products.reduce(
      (sum, product) => sum + product.currentStock * product.unitCost,
      0
    );

    res.status(200).json({
      status: 'success',
      data: {
        totalProducts,
        activeProducts,
        lowStockProducts,
        outOfStockProducts,
        totalUnits: totalStockValue._sum.currentStock || 0,
        inventoryValue,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Obtener categorías de productos
 * GET /api/products/categories
 */
export async function getCategories(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const categories = await prisma.product.findMany({
      where: {
        isActive: true,
        category: { not: null },
      },
      select: {
        category: true,
      },
      distinct: ['category'],
    });

    const categoryList = categories
      .map(p => p.category)
      .filter(c => c !== null) as string[];

    res.status(200).json({
      status: 'success',
      data: categoryList.sort(),
    });
  } catch (error) {
    next(error);
  }
}
