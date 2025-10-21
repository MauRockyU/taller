import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed de base de datos...');

  // Crear usuario administrador
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@taller.com' },
    update: {},
    create: {
      email: 'admin@taller.com',
      password: adminPassword,
      firstName: 'Admin',
      lastName: 'Sistema',
      phone: '+56912345678',
      role: 'ADMIN',
    },
  });
  console.log('✅ Usuario admin creado:', admin.email);

  // Crear mecánico
  const mecanicoPassword = await bcrypt.hash('mecanico123', 10);
  const mecanico = await prisma.user.upsert({
    where: { email: 'mecanico@taller.com' },
    update: {},
    create: {
      email: 'mecanico@taller.com',
      password: mecanicoPassword,
      firstName: 'Juan',
      lastName: 'Pérez',
      phone: '+56987654321',
      role: 'MECANICO',
    },
  });
  console.log('✅ Usuario mecánico creado:', mecanico.email);

  // Crear cliente de ejemplo
  const customer = await prisma.customer.upsert({
    where: { email: 'cliente@example.com' },
    update: {},
    create: {
      rut: '12345678-9',
      firstName: 'María',
      lastName: 'González',
      email: 'cliente@example.com',
      phone: '+56911111111',
      address: 'Av. Principal 123',
      city: 'Santiago',
      region: 'Metropolitana',
    },
  });
  console.log('✅ Cliente creado:', customer.email);

  // Crear vehículo de ejemplo
  const vehicle = await prisma.vehicle.create({
    data: {
      customerId: customer.id,
      licensePlate: 'ABCD12',
      brand: 'Toyota',
      model: 'Corolla',
      year: 2020,
      color: 'Blanco',
      type: 'AUTO',
      kilometers: 45000,
      fuelType: 'Gasolina',
      transmission: 'Automática',
    },
  });
  console.log('✅ Vehículo creado:', vehicle.licensePlate);

  // Crear productos de ejemplo
  const products = await prisma.product.createMany({
    data: [
      {
        sku: 'ACE-001',
        name: 'Aceite Motor 5W-30',
        category: 'LUBRICANTE',
        brand: 'Mobil',
        unitPrice: 25000,
        costPrice: 18000,
        currentStock: 50,
        minStock: 10,
      },
      {
        sku: 'FIL-001',
        name: 'Filtro de Aceite',
        category: 'FILTRO',
        brand: 'Mann',
        unitPrice: 8000,
        costPrice: 5000,
        currentStock: 30,
        minStock: 5,
      },
      {
        sku: 'FRE-001',
        name: 'Pastillas de Freno Delanteras',
        category: 'FRENO',
        brand: 'Brembo',
        unitPrice: 45000,
        costPrice: 32000,
        currentStock: 20,
        minStock: 4,
      },
    ],
  });
  console.log('✅ Productos creados:', products.count);

  // Crear proveedor de ejemplo
  const supplier = await prisma.supplier.create({
    data: {
      rut: '76543210-K',
      name: 'Repuestos Chile S.A.',
      contactName: 'Carlos Muñoz',
      email: 'ventas@repuestoschile.cl',
      phone: '+56222222222',
      address: 'Calle Comercio 456',
      city: 'Santiago',
      region: 'Metropolitana',
      paymentTerms: '30 días',
      rating: 5,
    },
  });
  console.log('✅ Proveedor creado:', supplier.name);

  // Crear configuraciones del sistema
  await prisma.setting.createMany({
    data: [
      {
        key: 'company_name',
        value: 'Taller Mecánico ABC',
        description: 'Nombre de la empresa',
      },
      {
        key: 'company_rut',
        value: '12345678-9',
        description: 'RUT de la empresa',
      },
      {
        key: 'company_address',
        value: 'Av. Principal 100, Santiago',
        description: 'Dirección de la empresa',
      },
      {
        key: 'tax_rate',
        value: '0.19',
        description: 'Tasa de IVA (19%)',
      },
    ],
  });
  console.log('✅ Configuraciones creadas');

  console.log('🎉 Seed completado exitosamente!');
  console.log('\nCredenciales de acceso:');
  console.log('Admin: admin@taller.com / admin123');
  console.log('Mecánico: mecanico@taller.com / mecanico123');
}

main()
  .catch((e) => {
    console.error('❌ Error en seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
