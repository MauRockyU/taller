import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

// Crear instancia de Prisma con logging
const prisma = new PrismaClient({
  log: [
    {
      emit: 'event',
      level: 'query',
    },
    {
      emit: 'event',
      level: 'error',
    },
    {
      emit: 'event',
      level: 'info',
    },
    {
      emit: 'event',
      level: 'warn',
    },
  ],
});

// Configurar event listeners para logs
prisma.$on('query', (e) => {
  logger.debug(`Query: ${e.query}`);
  logger.debug(`Params: ${e.params}`);
  logger.debug(`Duration: ${e.duration}ms`);
});

prisma.$on('error', (e) => {
  logger.error(`Prisma Error: ${e.message}`);
});

prisma.$on('info', (e) => {
  logger.info(`Prisma Info: ${e.message}`);
});

prisma.$on('warn', (e) => {
  logger.warn(`Prisma Warning: ${e.message}`);
});

// Conectar a la base de datos
export async function connectDatabase() {
  try {
    await prisma.$connect();
    logger.info('✅ Conexión a base de datos establecida');
  } catch (error) {
    logger.error('❌ Error al conectar a la base de datos:', error);
    process.exit(1);
  }
}

// Desconectar de la base de datos
export async function disconnectDatabase() {
  try {
    await prisma.$disconnect();
    logger.info('Desconectado de la base de datos');
  } catch (error) {
    logger.error('Error al desconectar de la base de datos:', error);
  }
}

export { prisma };
export default prisma;
