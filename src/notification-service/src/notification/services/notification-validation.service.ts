import { Injectable } from '@nestjs/common';
import {
  NewContentAlertRequest,
  NotificationRecipient,
  PurchaseReceiptRequest,
} from '../entities/types';

@Injectable()
export class NotificationValidationService {
  normalizeRecipient(request: Partial<NotificationRecipient>): NotificationRecipient {
    return {
      userId: request?.userId?.trim() || '',
      email: request?.email?.trim().toLowerCase() || '',
      name: request?.name?.trim() || '',
    };
  }

  normalizePurchaseReceipt(request: PurchaseReceiptRequest): PurchaseReceiptRequest {
    return {
      ...request,
      ...this.normalizeRecipient(request),
      planName: request?.planName?.trim() || '',
      currency: request?.currency?.trim().toUpperCase() || 'USD',
      paymentId: request?.paymentId?.trim() || '',
      amountPaid: Number(request?.amountPaid || 0),
    };
  }

  normalizeNewContentAlert(request: NewContentAlertRequest): NewContentAlertRequest {
    return {
      recipients: (request?.recipients || []).map((recipient) => this.normalizeRecipient(recipient)),
      title: request?.title?.trim() || '',
      contentType: request?.contentType?.trim() || 'Contenido',
      releaseYear: Number(request?.releaseYear || 0),
      description: request?.description?.trim() || '',
    };
  }

  validateRecipient(recipient: NotificationRecipient): string {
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

  validatePurchaseReceipt(request: PurchaseReceiptRequest): string {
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

  validateNewContent(request: NewContentAlertRequest): string {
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

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}
