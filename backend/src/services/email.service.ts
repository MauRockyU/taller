import nodemailer from 'nodemailer';
import { config } from '../config/config';
import { logger } from '../utils/logger';

/**
 * Servicio de Email
 * Maneja envío de emails usando Nodemailer
 */

// Crear transportador de email
const transporter = nodemailer.createTransporter({
  host: config.email.host,
  port: config.email.port,
  secure: config.email.secure,
  auth: {
    user: config.email.user,
    pass: config.email.password,
  },
});

// Verificar conexión al iniciar (solo en desarrollo)
if (config.env === 'development') {
  transporter.verify((error, success) => {
    if (error) {
      logger.error('Error en configuración de email:', error);
    } else {
      logger.info('✅ Servidor de email listo para enviar mensajes');
    }
  });
}

// ============================================
// INTERFACES
// ============================================

interface EmailOptions {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  attachments?: Array<{
    filename: string;
    path?: string;
    content?: Buffer;
  }>;
}

interface WorkOrderEmailData {
  customerName: string;
  orderNumber: string;
  vehicleBrand: string;
  vehicleModel: string;
  licensePlate: string;
  status: string;
  trackingUrl: string;
  description?: string;
  estimatedDate?: Date;
}

interface ReminderEmailData {
  customerName: string;
  vehicleBrand: string;
  vehicleModel: string;
  licensePlate: string;
  maintenanceType: string;
  currentKilometers: number;
  recommendedKilometers?: number;
  recommendedDate?: Date;
}

// ============================================
// FUNCIONES DE ENVÍO
// ============================================

/**
 * Enviar email genérico
 */
export async function sendEmail(options: EmailOptions): Promise<boolean> {
  try {
    const mailOptions = {
      from: config.email.from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
      attachments: options.attachments,
    };

    const info = await transporter.sendMail(mailOptions);

    logger.info(`Email enviado: ${info.messageId} - ${options.subject}`);

    return true;
  } catch (error) {
    logger.error('Error al enviar email:', error);
    return false;
  }
}

/**
 * Notificación de nueva orden de trabajo para el cliente
 */
export async function sendWorkOrderCreated(
  email: string,
  data: WorkOrderEmailData
): Promise<boolean> {
  const subject = `Orden de Trabajo ${data.orderNumber} - ${data.vehicleBrand} ${data.vehicleModel}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #2563eb; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9fafb; }
        .info-box { background: white; padding: 15px; margin: 10px 0; border-left: 4px solid #2563eb; }
        .button { display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Orden de Trabajo Recibida</h1>
        </div>

        <div class="content">
          <p>Estimado/a ${data.customerName},</p>

          <p>Hemos recibido su vehículo <strong>${data.vehicleBrand} ${data.vehicleModel}</strong> (${data.licensePlate}) en nuestro taller.</p>

          <div class="info-box">
            <strong>Número de Orden:</strong> ${data.orderNumber}<br>
            <strong>Estado:</strong> ${data.status}<br>
            ${data.description ? `<strong>Descripción:</strong> ${data.description}<br>` : ''}
            ${data.estimatedDate ? `<strong>Fecha Estimada:</strong> ${new Date(data.estimatedDate).toLocaleDateString('es-CL')}<br>` : ''}
          </div>

          <p>Puede hacer seguimiento del estado de su vehículo en tiempo real usando el siguiente enlace:</p>

          <a href="${data.trackingUrl}" class="button">Ver Estado del Vehículo</a>

          <p>Le notificaremos cualquier cambio en el estado de su orden de trabajo.</p>

          <p>Gracias por confiar en nosotros.</p>
        </div>

        <div class="footer">
          <p>Este es un mensaje automático, por favor no responder.</p>
          <p>Para consultas, contáctenos directamente al taller.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject,
    html,
  });
}

/**
 * Notificación de cambio de estado de orden de trabajo
 */
export async function sendWorkOrderStatusUpdate(
  email: string,
  data: WorkOrderEmailData
): Promise<boolean> {
  const subject = `Actualización: ${data.orderNumber} - ${data.status}`;

  const statusMessages: Record<string, string> = {
    EN_DIAGNOSTICO: 'Su vehículo está siendo evaluado por nuestros técnicos.',
    ESPERANDO_APROBACION: 'Hemos completado el diagnóstico. Por favor revise y apruebe el presupuesto.',
    ESPERANDO_REPUESTO: 'Estamos esperando la llegada de repuestos necesarios.',
    EN_REPARACION: 'Su vehículo está en reparación.',
    LISTO_PARA_ENTREGAR: '¡Su vehículo está listo! Puede pasar a retirarlo.',
    ENTREGADO: 'Su vehículo ha sido entregado. Gracias por preferirnos.',
  };

  const statusMessage = statusMessages[data.status] || 'El estado de su orden ha cambiado.';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #10b981; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9fafb; }
        .status-box { background: white; padding: 20px; margin: 20px 0; border-radius: 8px; text-align: center; }
        .status { font-size: 24px; font-weight: bold; color: #10b981; }
        .button { display: inline-block; padding: 12px 24px; background: #10b981; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Actualización de Estado</h1>
        </div>

        <div class="content">
          <p>Estimado/a ${data.customerName},</p>

          <p>Le informamos que el estado de su vehículo <strong>${data.vehicleBrand} ${data.vehicleModel}</strong> (${data.licensePlate}) ha cambiado.</p>

          <div class="status-box">
            <p class="status">${data.status}</p>
            <p>${statusMessage}</p>
          </div>

          <p>Puede ver los detalles completos en:</p>

          <a href="${data.trackingUrl}" class="button">Ver Estado Completo</a>

          <p>Orden: <strong>${data.orderNumber}</strong></p>
        </div>

        <div class="footer">
          <p>Este es un mensaje automático, por favor no responder.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject,
    html,
  });
}

/**
 * Recordatorio de mantenimiento
 */
export async function sendMaintenanceReminder(
  email: string,
  data: ReminderEmailData
): Promise<boolean> {
  const subject = `Recordatorio de Mantenimiento - ${data.vehicleBrand} ${data.vehicleModel}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #f59e0b; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9fafb; }
        .reminder-box { background: white; padding: 20px; margin: 20px 0; border-left: 4px solid #f59e0b; }
        .button { display: inline-block; padding: 12px 24px; background: #f59e0b; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>⚠️ Recordatorio de Mantenimiento</h1>
        </div>

        <div class="content">
          <p>Estimado/a ${data.customerName},</p>

          <p>Le recordamos que su vehículo <strong>${data.vehicleBrand} ${data.vehicleModel}</strong> (${data.licensePlate}) requiere mantenimiento.</p>

          <div class="reminder-box">
            <strong>Tipo de Mantenimiento:</strong> ${data.maintenanceType}<br>
            <strong>Kilometraje Actual:</strong> ${data.currentKilometers.toLocaleString('es-CL')} km<br>
            ${data.recommendedKilometers ? `<strong>Kilometraje Recomendado:</strong> ${data.recommendedKilometers.toLocaleString('es-CL')} km<br>` : ''}
            ${data.recommendedDate ? `<strong>Fecha Recomendada:</strong> ${new Date(data.recommendedDate).toLocaleDateString('es-CL')}<br>` : ''}
          </div>

          <p>Mantener su vehículo al día con los mantenimientos programados ayuda a:</p>
          <ul>
            <li>Prolongar la vida útil del vehículo</li>
            <li>Prevenir averías costosas</li>
            <li>Mantener la garantía vigente</li>
            <li>Asegurar su seguridad en la carretera</li>
          </ul>

          <p>¿Desea agendar una cita?</p>

          <a href="tel:+56912345678" class="button">Llamar al Taller</a>

          <p>Estamos a su disposición.</p>
        </div>

        <div class="footer">
          <p>Este es un mensaje automático, por favor no responder.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject,
    html,
  });
}

