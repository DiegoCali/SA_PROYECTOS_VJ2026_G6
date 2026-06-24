import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom, timeout } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

interface NotificationRecipient {
  userId: string;
  email: string;
  name: string;
}

interface NewContentAlertRequest {
  recipients: NotificationRecipient[];
  title: string;
  contentType: string;
  releaseYear: number;
  description: string;
}

interface BulkNotificationResponse {
  success: boolean;
  sentCount: number;
  failedCount: number;
  notificationIds: string[];
  errorMessage: string;
}

interface NotificationServiceGrpc {
  sendNewContentAlert(
    request: NewContentAlertRequest,
  ): Observable<BulkNotificationResponse>;
}

@Injectable()
export class NotificationClientService implements OnModuleInit {
  private readonly logger = new Logger(NotificationClientService.name);
  private notificationGrpc?: NotificationServiceGrpc;

  constructor(
    @Inject('NOTIFICATION_SERVICE') private readonly client: ClientGrpc,
  ) {}

  onModuleInit() {
    this.notificationGrpc = this.client.getService<NotificationServiceGrpc>(
      'NotificationService',
    );
  }

  async sendNewContentAlert(
    recipients: NotificationRecipient[],
    title: string,
    contentType: string,
    releaseYear: number,
    description: string,
  ): Promise<BulkNotificationResponse> {
    try {
      return await firstValueFrom(
        this.notificationGrpc
          .sendNewContentAlert({
            recipients,
            title,
            contentType,
            releaseYear,
            description,
          })
          .pipe(timeout(10000)),
      );
    } catch (error) {
      this.logger.error(
        `sendNewContentAlert error: ${(error as Error).message}`,
      );
      return {
        success: false,
        sentCount: 0,
        failedCount: 0,
        notificationIds: [],
        errorMessage: (error as Error).message,
      };
    }
  }
}
