import winston from 'winston';
import { config } from '../config/config';

// Definir niveles de log
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Definir colores para cada nivel
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

winston.addColors(colors);

// Formato de logs
const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} [${info.level}]: ${info.message}`
  )
);

// Formato para archivos (sin colores)
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.json()
);

// Transports
const transports = [
  // Consola
  new winston.transports.Console({
    format,
  }),
  // Archivo de errores
  new winston.transports.File({
    filename: 'logs/error.log',
    level: 'error',
    format: fileFormat,
  }),
  // Archivo de todos los logs
  new winston.transports.File({
    filename: 'logs/all.log',
    format: fileFormat,
  }),
];

// Crear logger
export const logger = winston.createLogger({
  level: config.env === 'development' ? 'debug' : 'info',
  levels,
  transports,
});
