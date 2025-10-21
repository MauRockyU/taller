import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import { AppError } from '../middlewares/errorHandler';
import { logger } from '../utils/logger';

/**
 * Controlador de Proveedores
 * Maneja proveedores y sus productos con comparación de precios
 */

// ============================================
// SCHEMAS DE VALIDACIÓN
// ============================================

const createSupplierSchema = z.object({
  rut: z.string().regex(/^\d{7,8}-[\dkK]$/, 'RUT inválido. Formato: 12345678-9'),
  name: z.string().min(3, 'Nombre muy corto'),
  contactName: z.string().min(3, 'Nombre de contacto requerido'),
  email: z.string().email('Email inválido'),
  phone: z.string().min(8, 'Teléfono inválido'),
  address: z.string().optional(),
  city: z.string().optional(),
  region: z.string().optional(),
  website: z.string().url().optional(),
  paymentTerms: z.string().optional(),
  deliveryTime: z.string().optional(),
  notes: z.string().optional(),
});

const updateSupplierSchema = createSupplierSchema.partial().omit({ rut: true });

const supplierProductSchema = z.object({
  supplierId: z.string().uuid(),
  productId: z.string().uuid(),
  supplierSku: z.string().optional(),
  price: z.number().positive(),
  currency: z.enum(['CLP', 'USD', 'EUR']).default('CLP'),
  minOrderQuantity: z.number().int().positive().default(1),
  deliveryDays: z.number().int().min(0).optional(),
  notes: z.string().optional(),
});

// ============================================
// CONTROLADORES DE PROVEEDORES
// ============================================

/**
 * Crear nuevo proveedor
 * POST /api/suppliers
 */
