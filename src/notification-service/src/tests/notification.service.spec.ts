import { NotificationService } from '../notification/services/notification.service';
import { NotificationTemplateService } from '../notification/services/notification-template.service';
import { NotificationValidationService } from '../notification/services/notification-validation.service';
import { NotificationWorkflowService } from '../notification/services/notification-workflow.service';
import { AuthClientService } from '../notification/services/auth-client.service';
import {
  BulkNotificationResponse,
  NotificationResponse,
  PurchaseReceiptRequest,
  RegistrationConfirmationRequest,
  NewContentAlertRequest,
  NotificationRecipient,
} from '../notification/entities/types';
import { MailService } from '../mail/mail.service';
import { NotificationRepository } from '../notification/repositories/notification.repository';

describe('NotificationService', () => {
  let service: NotificationService;
  let workflow: jest.Mocked<NotificationWorkflowService>;
  let authClient: jest.Mocked<AuthClientService>;

  const validRegistration: RegistrationConfirmationRequest = {
    userId: 'user-1',
    email: 'user@example.com',
    name: 'User',
  };

  const validPurchase: PurchaseReceiptRequest = {
    userId: 'user-2',
    email: 'purchaser@example.com',
    name: 'Purchaser',
    planName: 'Premium',
    amountPaid: 100,
    currency: 'USD',
    paymentId: 'pay-1',
  };

  const validAlert: NewContentAlertRequest = {
    recipients: [
      { userId: 'user-3', email: 'r@example.com', name: 'Recipient' },
    ],
    title: 'New Show',
    contentType: 'Serie',
    releaseYear: 2026,
    description: 'desc',
  };

  beforeEach(() => {
    const repository = {
      createAttempt: jest.fn().mockResolvedValue('notif-id'),
      markSent: jest.fn().mockResolvedValue(undefined),
      markFailed: jest.fn().mockResolvedValue(undefined),
      recordFailure: jest.fn().mockResolvedValue('fail-id'),
    } as unknown as jest.Mocked<NotificationRepository>;

    const mailService = {
      send: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<MailService>;

    workflow = new NotificationWorkflowService(
      repository,
      mailService,
    ) as jest.Mocked<NotificationWorkflowService>;

    jest.spyOn(workflow, 'sendSingle').mockImplementation(async () => ({
      success: true,
      notificationId: 'notif-id',
      errorMessage: '',
    }));
    jest.spyOn(workflow, 'sendBulk').mockResolvedValue({
      success: true,
      sentCount: 1,
      failedCount: 0,
      notificationIds: ['notif-id'],
      errorMessage: '',
    });
    jest.spyOn(workflow, 'recordBulkFailures').mockResolvedValue({
      success: false,
      sentCount: 0,
      failedCount: 1,
      notificationIds: ['fail-id'],
      errorMessage: 'validation error',
    });
    jest.spyOn(workflow, 'emptyBulkFailure').mockReturnValue({
      success: false,
      sentCount: 0,
      failedCount: 0,
      notificationIds: [],
      errorMessage: 'validation error',
    });

    authClient = {
      getUser: jest.fn(),
      onModuleInit: jest.fn(),
    } as unknown as jest.Mocked<AuthClientService>;

    service = new NotificationService(
      workflow,
      new NotificationTemplateService(),
      new NotificationValidationService(),
      authClient,
    );
  });

  describe('sendRegistrationConfirmation', () => {
    it('delega al workflow con el tipo de notificacion de registro', async () => {
      const result: NotificationResponse = await service.sendRegistrationConfirmation(
        validRegistration,
      );

      expect(result.success).toBe(true);
      expect(workflow.sendSingle).toHaveBeenCalled();
      const call = (workflow.sendSingle as jest.Mock).mock.calls[0][0];
      expect(call.type).toBe('REGISTRO_CONFIRMACION');
      expect(call.failureSubject).toBe('Bienvenido a Quetxal TV');
    });

    it('rechaza registros con email invalido registrando el fallo en el workflow', async () => {
      (workflow.sendSingle as jest.Mock).mockImplementationOnce(async () => ({
        success: false,
        notificationId: 'fail-id',
        errorMessage: 'El correo destino es invalido',
      }));

      const result = await service.sendRegistrationConfirmation({
        userId: 'u',
        email: 'correo-malo',
        name: 'A',
      });

      expect(result.success).toBe(false);
      expect(result.errorMessage).toBe('El correo destino es invalido');
    });
  });

  describe('sendPurchaseReceipt', () => {
    it('delega al workflow sin consultar auth-service cuando hay email y nombre', async () => {
      const result = await service.sendPurchaseReceipt(validPurchase);

      expect(result.success).toBe(true);
      expect(authClient.getUser).not.toHaveBeenCalled();
    });

    it('consulta auth-service cuando falta email y completa los datos', async () => {
      authClient.getUser.mockResolvedValue({
        name: 'Found Name',
        email: 'found@example.com',
      });

      await service.sendPurchaseReceipt({
        ...validPurchase,
        email: '',
        name: '',
      });

      expect(authClient.getUser).toHaveBeenCalledWith('user-2');
    });

    it('continua sin email cuando auth-service no devuelve datos', async () => {
      authClient.getUser.mockResolvedValue(null);

      await service.sendPurchaseReceipt({
        ...validPurchase,
        email: '',
        name: '',
      });

      expect(authClient.getUser).toHaveBeenCalledWith('user-2');
      const call = (workflow.sendSingle as jest.Mock).mock.calls[0][0];
      expect(call.request.email).toBe('');
      expect(call.request.name).toBe('');
    });

    it('consulta auth-service cuando solo falta el email', async () => {
      authClient.getUser.mockResolvedValue({
        name: 'From Auth',
        email: 'auth@example.com',
      });

      await service.sendPurchaseReceipt({
        ...validPurchase,
        email: '',
      });

      expect(authClient.getUser).toHaveBeenCalled();
    });
  });

  describe('sendNewContentAlert', () => {
    it('envia alerta a multiples destinatarios', async () => {
      const recipients: NotificationRecipient[] = [
        { userId: 'a', email: 'a@example.com', name: 'A' },
        { userId: 'b', email: 'b@example.com', name: 'B' },
      ];
      const alert: NewContentAlertRequest = {
        ...validAlert,
        recipients,
      };

      (workflow.sendBulk as jest.Mock).mockResolvedValueOnce({
        success: true,
        sentCount: 2,
        failedCount: 0,
        notificationIds: ['id-1', 'id-2'],
        errorMessage: '',
      });

      const result: BulkNotificationResponse = await service.sendNewContentAlert(alert);

      expect(result.success).toBe(true);
      expect(result.sentCount).toBe(2);
    });

    it('registra fallos en bloque cuando la alerta es invalida pero tiene destinatarios', async () => {
      const alert: NewContentAlertRequest = {
        ...validAlert,
        title: '',
        recipients: [
          { userId: 'a', email: 'a@example.com', name: 'A' },
        ],
      };

      const result = await service.sendNewContentAlert(alert);

      expect(workflow.recordBulkFailures).toHaveBeenCalled();
      expect(result.success).toBe(false);
    });

    it('retorna fallo vacio cuando no hay destinatarios y la alerta es invalida', async () => {
      const alert: NewContentAlertRequest = {
        recipients: [],
        title: '',
        contentType: '',
        releaseYear: 0,
        description: '',
      };

      const result = await service.sendNewContentAlert(alert);

      expect(workflow.emptyBulkFailure).toHaveBeenCalled();
      expect(workflow.recordBulkFailures).not.toHaveBeenCalled();
      expect(result.failedCount).toBe(0);
    });
  });
});
