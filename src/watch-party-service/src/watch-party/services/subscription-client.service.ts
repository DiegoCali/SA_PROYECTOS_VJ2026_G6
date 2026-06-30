import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom, timeout } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

interface SubscriptionDetailResponse {
  active: boolean;
  planNombre: string;
  estado: string;
  errorMessage: string;
}

interface SubscriptionServiceGrpc {
  getSubscriptionDetail(req: {
    userId: string;
  }): Observable<SubscriptionDetailResponse>;
}

/**
 * Cliente gRPC hacia subscription-service. Encapsula la validación de plan
 * Premium (antes vivía en el api-gateway).
 */
@Injectable()
export class SubscriptionClientService implements OnModuleInit {
  private readonly logger = new Logger(SubscriptionClientService.name);
  private subscriptionGrpc?: SubscriptionServiceGrpc;

  constructor(
    @Inject('SUBSCRIPTION_SERVICE') private readonly client: ClientGrpc,
  ) {}

  onModuleInit() {
    this.subscriptionGrpc = this.client.getService<SubscriptionServiceGrpc>(
      'SubscriptionService',
    );
  }

  async isPremium(userId: string): Promise<boolean> {
    if (!this.subscriptionGrpc) return false;
    try {
      const detail = await firstValueFrom(
        this.subscriptionGrpc
          .getSubscriptionDetail({ userId })
          .pipe(timeout(5000)),
      );
      return !!detail.active && detail.planNombre?.toLowerCase() === 'premium';
    } catch (error) {
      this.logger.error(
        `No se pudo validar el plan de ${userId}: ${(error as Error).message}`,
      );
      return false;
    }
  }
}
