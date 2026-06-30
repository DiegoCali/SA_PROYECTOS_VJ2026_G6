import { MailService } from '../mail/mail.service';
import { NotificationRepository } from '../notification/repositories/notification.repository';
import { NotificationWorkflowService } from '../notification/services/notification-workflow.service';
import {
  EmailContent,
  NotificationRecipient,
} from '../notification/entities/types';

describe('NotificationWorkflowService', () => {
  let service: NotificationWorkflowService;
  let repository: jest.Mocked<NotificationRepository>;
  let mailService: jest.Mocked<MailService>;

  const buildRecipient = (overrides: Partial<NotificationRecipient> = {}): NotificationRecipient => ({
    userId: 'user-1',
    email: 'user@example.com',
    name: 'User',
    ...overrides,
  });

  const buildContent = (): EmailContent => ({
    subject: 'subj',
    text: 'text',
    html: '<p>html</p>',
  });

  beforeEach(() => {
    repository = {
      createAttempt: jest.fn().mockResolvedValue('notif-id'),
      markSent: jest.fn().mockResolvedValue(undefined),
      markFailed: jest.fn().mockResolvedValue(undefined),
      recordFailure: jest.fn().mockResolvedValue('fail-id'),
    } as unknown as jest.Mocked<NotificationRepository>;

    mailService = {
      send: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<MailService>;

    service = new NotificationWorkflowService(repository, mailService);
  });

  describe('sendSingle', () => {
    it('devuelve error de validacion y registra FALLIDO en la base de datos', async () => {
      const recipient = buildRecipient({ email: '' });

      const result = await service.sendSingle({
        request: recipient,
        type: 'TEST',
        failureSubject: 'fail-subj',
        normalize: (input) => input,
        validate: () => 'invalid email',
        buildContent: buildContent,
      });

      expect(result).toEqual({
        success: false,
        notificationId: 'fail-id',
        errorMessage: 'invalid email',
      });
      expect(repository.recordFailure).toHaveBeenCalledWith(
        recipient,
        'TEST',
        'fail-subj',
        'invalid email',
      );
    });

    it('crea intento, envia correo y marca como enviado', async () => {
      const recipient = buildRecipient();

      const result = await service.sendSingle({
        request: recipient,
        type: 'TEST',
        failureSubject: 'fail-subj',
        normalize: (input) => input,
        validate: () => '',
        buildContent: buildContent,
      });

      expect(result).toEqual({
        success: true,
        notificationId: 'notif-id',
        errorMessage: '',
      });
      expect(repository.createAttempt).toHaveBeenCalledWith({
        userId: 'user-1',
        email: 'user@example.com',
        type: 'TEST',
        subject: 'subj',
        status: 'PENDIENTE',
      });
      expect(mailService.send).toHaveBeenCalledWith({
        to: 'user@example.com',
        subject: 'subj',
        text: 'text',
        html: '<p>html</p>',
      });
      expect(repository.markSent).toHaveBeenCalledWith('notif-id');
    });

    it('marca como FALLIDO si el envio de correo lanza error', async () => {
      mailService.send.mockRejectedValueOnce(new Error('smtp-down'));

      const result = await service.sendSingle({
        request: buildRecipient(),
        type: 'TEST',
        failureSubject: 'fail-subj',
        normalize: (input) => input,
        validate: () => '',
        buildContent: buildContent,
      });

      expect(result).toEqual({
        success: false,
        notificationId: 'notif-id',
        errorMessage: 'smtp-down',
      });
      expect(repository.markFailed).toHaveBeenCalledWith('notif-id', 'smtp-down');
    });

    it('maneja errores que no son instancias de Error', async () => {
      mailService.send.mockRejectedValueOnce('not-an-error');

      const result = await service.sendSingle({
        request: buildRecipient(),
        type: 'TEST',
        failureSubject: 'fail-subj',
        normalize: (input) => input,
        validate: () => '',
        buildContent: buildContent,
      });

      expect(result.errorMessage).toBe('Error desconocido al enviar correo');
    });

    it('devuelve error si falla la creacion del intento', async () => {
      repository.createAttempt.mockRejectedValueOnce(new Error('db-down'));

      const result = await service.sendSingle({
        request: buildRecipient(),
        type: 'TEST',
        failureSubject: 'fail-subj',
        normalize: (input) => input,
        validate: () => '',
        buildContent: buildContent,
      });

      expect(result).toEqual({
        success: false,
        notificationId: '',
        errorMessage: 'db-down',
      });
      expect(mailService.send).not.toHaveBeenCalled();
    });

    it('captura errores en recordFailure y los reporta', async () => {
      repository.recordFailure.mockRejectedValueOnce(new Error('cannot-record'));

      const result = await service.sendSingle({
        request: buildRecipient(),
        type: 'TEST',
        failureSubject: 'fail-subj',
        normalize: (input) => input,
        validate: () => 'bad data',
        buildContent: buildContent,
      });

      expect(result).toEqual({
        success: false,
        notificationId: '',
        errorMessage: 'cannot-record',
      });
    });

    it('continua aunque markSent falle (no propaga el error)', async () => {
      repository.markSent.mockRejectedValueOnce(new Error('cannot-mark'));

      const result = await service.sendSingle({
        request: buildRecipient(),
        type: 'TEST',
        failureSubject: 'fail-subj',
        normalize: (input) => input,
        validate: () => '',
        buildContent: buildContent,
      });

      expect(result.success).toBe(true);
      expect(result.notificationId).toBe('notif-id');
    });

    it('continua aunque markFailed falle (no propaga el error)', async () => {
      mailService.send.mockRejectedValueOnce(new Error('smtp-down'));
      repository.markFailed.mockRejectedValueOnce(new Error('cannot-mark-failed'));

      const result = await service.sendSingle({
        request: buildRecipient(),
        type: 'TEST',
        failureSubject: 'fail-subj',
        normalize: (input) => input,
        validate: () => '',
        buildContent: buildContent,
      });

      expect(result.success).toBe(false);
      expect(result.errorMessage).toBe('smtp-down');
    });
  });

  describe('sendBulk', () => {
    it('envia correos a multiples destinatarios y consolida el resultado', async () => {
      const r1 = buildRecipient({ userId: 'a', email: 'a@example.com' });
      const r2 = buildRecipient({ userId: 'b', email: 'b@example.com' });

      const result = await service.sendBulk({
        recipients: [r1, r2],
        type: 'BULK',
        failureSubject: 'subj',
        validate: () => '',
        buildContent: buildContent,
      });

      expect(result.success).toBe(true);
      expect(result.sentCount).toBe(2);
      expect(result.failedCount).toBe(0);
      expect(result.notificationIds).toEqual(['notif-id', 'notif-id']);
      expect(result.errorMessage).toBe('');
    });

    it('mezcla destinatarios exitosos y fallidos', async () => {
      const r1 = buildRecipient({ userId: 'a', email: 'a@example.com' });
      const r2 = buildRecipient({ userId: 'b', email: 'b@example.com' });

      const validate = jest
        .fn()
        .mockReturnValueOnce('')
        .mockReturnValueOnce('bad recipient');

      const result = await service.sendBulk({
        recipients: [r1, r2],
        type: 'BULK',
        failureSubject: 'subj',
        validate,
        buildContent: buildContent,
      });

      expect(result.success).toBe(false);
      expect(result.sentCount).toBe(1);
      expect(result.failedCount).toBe(1);
      expect(result.notificationIds).toEqual(['notif-id', 'fail-id']);
      expect(result.errorMessage).toContain('b@example.com: bad recipient');
    });

    it('usa el fallback "sin correo" cuando el destinatario fallido no tiene email', async () => {
      const r1 = buildRecipient({ userId: 'a', email: 'a@example.com' });
      const r2 = buildRecipient({ userId: 'b', email: '' });

      const validate = jest
        .fn()
        .mockReturnValueOnce('')
        .mockReturnValueOnce('bad recipient');

      const result = await service.sendBulk({
        recipients: [r1, r2],
        type: 'BULK',
        failureSubject: 'subj',
        validate,
        buildContent: buildContent,
      });

      expect(result.errorMessage).toContain('sin correo: bad recipient');
    });
  });

  describe('recordBulkFailures', () => {
    it('registra fallos para todos los destinatarios', async () => {
      const recipients = [
        buildRecipient({ userId: 'a', email: 'a@example.com' }),
        buildRecipient({ userId: 'b', email: 'b@example.com' }),
      ];

      const result = await service.recordBulkFailures(
        recipients,
        'BULK',
        'subj',
        'overall failure',
      );

      expect(result).toEqual({
        success: false,
        sentCount: 0,
        failedCount: 2,
        notificationIds: ['fail-id', 'fail-id'],
        errorMessage: 'overall failure',
      });
      expect(repository.recordFailure).toHaveBeenCalledTimes(2);
    });

    it('omite notificationIds vacios cuando recordFailure retorna sin id', async () => {
      const recipients = [
        buildRecipient({ userId: 'a', email: 'a@example.com' }),
        buildRecipient({ userId: 'b', email: 'b@example.com' }),
      ];

      repository.recordFailure
        .mockResolvedValueOnce('fail-id-1')
        .mockResolvedValueOnce('');

      const result = await service.recordBulkFailures(
        recipients,
        'BULK',
        'subj',
        'overall failure',
      );

      expect(result.notificationIds).toEqual(['fail-id-1']);
      expect(result.failedCount).toBe(2);
    });
  });

  describe('emptyBulkFailure', () => {
    it('retorna respuesta de fallo sin destinatarios', () => {
      expect(service.emptyBulkFailure('validation error')).toEqual({
        success: false,
        sentCount: 0,
        failedCount: 0,
        notificationIds: [],
        errorMessage: 'validation error',
      });
    });
  });
});
