import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom, timeout } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

interface PlanResponse {
  id: string;
  nombre: string;
  descripcion: string;
  precioMonto: number;
  codigoMoneda: string;
  maxPerfiles: number;
  calidadVideo: string;
  activo: boolean;
}

interface GetPlansResponse {
  plans: PlanResponse[];
  currency: string;
  isFallbackCurrency: boolean;
}

interface ProcessPaymentResponse {
  success: boolean;
  subscriptionId: string;
  paymentId: string;
  amountPaid: number;
  currency: string;
  errorMessage: string;
}

interface SubscriptionStatusResponse {
  active: boolean;
  subscriptionId: string;
  planId: string;
  maxProfiles: number;
  errorMessage: string;
}

interface SubscriptionDetailResponse {
  active: boolean;
  subscriptionId: string;
  planId: string;
  planNombre: string;
  maxPerfiles: number;
  calidadVideo: string;
  estado: string;
  iniciadoEn: number;
  proximoCobroEn: number;
  errorMessage: string;
}

interface OperationResponse {
  success: boolean;
  message: string;
}

interface SubscriptionServiceGrpc {
  getPlans(req: { currency: string }): Observable<GetPlansResponse>;
  processPayment(req: {
    userId: string;
    planId: string;
    currency: string;
    cardNumber: string;
    cardHolder: string;
    expiryMonth: string;
    expiryYear: string;
  }): Observable<ProcessPaymentResponse>;
  getAccountSubscriptionStatus(req: {
    userId: string;
  }): Observable<SubscriptionStatusResponse>;
  getSubscriptionDetail(req: {
    userId: string;
  }): Observable<SubscriptionDetailResponse>;
  cancelSubscription(req: { userId: string }): Observable<OperationResponse>;
  changePlan(req: {
    userId: string;
    newPlanId: string;
  }): Observable<OperationResponse>;
  getSubscriptionAuditLog(req: {
    accion?: string;
    desde?: string;
    hasta?: string;
    page?: number;
    limit?: number;
  }): Observable<GetSubscriptionAuditLogResponse>;
}

export interface SubscriptionAuditEntry {
  id: string;
  timestamp: string;
  accion: string;
  suscripcionId: string;
  usuarioId: string;
  usuarioNombre: string;
  estadoAnterior: string;
  estadoNuevo: string;
  detalle: string;
}

export interface GetSubscriptionAuditLogResponse {
  success: boolean;
  data: SubscriptionAuditEntry[];
  total: number;
  errorMessage: string;
}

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

  async getPlans(currency: string): Promise<GetPlansResponse> {
    return firstValueFrom(
      this.subscriptionGrpc
        .getPlans({ currency: currency || 'USD' })
        .pipe(timeout(5000)),
    );
  }

  async processPayment(
    userId: string,
    planId: string,
    currency: string,
    cardNumber: string,
    cardHolder: string,
    expiryMonth: string,
    expiryYear: string,
  ): Promise<ProcessPaymentResponse> {
    return firstValueFrom(
      this.subscriptionGrpc
        .processPayment({
          userId,
          planId,
          currency,
          cardNumber,
          cardHolder,
          expiryMonth,
          expiryYear,
        })
        .pipe(timeout(10000)),
    );
  }

  async getStatus(userId: string): Promise<SubscriptionStatusResponse> {
    return firstValueFrom(
      this.subscriptionGrpc
        .getAccountSubscriptionStatus({ userId })
        .pipe(timeout(5000)),
    );
  }

  async getDetail(userId: string): Promise<SubscriptionDetailResponse> {
    return firstValueFrom(
      this.subscriptionGrpc
        .getSubscriptionDetail({ userId })
        .pipe(timeout(5000)),
    );
  }

  async cancel(userId: string): Promise<OperationResponse> {
    return firstValueFrom(
      this.subscriptionGrpc.cancelSubscription({ userId }).pipe(timeout(5000)),
    );
  }

  async changePlan(
    userId: string,
    newPlanId: string,
  ): Promise<OperationResponse> {
    return firstValueFrom(
      this.subscriptionGrpc
        .changePlan({ userId, newPlanId })
        .pipe(timeout(5000)),
    );
  }

  async isPremium(userId: string): Promise<boolean> {
    try {
      const detail = await this.getDetail(userId);
      return !!detail.active && detail.planNombre?.toLowerCase() === 'premium';
    } catch (error) {
      this.logger.error(
        `No se pudo validar el plan de ${userId}: ${(error as Error).message}`,
      );
      return false;
    }
  }

  async getAuditLog(filters: {
    accion?: string;
    desde?: string;
    hasta?: string;
    page?: number;
    limit?: number;
  }): Promise<GetSubscriptionAuditLogResponse> {
    return firstValueFrom(
      this.subscriptionGrpc
        .getSubscriptionAuditLog(filters)
        .pipe(timeout(5000)),
    );
  }
}
