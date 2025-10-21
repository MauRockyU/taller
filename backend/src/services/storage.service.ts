import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../config/config';
import { logger } from '../utils/logger';
import crypto from 'crypto';
import path from 'path';

/**
 * Servicio de almacenamiento usando MinIO (S3-compatible)
 * Maneja upload, download y gestión de archivos (principalmente fotos)
 */

// Configurar cliente S3 para MinIO
const s3Client = new S3Client({
  endpoint: `http${config.minio.useSSL ? 's' : ''}://${config.minio.endpoint}:${config.minio.port}`,
  region: 'us-east-1', // Region por defecto para MinIO
  credentials: {
    accessKeyId: config.minio.accessKey,
    secretAccessKey: config.minio.secretKey,
  },
  forcePathStyle: true, // Necesario para MinIO
});

const BUCKET_NAME = config.minio.bucketName;

export interface UploadResult {
  key: string;
  url: string;
  bucket: string;
  size: number;
  mimeType: string;
}

export interface FileMetadata {
  originalName: string;
  mimeType: string;
  size: number;
  folder?: string;
}

/**
 * Genera un nombre de archivo único
 */
function generateUniqueFileName(originalName: string, folder?: string): string {
  const ext = path.extname(originalName);
  const timestamp = Date.now();
  const randomStr = crypto.randomBytes(8).toString('hex');
  const fileName = `${timestamp}-${randomStr}${ext}`;

  return folder ? `${folder}/${fileName}` : fileName;
}

/**
 * Valida el tipo de archivo
 */
function isValidFileType(mimeType: string): boolean {
  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
  ];

  return allowedTypes.includes(mimeType);
}

/**
 * Upload de archivo a MinIO
 */
export async function uploadFile(
  buffer: Buffer,
  metadata: FileMetadata
): Promise<UploadResult> {
  try {
    // Validar tipo de archivo
    if (!isValidFileType(metadata.mimeType)) {
      throw new Error(`Tipo de archivo no permitido: ${metadata.mimeType}`);
    }

    // Validar tamaño (max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (metadata.size > maxSize) {
      throw new Error(`Archivo muy grande. Máximo: ${maxSize / 1024 / 1024}MB`);
    }

    // Generar nombre único
    const key = generateUniqueFileName(metadata.originalName, metadata.folder);

    // Subir a MinIO
    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: metadata.mimeType,
      Metadata: {
        originalName: metadata.originalName,
        uploadDate: new Date().toISOString(),
      },
    });

    await s3Client.send(command);

    logger.info(`Archivo subido exitosamente: ${key}`);

    // Generar URL (en producción usar CDN o presigned URL)
    const url = `http${config.minio.useSSL ? 's' : ''}://${config.minio.endpoint}:${config.minio.port}/${BUCKET_NAME}/${key}`;

    return {
      key,
      url,
      bucket: BUCKET_NAME,
      size: metadata.size,
      mimeType: metadata.mimeType,
    };
  } catch (error) {
    logger.error('Error al subir archivo:', error);
    throw new Error(`Error al subir archivo: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Obtener URL firmada temporal para acceso seguro (válida por 1 hora)
 */
export async function getPresignedUrl(key: string, expiresIn = 3600): Promise<string> {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    const url = await getSignedUrl(s3Client, command, { expiresIn });
    return url;
  } catch (error) {
    logger.error('Error al generar URL firmada:', error);
    throw new Error('Error al generar URL de acceso');
  }
}

/**
 * Descargar archivo desde MinIO
 */
export async function downloadFile(key: string): Promise<Buffer> {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    const response = await s3Client.send(command);

    if (!response.Body) {
      throw new Error('Archivo no encontrado');
    }

    // Convertir stream a buffer
    const chunks: Uint8Array[] = [];
    for await (const chunk of response.Body as any) {
      chunks.push(chunk);
    }

    return Buffer.concat(chunks);
  } catch (error) {
    logger.error('Error al descargar archivo:', error);
    throw new Error('Error al descargar archivo');
  }
}

/**
 * Eliminar archivo de MinIO
 */
export async function deleteFile(key: string): Promise<void> {
  try {
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    await s3Client.send(command);
    logger.info(`Archivo eliminado: ${key}`);
  } catch (error) {
    logger.error('Error al eliminar archivo:', error);
    throw new Error('Error al eliminar archivo');
  }
}

/**
 * Listar archivos en una carpeta
 */
export async function listFiles(folder?: string): Promise<string[]> {
  try {
    const command = new ListObjectsV2Command({
      Bucket: BUCKET_NAME,
      Prefix: folder,
    });

    const response = await s3Client.send(command);

    return response.Contents?.map(obj => obj.Key || '') || [];
  } catch (error) {
    logger.error('Error al listar archivos:', error);
    throw new Error('Error al listar archivos');
  }
}

/**
 * Eliminar múltiples archivos (útil al eliminar una orden de trabajo con fotos)
 */
export async function deleteMultipleFiles(keys: string[]): Promise<void> {
  try {
    await Promise.all(keys.map(key => deleteFile(key)));
    logger.info(`${keys.length} archivos eliminados`);
  } catch (error) {
    logger.error('Error al eliminar múltiples archivos:', error);
    throw new Error('Error al eliminar archivos');
  }
}

export default {
  uploadFile,
  getPresignedUrl,
  downloadFile,
  deleteFile,
  listFiles,
  deleteMultipleFiles,
};
