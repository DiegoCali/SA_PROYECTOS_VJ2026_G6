import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { SubscriptionService } from '../services/subscription.service.js';

@Controller()
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @GrpcMethod('SubscriptionService', 'EnsureAccountSubscription')
  ensureAccountSubscription(data: { userId: string }) {
    return this.subscriptionService.ensureAccountSubscription(data);
  }

  @GrpcMethod('SubscriptionService', 'GetAccountSubscriptionStatus')
  getAccountSubscriptionStatus(data: { userId: string }) {
    return this.subscriptionService.getAccountSubscriptionStatus(data);
  }

  @GrpcMethod('SubscriptionService', 'GetPlans')
  getPlans(data: { currency: string }) {
    return this.subscriptionService.getPlans(data);
  }

  @GrpcMethod('SubscriptionService', 'ProcessPayment')
  processPayment(data: {
    userId: string;
    planId: string;
    currency: string;
    cardNumber: string;
    cardHolder: string;
    expiryMonth: string;
    expiryYear: string;
  }) {
    return this.subscriptionService.processPayment(data);
  }

  @GrpcMethod('SubscriptionService', 'CancelSubscription')
  cancelSubscription(data: { userId: string }) {
    return this.subscriptionService.cancelSubscription(data);
  }

  @GrpcMethod('SubscriptionService', 'ChangePlan')
  changePlan(data: { userId: string; newPlanId: string }) {
    return this.subscriptionService.changePlan(data);
  }

  @GrpcMethod('SubscriptionService', 'GetSubscriptionDetail')
  getSubscriptionDetail(data: { userId: string }) {
    return this.subscriptionService.getSubscriptionDetail(data);
  }

  @GrpcMethod('SubscriptionService', 'GetSubscriptionAuditLog')
  getSubscriptionAuditLog(data: { accion: string; desde: string; hasta: string; page: number; limit: number }) {
    return this.subscriptionService.getSubscriptionAuditLog({
      accion: data.accion || undefined,
      desde: data.desde || undefined,
      hasta: data.hasta || undefined,
      page: data.page || 1,
      limit: data.limit || 20,
    });
  }
}
