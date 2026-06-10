import { Injectable, Logger } from '@nestjs/common';
import { MailService } from '../../mail/mail.service';
import { NotificationRepository } from '../repositories/notification.repository';
import {
  BulkNotificationResponse,
  EmailContent,
  NotificationRecipient,
  NotificationResponse,
} from '../entities/types';

type SingleNotificationConfig<Request, Normalized extends NotificationRecipient> = {
  request: Request;
  type: string;
  failureSubject: string;
  normalize: (request: Request) => Normalized;
  validate: (normalized: Normalized) => string;
  buildContent: (normalized: Normalized) => EmailContent;
};

type BulkNotificationConfig = {
  recipients: NotificationRecipient[];
  type: string;
  failureSubject: string;
  validate: (recipient: NotificationRecipient) => string;
  buildContent: (recipient: NotificationRecipient) => EmailContent;
};

@Injectable()
export class NotificationWorkflowService {
  private readonly logger = new Logger(NotificationWorkflowService.name);

  constructor(
    private readonly repository: NotificationRepository,
    private readonly mailService: MailService,
  ) {}

  async sendSingle<Request, Normalized extends NotificationRecipient>(
    config: SingleNotificationConfig<Request, Normalized>,
  ): Promise<NotificationResponse> {
    const recipient = config.normalize(config.request);
    const validationError = config.validate(recipient);

    if (validationError) {
      return this.recordFailure(recipient, config.type, config.failureSubject, validationError);
    }

    return this.sendTrackedEmail({
      userId: recipient.userId,
      email: recipient.email,
      type: config.type,
      content: config.buildContent(recipient),
    });
  }

  async sendBulk(config: BulkNotificationConfig): Promise<BulkNotificationResponse> {
    const results: NotificationResponse[] = [];

    for (const recipient of config.recipients) {
      results.push(
        await this.sendSingle({
          request: recipient,
          type: config.type,
          failureSubject: config.failureSubject,
          normalize: (input) => input,
          validate: config.validate,
          buildContent: config.buildContent,
        }),
      );
    }

    return this.toBulkResponse(config.recipients, results);
  }

  async recordBulkFailures(
    recipients: NotificationRecipient[],
    type: string,
    subject: string,
    errorMessage: string,
  ): Promise<BulkNotificationResponse> {
    const notificationIds: string[] = [];

    for (const recipient of recipients) {
      const result = await this.recordFailure(recipient, type, subject, errorMessage);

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

  emptyBulkFailure(errorMessage: string): BulkNotificationResponse {
    return {
      success: false,
      sentCount: 0,
      failedCount: 0,
      notificationIds: [],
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
      const notificationId = await this.repository.createAttempt({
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
      const notificationId = await this.repository.recordFailure(recipient, type, subject, errorMessage);
      return { success: false, notificationId, errorMessage };
    } catch (error) {
      return { success: false, notificationId: '', errorMessage: this.toErrorMessage(error) };
    }
  }

  private toBulkResponse(
    recipients: NotificationRecipient[],
    results: NotificationResponse[],
  ): BulkNotificationResponse {
    const sentCount = results.filter((result) => result.success).length;
    const failedResults = results.filter((result) => !result.success);
    const notificationIds = results
      .map((result) => result.notificationId)
      .filter((notificationId) => Boolean(notificationId));
    const errorMessage = results
      .map((result, index) => {
        if (result.success) {
          return '';
        }

        const recipient = recipients[index];
        return result.errorMessage ? `${recipient?.email || 'sin correo'}: ${result.errorMessage}` : '';
      })
      .filter(Boolean)
      .join(' | ');

    return {
      success: failedResults.length === 0,
      sentCount,
      failedCount: failedResults.length,
      notificationIds,
      errorMessage,
    };
  }

  private toErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return 'Error desconocido al enviar correo';
  }

  private async safeMarkSent(notificationId: string): Promise<void> {
    try {
      await this.repository.markSent(notificationId);
    } catch (error) {
      this.logger.warn(`No se pudo marcar notificacion como enviada: ${this.toErrorMessage(error)}`);
    }
  }

  private async safeMarkFailed(notificationId: string, errorMessage: string): Promise<void> {
    try {
      await this.repository.markFailed(notificationId, errorMessage);
    } catch (error) {
      this.logger.warn(`No se pudo marcar notificacion como fallida: ${this.toErrorMessage(error)}`);
    }
  }
}
