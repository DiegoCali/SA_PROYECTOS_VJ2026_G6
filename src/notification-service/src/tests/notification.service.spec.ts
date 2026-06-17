import { Logger } from '@nestjs/common';
import { MailService } from '../mail/mail.service';
import { NotificationRepository } from '../notification/repositories/notification.repository';
import { NotificationService } from '../notification/services/notification.service';
import { NotificationTemplateService } from '../notification/services/notification-template.service';
import { NotificationValidationService } from '../notification/services/notification-validation.service';
import { NotificationWorkflowService } from '../notification/services/notification-workflow.service';

// notification.service.spec.ts - Versión corregida

describe('NotificationService', () => {
  let mockAuthClient: jest.Mocked<AuthClientService>;
  let mockWorkflow: jest.Mocked<NotificationWorkflowService>;
  let mockRepository: jest.Mocked<NotificationRepository>;
  let mockMailService: jest.Mocked<MailService>;
  let service: NotificationService;

  beforeEach(() => {
    // 1. Crear mocks
    mockAuthClient = {
      getUser: jest.fn(),
    } as any;

    mockRepository = {
      createAttempt: jest.fn().mockResolvedValue('notification-id-1'),
      markSent: jest.fn().mockResolvedValue(undefined),
      markFailed: jest.fn().mockResolvedValue(undefined),
      recordFailure: jest.fn().mockResolvedValue('notification-id-fail'),
    } as any;

    mockMailService = {
      send: jest.fn().mockResolvedValue(undefined),
    } as any;

    // 2. Workflow usa los mocks de repository y mailService
    mockWorkflow = new NotificationWorkflowService(
      mockRepository,
      mockMailService,
    ) as jest.Mocked<NotificationWorkflowService>;

    // Espiar métodos del workflow
    jest.spyOn(mockWorkflow, 'sendSingle').mockImplementation(async () => ({
      success: true,
      notificationId: 'mock-id',
      errorMessage: '',
    }));
    
    jest.spyOn(mockWorkflow, 'sendBulk').mockImplementation(async () => ({
      success: true,
      sentCount: 2,
      failedCount: 0,
      notificationIds: ['id1', 'id2'],
      errorMessage: '',
    }));

    // 3. Crear el servicio con TODOS los mocks
    service = new NotificationService(
      mockWorkflow,
      new NotificationTemplateService(), // Este puede ser real (no hace llamadas externas)
      new NotificationValidationService(), // Este también puede ser real
      mockAuthClient, // ✅ ¡AHORA SÍ incluimos el mock!
    );
  });

  it('envia confirmacion de registro', async () => {
    const result = await service.sendRegistrationConfirmation({
      userId: 'user-123',
      email: 'test@example.com',
      name: 'Test User',
    });

    expect(result.success).toBe(true);
    expect(mockWorkflow.sendSingle).toHaveBeenCalled();
  });

  it('consulta auth-service cuando falta email en recibo', async () => {
    // Configurar el mock para que retorne un usuario
    mockAuthClient.getUser.mockResolvedValue({
      name: 'Usuario encontrado',
      email: 'found@example.com',
    });

    const result = await service.sendPurchaseReceipt({
      userId: 'user-123',
      email: '', // ❌ Email vacío
      name: '',  // ❌ Nombre vacío
      planName: 'Premium',
      amountPaid: 100,
      currency: 'USD',
      paymentId: 'pay-123',
    });

    // Verificar que llamó a auth-service
    expect(mockAuthClient.getUser).toHaveBeenCalledWith('user-123');
    expect(result.success).toBe(true);
  });

  it('NO consulta auth-service cuando ya tiene email', async () => {
    const result = await service.sendPurchaseReceipt({
      userId: 'user-123',
      email: 'existing@example.com', // ✅ Ya tiene email
      name: 'Existing User',          // ✅ Ya tiene nombre
      planName: 'Premium',
      amountPaid: 100,
      currency: 'USD',
      paymentId: 'pay-123',
    });

    // NO debería llamar a auth-service
    expect(mockAuthClient.getUser).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
  });
});

const mockAuthClient = {
    getUser: jest.fn().mockResolvedValue(null),
} as any;

const service = new NotificationService(
    workflow,
    new NotificationTemplateService(),
    new NotificationValidationService(),
    mockAuthClient, // ✅ Agregar esto
);