import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom, timeout } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

export interface SubscriptionStatus {
  active: boolean;
  subscriptionId: string;
  planId: string;
  maxProfiles: number;
  errorMessage: string;
}

interface SubscriptionGrpc {
  ensureAccountSubscription(request: { userId: string }): Observable<SubscriptionStatus>;
  getAccountSubscriptionStatus(request: { userId: string }): Observable<SubscriptionStatus>;
}

@Injectable()
export class SubscriptionClientService implements OnModuleInit {
  private readonly logger = new Logger(SubscriptionClientService.name);
  private subscriptionGrpc?: SubscriptionGrpc;

  constructor(
    @Inject('SUBSCRIPTION_SERVICE') private readonly client: ClientGrpc,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    this.subscriptionGrpc = this.client.getService<SubscriptionGrpc>('SubscriptionService');
  }

  async ensureAccountSubscription(userId: string): Promise<SubscriptionStatus> {
    if (!this.configService.get<boolean>('subscriptionService.enabled') || !this.subscriptionGrpc) {
      return { active: true, subscriptionId: '', planId: '', maxProfiles: 5, errorMessage: '' };
    }

    try {
      return await firstValueFrom(
        this.subscriptionGrpc.ensureAccountSubscription({ userId }).pipe(timeout(3000)),
      );
    } catch (error) {
      this.logger.warn(`No se pudo asegurar suscripción de cuenta: ${(error as Error).message}`);
      return { active: true, subscriptionId: '', planId: '', maxProfiles: 5, errorMessage: '' };
    }
  }

  async getAccountSubscriptionStatus(userId: string): Promise<SubscriptionStatus> {
    if (!this.configService.get<boolean>('subscriptionService.enabled') || !this.subscriptionGrpc) {
      return { active: true, subscriptionId: '', planId: '', maxProfiles: 5, errorMessage: '' };
    }

    try {
      return await firstValueFrom(
        this.subscriptionGrpc.getAccountSubscriptionStatus({ userId }).pipe(timeout(3000)),
      );
    } catch (error) {
      this.logger.warn(`No se pudo consultar suscripción de cuenta: ${(error as Error).message}`);
      return { active: true, subscriptionId: '', planId: '', maxProfiles: 5, errorMessage: '' };
    }
  }
}