/**
 * Email de bienvenida para nuevo cliente
 */
export async function sendWelcomeEmail(
  email: string,
  customerName: string
): Promise<boolean> {
  const subject = 'Bienvenido a Nuestro Taller';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #6366f1; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9fafb; }
        .features { background: white; padding: 20px; margin: 20px 0; }
        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>¡Bienvenido!</h1>
        </div>

        <div class="content">
          <p>Estimado/a ${customerName},</p>

          <p>Gracias por registrarse en nuestro taller. Estamos comprometidos a brindarle el mejor servicio para su vehículo.</p>

          <div class="features">
            <h3>Beneficios de ser nuestro cliente:</h3>
            <ul>
              <li>✅ Seguimiento en tiempo real de reparaciones</li>
              <li>✅ Recordatorios automáticos de mantenimiento</li>
              <li>✅ Historial completo de servicios</li>
              <li>✅ Atención personalizada</li>
              <li>✅ Precios competitivos</li>
            </ul>
          </div>

          <p>Ante cualquier consulta, no dude en contactarnos.</p>

          <p>¡Esperamos poder atenderle pronto!</p>
        </div>

        <div class="footer">
          <p>Taller Mecánico - Servicio de Calidad</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject,
    html,
  });
}

/**
 * Notificación de cotización lista
 */
export async function sendQuoteReady(
  email: string,
  customerName: string,
  quoteNumber: string,
  amount: number,
  quoteUrl: string
): Promise<boolean> {
  const subject = `Cotización ${quoteNumber} Lista`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #8b5cf6; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9fafb; }
        .amount-box { background: white; padding: 20px; margin: 20px 0; text-align: center; border: 2px solid #8b5cf6; }
        .amount { font-size: 36px; font-weight: bold; color: #8b5cf6; }
        .button { display: inline-block; padding: 12px 24px; background: #8b5cf6; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Cotización Lista</h1>
        </div>

        <div class="content">
          <p>Estimado/a ${customerName},</p>

          <p>Hemos preparado la cotización para el servicio solicitado.</p>

          <div class="amount-box">
            <p>Monto Total</p>
            <p class="amount">$${amount.toLocaleString('es-CL')}</p>
            <p>Cotización N° ${quoteNumber}</p>
          </div>

          <p>Puede revisar el detalle completo de la cotización en:</p>

          <a href="${quoteUrl}" class="button">Ver Cotización Completa</a>

          <p>La cotización tiene una validez de 15 días.</p>

          <p>Quedamos atentos a su respuesta.</p>
        </div>

        <div class="footer">
          <p>Este es un mensaje automático, por favor no responder.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject,
    html,
  });
}

export default {
  sendEmail,
  sendWorkOrderCreated,
  sendWorkOrderStatusUpdate,
  sendMaintenanceReminder,
  sendWelcomeEmail,
  sendQuoteReady,
};
