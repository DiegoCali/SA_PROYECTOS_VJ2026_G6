import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { MailService } from '../mail/mail.service';
import {
  BulkNotificationResponse,
  EmailContent,
  NEW_CONTENT_ALERT,
  NewContentAlertRequest,
  NotificationRecipient,
  NotificationResponse,
  PURCHASE_RECEIPT,
  PurchaseReceiptRequest,
  REGISTRATION_CONFIRMATION,
  RegistrationConfirmationRequest,
} from './types';

type NotificationStatus = 'PENDIENTE' | 'ENVIADO' | 'FALLIDO';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly mailService: MailService,
  ) {}

  async sendRegistrationConfirmation(
    request: RegistrationConfirmationRequest,
  ): Promise<NotificationResponse> {
    const normalizedRequest = this.normalizeRecipient(request);
    const validationError = this.validateRecipient(normalizedRequest);

    if (validationError) {
      return this.recordFailure(normalizedRequest, REGISTRATION_CONFIRMATION, 'Bienvenido a Quetxal TV', validationError);
    }

    return this.sendTrackedEmail({
      userId: normalizedRequest.userId,
      email: normalizedRequest.email,
      type: REGISTRATION_CONFIRMATION,
      content: this.buildRegistrationEmail(normalizedRequest.name),
    });
  }

  async sendPurchaseReceipt(request: PurchaseReceiptRequest): Promise<NotificationResponse> {
    const normalizedRequest = {
      ...request,
      ...this.normalizeRecipient(request),
      planName: request?.planName?.trim() || '',
      currency: request?.currency?.trim().toUpperCase() || 'USD',
      paymentId: request?.paymentId?.trim() || '',
      amountPaid: Number(request?.amountPaid || 0),
    };
    const validationError = this.validatePurchaseReceipt(normalizedRequest);

    if (validationError) {
      return this.recordFailure(normalizedRequest, PURCHASE_RECEIPT, 'Recibo de compra Quetxal TV', validationError);
    }

    return this.sendTrackedEmail({
      userId: normalizedRequest.userId,
      email: normalizedRequest.email,
      type: PURCHASE_RECEIPT,
      content: this.buildPurchaseReceiptEmail(normalizedRequest),
    });
  }

  async sendNewContentAlert(request: NewContentAlertRequest): Promise<BulkNotificationResponse> {
    const normalizedRequest = {
      recipients: (request?.recipients || []).map((recipient) => this.normalizeRecipient(recipient)),
      title: request?.title?.trim() || '',
      contentType: request?.contentType?.trim() || 'Contenido',
      releaseYear: Number(request?.releaseYear || 0),
      description: request?.description?.trim() || '',
    };
    const contentValidationError = this.validateNewContent(normalizedRequest);

    if (contentValidationError) {
      if (normalizedRequest.recipients.length) {
        return this.recordBulkFailures(normalizedRequest.recipients, contentValidationError);
      }

      return {
        success: false,
        sentCount: 0,
        failedCount: 0,
        notificationIds: [],
        errorMessage: contentValidationError,
      };
    }

    let sentCount = 0;
    let failedCount = 0;
    const notificationIds: string[] = [];
    const errors: string[] = [];

    for (const recipient of normalizedRequest.recipients) {
      const recipientValidationError = this.validateRecipient(recipient);
      const result = recipientValidationError
        ? await this.recordFailure(recipient, NEW_CONTENT_ALERT, 'Nuevo estreno en Quetxal TV', recipientValidationError)
        : await this.sendTrackedEmail({
            userId: recipient.userId,
            email: recipient.email,
            type: NEW_CONTENT_ALERT,
            content: this.buildNewContentAlertEmail(normalizedRequest, recipient.name),
          });

      if (result.notificationId) {
        notificationIds.push(result.notificationId);
      }

      if (result.success) {
        sentCount += 1;
      } else {
        failedCount += 1;
        if (result.errorMessage) {
          errors.push(`${recipient.email || 'sin correo'}: ${result.errorMessage}`);
        }
      }
    }

    return {
      success: failedCount === 0,
      sentCount,
      failedCount,
      notificationIds,
      errorMessage: errors.join(' | '),
    };
  }

  private async recordBulkFailures(
    recipients: NotificationRecipient[],
    errorMessage: string,
  ): Promise<BulkNotificationResponse> {
    const notificationIds: string[] = [];

    for (const recipient of recipients) {
      const result = await this.recordFailure(
        recipient,
        NEW_CONTENT_ALERT,
        'Nuevo estreno en Quetxal TV',
        errorMessage,
      );

      if (result.notificationId) {
        notificationIds.push(result.notificationId);
      }
    }

    return {
      success: false,
      sentCount: 0,
      failedCount: recipients.length,
      notificationIds,
      errorMessage,
    };
  }

  private async sendTrackedEmail(input: {
    userId: string;
    email: string;
    type: string;
    content: EmailContent;
  }): Promise<NotificationResponse> {
    try {
      const notificationId = await this.createAttempt({
        userId: input.userId,
        type: input.type,
        email: input.email,
        subject: input.content.subject,
        status: 'PENDIENTE',
      });

      try {
        await this.mailService.send({
          to: input.email,
          subject: input.content.subject,
          text: input.content.text,
          html: input.content.html,
        });
        await this.safeMarkSent(notificationId);

        return { success: true, notificationId, errorMessage: '' };
      } catch (error) {
        const errorMessage = this.toErrorMessage(error);
        this.logger.warn(`No se pudo enviar correo ${input.type}: ${errorMessage}`);
        await this.safeMarkFailed(notificationId, errorMessage);

        return { success: false, notificationId, errorMessage };
      }
    } catch (error) {
      const errorMessage = this.toErrorMessage(error);
      this.logger.warn(`No se pudo registrar notificacion ${input.type}: ${errorMessage}`);

      return { success: false, notificationId: '', errorMessage };
    }
  }

  private async recordFailure(
    recipient: NotificationRecipient,
    type: string,
    subject: string,
    errorMessage: string,
  ): Promise<NotificationResponse> {
    try {
      const notificationId = await this.createAttempt({
        userId: recipient.userId,
        type,
        email: recipient.email,
        subject,
        status: 'FALLIDO',
        errorMessage,
      });

      return { success: false, notificationId, errorMessage };
    } catch (error) {
      return { success: false, notificationId: '', errorMessage: this.toErrorMessage(error) };
    }
  }

  private normalizeRecipient(request: Partial<NotificationRecipient>): NotificationRecipient {
    return {
      userId: request?.userId?.trim() || '',
      email: request?.email?.trim().toLowerCase() || '',
      name: request?.name?.trim() || '',
    };
  }

  private validateRecipient(recipient: NotificationRecipient): string {
    if (!recipient.userId) {
      return 'El usuario_id es requerido';
    }

    if (!recipient.email || !this.isValidEmail(recipient.email)) {
      return 'El correo destino es invalido';
    }

    if (!recipient.name) {
      return 'El nombre del destinatario es requerido';
    }

    return '';
  }

  private validatePurchaseReceipt(request: PurchaseReceiptRequest): string {
    const recipientError = this.validateRecipient(request);
    if (recipientError) {
      return recipientError;
    }

    if (!request.planName) {
      return 'El nombre del plan es requerido';
    }

    if (!request.amountPaid || request.amountPaid <= 0) {
      return 'El monto pagado es requerido';
    }

    if (!request.paymentId) {
      return 'El identificador del pago es requerido';
    }

    return '';
  }

  private validateNewContent(request: NewContentAlertRequest): string {
    if (!request.recipients.length) {
      return 'Debe incluir al menos un destinatario';
    }

    if (!request.title) {
      return 'El titulo del contenido es requerido';
    }

    if (!request.contentType) {
      return 'El tipo de contenido es requerido';
    }

    return '';
  }

  private buildRegistrationEmail(name: string): EmailContent {
    const displayName = name.trim();
    const subject = 'Bienvenido a Quetxal TV';
    const text = [
      `Hola ${displayName},`,
      '',
      'Tu cuenta en Quetxal TV fue registrada exitosamente.',
      'Ya puedes iniciar sesion y crear tus perfiles para empezar a ver peliculas y series.',
      '',
      'Equipo Quetxal TV',
    ].join('\n');
    const html = this.buildEmailLayout({
      eyebrow: 'Cuenta creada',
      title: 'Bienvenido a Quetxal TV',
      intro: `Hola ${this.escapeHtml(displayName)}, tu cuenta fue registrada exitosamente.`,
      body: [
        'Ya puedes iniciar sesion, elegir tu plan y crear perfiles para tu familia.',
        'Gracias por ser parte de QuetxalTV.',
      ],
      ctaLabel: 'Explorar catalogo',
    });

    return { subject, text, html };
  }

  private buildPurchaseReceiptEmail(request: PurchaseReceiptRequest): EmailContent {
    const subject = 'Recibo de compra Quetxal TV';
    const amount = this.formatMoney(request.amountPaid, request.currency);
    const text = [
      `Hola ${request.name},`,
      '',
      `Recibimos tu pago del plan ${request.planName}.`,
      `Monto: ${amount}`,
      `ID de pago: ${request.paymentId}`,
      '',
      'Tu suscripcion se encuentra activa.',
      '',
      'Equipo Quetxal TV',
    ].join('\n');
    const html = this.buildEmailLayout({
      eyebrow: 'Pago confirmado',
      title: 'Tu suscripcion esta activa',
      intro: `Hola ${this.escapeHtml(request.name)}, recibimos tu pago correctamente.`,
      body: [
        `Plan: <strong>${this.escapeHtml(request.planName)}</strong>`,
        `Monto: <strong>${this.escapeHtml(amount)}</strong>`,
        `ID de pago: <span style="font-family: monospace;">${this.escapeHtml(request.paymentId)}</span>`,
      ],
      ctaLabel: 'Continuar viendo',
    });

    return { subject, text, html };
  }

  private buildNewContentAlertEmail(
    request: NewContentAlertRequest,
    recipientName: string,
  ): EmailContent {
    const contentLabel = request.releaseYear
      ? `${request.contentType} - ${request.releaseYear}`
      : request.contentType;
    const subject = `Nuevo estreno: ${request.title}`;
    const text = [
      `Hola ${recipientName},`,
      '',
      `Ya esta disponible ${request.title}.`,
      `Tipo: ${contentLabel}`,
      request.description,
      '',
      'Equipo Quetxal TV',
    ]
      .filter(Boolean)
      .join('\n');
    const html = this.buildEmailLayout({
      eyebrow: 'Nuevo estreno',
      title: this.escapeHtml(request.title),
      intro: `Hola ${this.escapeHtml(recipientName)}, agregamos nuevo contenido al catalogo.`,
      body: [
        `<strong>${this.escapeHtml(contentLabel)}</strong>`,
        this.escapeHtml(request.description || 'Ya puedes encontrarlo disponible en QuetxalTV.'),
      ],
      ctaLabel: 'Ver novedades',
    });

    return { subject, text, html };
  }

  private buildEmailLayout(input: {
    eyebrow: string;
    title: string;
    intro: string;
    body: string[];
    ctaLabel: string;
  }): string {
    const bodyItems = input.body
      .map(
        (item) =>
          `<p style="margin: 0 0 12px; color: #3d3c4f; font-size: 15px; line-height: 1.6;">${item}</p>`,
      )
      .join('');

    return [
      '<!doctype html>',
      '<html>',
      '<body style="margin:0; padding:0; background:#f8f7fa; font-family: Arial, Helvetica, sans-serif; color:#3d3c4f;">',
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f7fa; padding:24px 12px;">',
      '<tr><td align="center">',
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px; background:#ffffff; border:1px solid #cec9d9; border-radius:16px; overflow:hidden;">',
      '<tr><td style="padding:28px 28px 20px; background:linear-gradient(135deg,#8a79ab,#e6a5b8);">',
      '<div style="display:inline-block; width:36px; height:36px; border-radius:10px; background:rgba(255,255,255,.22); text-align:center; line-height:36px; color:#fff; font-weight:700;">▶</div>',
      '<div style="margin-top:16px; color:#f8f7fa; font-size:22px; font-weight:700;">Quetxal<span style="color:#f0c88d;">TV</span></div>',
      '</td></tr>',
      '<tr><td style="padding:28px;">',
      `<div style="margin:0 0 10px; color:#8a79ab; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.08em;">${this.escapeHtml(input.eyebrow)}</div>`,
      `<h1 style="margin:0 0 14px; color:#3d3c4f; font-size:28px; line-height:1.15;">${input.title}</h1>`,
      `<p style="margin:0 0 18px; color:#6b6880; font-size:16px; line-height:1.6;">${input.intro}</p>`,
      bodyItems,
      `<div style="display:inline-block; margin-top:12px; padding:12px 18px; border-radius:999px; background:#8a79ab; color:#f8f7fa; font-size:14px; font-weight:700;">${this.escapeHtml(input.ctaLabel)}</div>`,
      '</td></tr>',
      '<tr><td style="padding:18px 28px; background:#f1eff5; color:#6b6880; font-size:12px; line-height:1.5;">',
      'Este correo fue generado automaticamente por QuetxalTV. Si no esperabas esta notificacion, puedes ignorarla.',
      '</td></tr>',
      '</table>',
      '</td></tr>',
      '</table>',
      '</body>',
      '</html>',
    ].join('');
  }

  private async createAttempt(input: {
    userId: string;
    type: string;
    email: string;
    subject: string;
    status: NotificationStatus;
    errorMessage?: string;
  }): Promise<string> {
    const result = await this.db.query<{ id: string }>(
      `INSERT INTO notificaciones_correo
       (usuario_id, tipo_notificacion, correo_destino, asunto, estado, error_mensaje)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        this.normalizeUuid(input.userId),
        input.type,
        input.email,
        input.subject,
        input.status,
        input.errorMessage || null,
      ],
    );

    return result.rows[0].id;
  }

  private async markAttempt(
    notificationId: string,
    status: 'ENVIADO' | 'FALLIDO',
    errorMessage = '',
  ): Promise<void> {
    await this.db.query(
      `UPDATE notificaciones_correo
       SET estado = $2,
           error_mensaje = $3,
           enviado_en = CASE WHEN $2 = 'ENVIADO' THEN NOW() ELSE enviado_en END
       WHERE id = $1`,
      [notificationId, status, errorMessage || null],
    );
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  private formatMoney(amount: number, currency: string): string {
    return `${currency} ${amount.toFixed(2)}`;
  }

  private normalizeUuid(value: string): string | null {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidPattern.test(value || '') ? value : null;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private toErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return 'Error desconocido al enviar correo';
  }

  private async safeMarkSent(notificationId: string): Promise<void> {
    try {
      await this.markAttempt(notificationId, 'ENVIADO');
    } catch (error) {
      this.logger.warn(`No se pudo marcar notificacion como enviada: ${this.toErrorMessage(error)}`);
    }
  }

  private async safeMarkFailed(notificationId: string, errorMessage: string): Promise<void> {
    try {
      await this.markAttempt(notificationId, 'FALLIDO', errorMessage);
    } catch (error) {
      this.logger.warn(`No se pudo marcar notificacion como fallida: ${this.toErrorMessage(error)}`);
    }
  }
}
