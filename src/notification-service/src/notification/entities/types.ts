export const REGISTRATION_CONFIRMATION = 'REGISTRO_CONFIRMACION';
export const PURCHASE_RECEIPT = 'RECIBO_COMPRA';
export const NEW_CONTENT_ALERT = 'NUEVA_PUBLICACION';

export type NotificationStatus = 'PENDIENTE' | 'ENVIADO' | 'FALLIDO';

export interface RegistrationConfirmationRequest {
  userId: string;
  email: string;
  name: string;
}

export interface PurchaseReceiptRequest {
  userId: string;
  email: string;
  name: string;
  planName: string;
  amountPaid: number;
  currency: string;
  paymentId: string;
}

export interface NotificationRecipient {
  userId: string;
  email: string;
  name: string;
}

export interface NewContentAlertRequest {
  recipients: NotificationRecipient[];
  title: string;
  contentType: string;
  releaseYear: number;
  description: string;
}

export interface NotificationResponse {
  success: boolean;
  notificationId: string;
  errorMessage: string;
}

export interface BulkNotificationResponse {
  success: boolean;
  sentCount: number;
  failedCount: number;
  notificationIds: string[];
  errorMessage: string;
}

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}
