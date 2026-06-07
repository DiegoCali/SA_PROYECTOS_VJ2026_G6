import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom, timeout } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

interface NotificationGrpc {
  sendPurchaseReceipt(request: {
    userId: string;
    planName: string;
    amountPaid: number;
    currency: string;
    paymentId: string;
  }): Observable<{ success: boolean; notificationId: string; errorMessage: string }>;
}

@Injectable()
export class NotificationClientService implements OnModuleInit {
  private readonly logger = new Logger(NotificationClientService.name);
  private notificationGrpc?: NotificationGrpc;

  constructor(
    @Inject('NOTIFICATION_SERVICE') private readonly client: ClientGrpc,
  ) {}

  onModuleInit() {
    this.notificationGrpc = this.client.getService<NotificationGrpc>('NotificationService');
  }

  async sendPurchaseReceipt(
    userId: string,
    planName: string,
    amountPaid: number,
    currency: string,
    paymentId: string,
  ): Promise<void> {
    if (!this.notificationGrpc) return;

    try {
      await firstValueFrom(
        this.notificationGrpc
          .sendPurchaseReceipt({ userId, planName, amountPaid, currency, paymentId })
          .pipe(timeout(5000)),
      );
      this.logger.log(`Purchase receipt sent for user=${userId} payment=${paymentId}`);
    } catch (error) {
      this.logger.warn(`No se pudo enviar recibo de compra: ${(error as Error).message}`);
    }
  }
}
