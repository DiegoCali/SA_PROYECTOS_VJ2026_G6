import { Logger } from '@nestjs/common';
import { MailService } from '../mail/mail.service';
import { NotificationRepository } from '../notification/repositories/notification.repository';
import { NotificationService } from '../notification/services/notification.service';
import { NotificationTemplateService } from '../notification/services/notification-template.service';
import { NotificationValidationService } from '../notification/services/notification-validation.service';
import { NotificationWorkflowService } from '../notification/services/notification-workflow.service';

describe('NotificationService', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const buildService = () => {
    let id = 0;
    const repository = {
      createAttempt: jest.fn().mockImplementation(() => {
        id += 1;
        return Promise.resolve(`notification-id-${id}`);
      }),
      markSent: jest.fn().mockResolvedValue(undefined),
      markFailed: jest.fn().mockResolvedValue(undefined),
      recordFailure: jest.fn().mockImplementation(() => {
        id += 1;
        return Promise.resolve(`notification-id-${id}`);
      }),
    } as unknown as jest.Mocked<NotificationRepository>;
    const mailService = {
      send: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<MailService>;
    const workflow = new NotificationWorkflowService(repository, mailService);
    const service = new NotificationService(
      workflow,
      new NotificationTemplateService(),
      new NotificationValidationService(),
    );

    return { service, repository, mailService };
  };

  it('envia confirmacion de registro y marca la notificacion como enviada', async () => {
    const { service, repository, mailService } = buildService();

    const result = await service.sendRegistrationConfirmation({
      userId: '61cba9d8-0f30-4c22-97d4-a1f8ef96c111',
      email: 'josueguevara792@gmail.com',
      name: 'Ana',
    });

    expect(result).toEqual({ success: true, notificationId: 'notification-id-1', errorMessage: '' });
    expect(mailService.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'josueguevara792@gmail.com',
        subject: 'Bienvenido a Quetxal TV',
      }),
    );
    expect(repository.markSent).toHaveBeenCalledWith('notification-id-1');
  });

  it('envia recibo de compra con monto y plan', async () => {
    const { service, mailService } = buildService();

    const result = await service.sendPurchaseReceipt({
      userId: '61cba9d8-0f30-4c22-97d4-a1f8ef96c111',
      email: 'josueguevara792@gmail.com',
      name: 'Ana',
      planName: 'Premium',
      amountPaid: 129,
      currency: 'GTQ',
      paymentId: 'pay-123',
    });

    expect(result.success).toBe(true);
    expect(mailService.send).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Recibo de compra Quetxal TV',
        text: expect.stringContaining('GTQ 129.00'),
      }),
    );
  });

  it('envia alerta de nuevo contenido a varios destinatarios', async () => {
    const { service, mailService } = buildService();

    const result = await service.sendNewContentAlert({
      recipients: [
        { userId: '61cba9d8-0f30-4c22-97d4-a1f8ef96c111', email: 'ana@example.com', name: 'Ana' },
        { userId: '91b75665-a87e-4c4a-9856-cc988b0fdc7a', email: 'luis@example.com', name: 'Luis' },
      ],
      title: 'La Ruta del Quetzal',
      contentType: 'Pelicula',
      releaseYear: 2026,
      description: 'Una aventura nueva en el catalogo.',
    });

    expect(result).toEqual({
      success: true,
      sentCount: 2,
      failedCount: 0,
      notificationIds: ['notification-id-1', 'notification-id-2'],
      errorMessage: '',
    });
    expect(mailService.send).toHaveBeenCalledTimes(2);
  });

  it('registra fallo cuando el correo es invalido', async () => {
    const { service, repository, mailService } = buildService();

    const result = await service.sendRegistrationConfirmation({
      userId: '61cba9d8-0f30-4c22-97d4-a1f8ef96c111',
      email: 'correo-invalido',
      name: 'Ana',
    });

    expect(result.success).toBe(false);
    expect(result.errorMessage).toBe('El correo destino es invalido');
    expect(mailService.send).not.toHaveBeenCalled();
    expect(repository.recordFailure).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'correo-invalido' }),
      'REGISTRO_CONFIRMACION',
      'Bienvenido a Quetxal TV',
      'El correo destino es invalido',
    );
  });

  it('registra fallos de alerta cuando faltan datos del contenido', async () => {
    const { service, repository, mailService } = buildService();

    const result = await service.sendNewContentAlert({
      recipients: [{ userId: '61cba9d8-0f30-4c22-97d4-a1f8ef96c111', email: 'ana@example.com', name: 'Ana' }],
      title: '',
      contentType: 'Pelicula',
      releaseYear: 2026,
      description: '',
    });

    expect(result).toEqual({
      success: false,
      sentCount: 0,
      failedCount: 1,
      notificationIds: ['notification-id-1'],
      errorMessage: 'El titulo del contenido es requerido',
    });
    expect(mailService.send).not.toHaveBeenCalled();
    expect(repository.recordFailure).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'ana@example.com' }),
      'NUEVA_PUBLICACION',
      'Nuevo estreno en Quetxal TV',
      'El titulo del contenido es requerido',
    );
  });

  it('marca la notificacion como fallida cuando SMTP falla', async () => {
    const { service, repository, mailService } = buildService();
    mailService.send.mockRejectedValueOnce(new Error('SMTP no disponible'));

    const result = await service.sendPurchaseReceipt({
      userId: '61cba9d8-0f30-4c22-97d4-a1f8ef96c111',
      email: 'josueguevara792@gmail.com',
      name: 'Ana',
      planName: 'Premium',
      amountPaid: 129,
      currency: 'GTQ',
      paymentId: 'pay-123',
    });

    expect(result).toEqual({
      success: false,
      notificationId: 'notification-id-1',
      errorMessage: 'SMTP no disponible',
    });
    expect(repository.markFailed).toHaveBeenCalledWith('notification-id-1', 'SMTP no disponible');
  });
});