export async function createSupplier(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = createSupplierSchema.parse(req.body);

    // Verificar que no existe un proveedor con el mismo RUT
    const existingSupplier = await prisma.supplier.findUnique({
      where: { rut: validatedData.rut },
    });

    if (existingSupplier) {
      throw new AppError('Ya existe un proveedor con ese RUT', 400);
    }

    // Verificar email único
    const existingEmail = await prisma.supplier.findUnique({
      where: { email: validatedData.email },
    });

    if (existingEmail) {
      throw new AppError('Ya existe un proveedor con ese email', 400);
    }

    const supplier = await prisma.supplier.create({
      data: validatedData,
    });

    logger.info(`Proveedor creado: ${supplier.id} - ${supplier.name}`);

    res.status(201).json({
      status: 'success',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Listar proveedores con paginación
 * GET /api/suppliers?page=1&limit=10&search=xxx&isActive=true
 */
export async function getSuppliers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const search = req.query.search as string;
    const isActive = req.query.isActive !== 'false'; // Por defecto true

    const skip = (page - 1) * limit;

    const where: any = { isActive };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { rut: { contains: search, mode: 'insensitive' } },
        { contactName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const total = await prisma.supplier.count({ where });

    const suppliers = await prisma.supplier.findMany({
      where,
      skip,
      take: limit,
      include: {
        _count: {
          select: {
            supplierProducts: true,
            purchaseOrders: true,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });

    res.status(200).json({
      status: 'success',
      data: {
        suppliers,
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
 * Obtener proveedor por ID con productos
 * GET /api/suppliers/:id
 */
export async function getSupplierById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        supplierProducts: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                currentStock: true,
                salePrice: true,
              },
            },
          },
          orderBy: {
            price: 'asc',
          },
        },
        purchaseOrders: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 10,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalAmount: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            supplierProducts: true,
            purchaseOrders: true,
          },
        },
      },
    });

    if (!supplier) {
      throw new AppError('Proveedor no encontrado', 404);
    }

    res.status(200).json({
      status: 'success',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Actualizar proveedor
 * PUT /api/suppliers/:id
 */
export async function updateSupplier(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const validatedData = updateSupplierSchema.parse(req.body);

    const supplier = await prisma.supplier.findUnique({
      where: { id },
    });

    if (!supplier) {
      throw new AppError('Proveedor no encontrado', 404);
    }

    // Verificar email único si se está cambiando
    if (validatedData.email && validatedData.email !== supplier.email) {
      const emailInUse = await prisma.supplier.findFirst({
        where: {
          email: validatedData.email,
          id: { not: id },
        },
      });

      if (emailInUse) {
        throw new AppError('Email ya está en uso', 400);
      }
    }

    const updatedSupplier = await prisma.supplier.update({
      where: { id },
      data: validatedData,
    });

    logger.info(`Proveedor actualizado: ${updatedSupplier.id}`);

    res.status(200).json({
      status: 'success',
      data: updatedSupplier,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Eliminar proveedor (soft delete)
 * DELETE /api/suppliers/:id
 */
export async function deleteSupplier(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const supplier = await prisma.supplier.findUnique({
      where: { id },
    });

    if (!supplier) {
      throw new AppError('Proveedor no encontrado', 404);
    }

    // Soft delete
    await prisma.supplier.update({
      where: { id },
      data: { isActive: false },
    });

    logger.info(`Proveedor desactivado: ${supplier.id} - ${supplier.name}`);

    res.status(200).json({
      status: 'success',
      message: 'Proveedor desactivado correctamente',
    });
  } catch (error) {
    next(error);
  }
}

// ============================================
// CONTROLADORES DE PRODUCTOS DE PROVEEDORES
// ============================================

/**
 * Agregar producto a proveedor
 * POST /api/suppliers/:id/products
 */
export async function addProductToSupplier(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const validatedData = supplierProductSchema.parse({
      ...req.body,
      supplierId: id,
    });

    // Verificar que el proveedor existe
    const supplier = await prisma.supplier.findUnique({
      where: { id },
    });

    if (!supplier) {
      throw new AppError('Proveedor no encontrado', 404);
    }

    // Verificar que el producto existe
    const product = await prisma.product.findUnique({
      where: { id: validatedData.productId },
    });

    if (!product) {
      throw new AppError('Producto no encontrado', 404);
    }

    // Verificar que no exista ya la relación
    const existing = await prisma.supplierProduct.findUnique({
      where: {
        supplierId_productId: {
          supplierId: id,
          productId: validatedData.productId,
        },
      },
    });

    if (existing) {
      throw new AppError('Este producto ya está asociado a este proveedor', 400);
    }

    const supplierProduct = await prisma.supplierProduct.create({
      data: validatedData,
      include: {
        product: {
          select: {
            sku: true,
            name: true,
          },
        },
      },
    });

    logger.info(
      `Producto agregado a proveedor: ${supplier.name} - ${product.name}`
    );

    res.status(201).json({
      status: 'success',
      data: supplierProduct,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Actualizar precio de producto del proveedor
 * PUT /api/suppliers/:supplierId/products/:productId
 */
export async function updateSupplierProduct(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { supplierId, productId } = req.params;
    const updateData = supplierProductSchema.partial().parse(req.body);

    const supplierProduct = await prisma.supplierProduct.findUnique({
      where: {
        supplierId_productId: {
          supplierId,
          productId,
        },
      },
    });

    if (!supplierProduct) {
      throw new AppError('Relación proveedor-producto no encontrada', 404);
    }

    const updated = await prisma.supplierProduct.update({
      where: {
        supplierId_productId: {
          supplierId,
          productId,
        },
      },
      data: updateData,
      include: {
        product: {
          select: {
            sku: true,
            name: true,
          },
        },
        supplier: {
          select: {
            name: true,
          },
        },
      },
    });

    logger.info(`Precio actualizado: ${updated.supplier.name} - ${updated.product.name}`);

    res.status(200).json({
      status: 'success',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Eliminar producto de proveedor
 * DELETE /api/suppliers/:supplierId/products/:productId
 */
export async function removeProductFromSupplier(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { supplierId, productId } = req.params;

    const supplierProduct = await prisma.supplierProduct.findUnique({
      where: {
        supplierId_productId: {
          supplierId,
          productId,
        },
      },
    });

    if (!supplierProduct) {
      throw new AppError('Relación proveedor-producto no encontrada', 404);
    }

    await prisma.supplierProduct.delete({
      where: {
        supplierId_productId: {
          supplierId,
          productId,
        },
      },
    });

    logger.info(`Producto removido de proveedor: ${supplierId} - ${productId}`);

    res.status(200).json({
      status: 'success',
      message: 'Producto removido del proveedor',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Comparar precios de un producto entre proveedores
 * GET /api/suppliers/compare/:productId
 */
export async function compareProductPrices(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { productId } = req.params;

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new AppError('Producto no encontrado', 404);
    }

    const supplierProducts = await prisma.supplierProduct.findMany({
      where: {
        productId,
        supplier: {
          isActive: true,
        },
      },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            contactName: true,
            phone: true,
            email: true,
            paymentTerms: true,
            deliveryTime: true,
          },
        },
      },
      orderBy: {
        price: 'asc', // Ordenar por precio más barato
      },
    });

    if (supplierProducts.length === 0) {
      res.status(200).json({
        status: 'success',
        data: {
          product: {
            id: product.id,
            sku: product.sku,
            name: product.name,
          },
          suppliers: [],
          message: 'No hay proveedores registrados para este producto',
        },
      });
      return;
    }

    // Calcular estadísticas
    const prices = supplierProducts.map(sp => sp.price);
    const cheapest = Math.min(...prices);
    const mostExpensive = Math.max(...prices);
    const average = prices.reduce((a, b) => a + b, 0) / prices.length;

    res.status(200).json({
      status: 'success',
      data: {
        product: {
          id: product.id,
          sku: product.sku,
          name: product.name,
          currentStock: product.currentStock,
          salePrice: product.salePrice,
        },
        suppliers: supplierProducts,
        priceAnalysis: {
          cheapest,
          mostExpensive,
          average: parseFloat(average.toFixed(2)),
          difference: mostExpensive - cheapest,
          savingsPercentage: parseFloat(
            (((mostExpensive - cheapest) / mostExpensive) * 100).toFixed(2)
          ),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}
