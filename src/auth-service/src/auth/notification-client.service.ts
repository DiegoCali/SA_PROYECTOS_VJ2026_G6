import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom, timeout } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

interface NotificationGrpc {
  sendRegistrationConfirmation(request: {
    userId: string;
    email: string;
    name: string;
  }): Observable<{ success: boolean; notificationId: string; errorMessage: string }>;
}

@Injectable()
export class NotificationClientService implements OnModuleInit {
  private readonly logger = new Logger(NotificationClientService.name);
  private notificationGrpc?: NotificationGrpc;

  constructor(
    @Inject('NOTIFICATION_SERVICE') private readonly client: ClientGrpc,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    this.notificationGrpc = this.client.getService<NotificationGrpc>('NotificationService');
  }

  async sendRegistrationConfirmation(userId: string, email: string, name: string): Promise<void> {
    if (!this.configService.get<boolean>('notificationService.enabled') || !this.notificationGrpc) {
      return;
    }

    try {
      await firstValueFrom(
        this.notificationGrpc
          .sendRegistrationConfirmation({ userId, email, name })
          .pipe(timeout(2500)),
      );
    } catch (error) {
      this.logger.warn(`No se pudo solicitar confirmación de registro: ${(error as Error).message}`);
    }
  }
}
