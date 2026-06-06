import { Injectable } from '@nestjs/common';
import { NotificationTemplateService } from './notification-template.service';
import { NotificationValidationService } from './notification-validation.service';
import { NotificationWorkflowService } from './notification-workflow.service';
import {
  BulkNotificationResponse,
  NEW_CONTENT_ALERT,
  NewContentAlertRequest,
  NotificationResponse,
  PURCHASE_RECEIPT,
  PurchaseReceiptRequest,
  REGISTRATION_CONFIRMATION,
  RegistrationConfirmationRequest,
} from './types';

const REGISTRATION_SUBJECT = 'Bienvenido a Quetxal TV';
const PURCHASE_RECEIPT_SUBJECT = 'Recibo de compra Quetxal TV';
const NEW_CONTENT_ALERT_SUBJECT = 'Nuevo estreno en Quetxal TV';

@Injectable()
export class NotificationService {
  constructor(
    private readonly workflow: NotificationWorkflowService,
    private readonly templates: NotificationTemplateService,
    private readonly validation: NotificationValidationService,
  ) {}

  async sendRegistrationConfirmation(
    request: RegistrationConfirmationRequest,
  ): Promise<NotificationResponse> {
    return this.workflow.sendSingle({
      request,
      type: REGISTRATION_CONFIRMATION,
      failureSubject: REGISTRATION_SUBJECT,
      normalize: (input) => this.validation.normalizeRecipient(input),
      validate: (recipient) => this.validation.validateRecipient(recipient),
      buildContent: (recipient) => this.templates.buildRegistrationEmail(recipient.name),
    });
  }

  async sendPurchaseReceipt(request: PurchaseReceiptRequest): Promise<NotificationResponse> {
    return this.workflow.sendSingle({
      request,
      type: PURCHASE_RECEIPT,
      failureSubject: PURCHASE_RECEIPT_SUBJECT,
      normalize: (input) => this.validation.normalizePurchaseReceipt(input),
      validate: (receipt) => this.validation.validatePurchaseReceipt(receipt),
      buildContent: (receipt) => this.templates.buildPurchaseReceiptEmail(receipt),
    });
  }

  async sendNewContentAlert(request: NewContentAlertRequest): Promise<BulkNotificationResponse> {
    const alert = this.validation.normalizeNewContentAlert(request);
    const contentValidationError = this.validation.validateNewContent(alert);

    if (contentValidationError) {
      return alert.recipients.length
        ? this.workflow.recordBulkFailures(
            alert.recipients,
            NEW_CONTENT_ALERT,
            NEW_CONTENT_ALERT_SUBJECT,
            contentValidationError,
          )
        : this.workflow.emptyBulkFailure(contentValidationError);
    }

    return this.workflow.sendBulk({
      recipients: alert.recipients,
      type: NEW_CONTENT_ALERT,
      failureSubject: NEW_CONTENT_ALERT_SUBJECT,
      validate: (recipient) => this.validation.validateRecipient(recipient),
      buildContent: (recipient) => this.templates.buildNewContentAlertEmail(alert, recipient.name),
    });
  }
}
