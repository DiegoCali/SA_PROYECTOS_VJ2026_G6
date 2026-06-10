import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { NotificationRecipient, NotificationStatus } from '../entities/types';

@Injectable()
export class NotificationRepository {
  constructor(private readonly db: DatabaseService) {}

  async createAttempt(input: {
    userId: string;
    type: string;
    email: string;
    subject: string;
    status: NotificationStatus;
    errorMessage?: string;
  }): Promise<string> {
    const result = await this.db.query<{ id: string }>(
      `SELECT fn_registrar_notificacion_correo($1, $2, $3, $4, $5, $6) AS id`,
      [
        input.userId,
        input.type,
        input.email,
        input.subject,
        input.status,
        input.errorMessage || null,
      ],
    );

    return result.rows[0].id;
  }

  async markSent(notificationId: string): Promise<void> {
    await this.markAttempt(notificationId, 'ENVIADO');
  }

  async markFailed(notificationId: string, errorMessage: string): Promise<void> {
    await this.markAttempt(notificationId, 'FALLIDO', errorMessage);
  }

  async recordFailure(
    recipient: NotificationRecipient,
    type: string,
    subject: string,
    errorMessage: string,
  ): Promise<string> {
    return this.createAttempt({
      userId: recipient.userId,
      type,
      email: recipient.email,
      subject,
      status: 'FALLIDO',
      errorMessage,
    });
  }

  private async markAttempt(
    notificationId: string,
    status: 'ENVIADO' | 'FALLIDO',
    errorMessage = '',
  ): Promise<void> {
    await this.db.query(
      `SELECT fn_actualizar_estado_notificacion_correo($1, $2, $3)`,
      [notificationId, status, errorMessage || null],
    );
  }
}
