import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { NotificationService } from './notification.service';
import {
  BulkNotificationResponse,
  NewContentAlertRequest,
  NotificationResponse,
  PurchaseReceiptRequest,
  RegistrationConfirmationRequest,
} from './types';

@Controller()
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @GrpcMethod('NotificationService', 'SendRegistrationConfirmation')
  sendRegistrationConfirmation(
    request: RegistrationConfirmationRequest,
  ): Promise<NotificationResponse> {
    return this.notificationService.sendRegistrationConfirmation(request);
  }

  @GrpcMethod('NotificationService', 'SendPurchaseReceipt')
  sendPurchaseReceipt(request: PurchaseReceiptRequest): Promise<NotificationResponse> {
    return this.notificationService.sendPurchaseReceipt(request);
  }

  @GrpcMethod('NotificationService', 'SendNewContentAlert')
  sendNewContentAlert(request: NewContentAlertRequest): Promise<BulkNotificationResponse> {
    return this.notificationService.sendNewContentAlert(request);
  }
}
