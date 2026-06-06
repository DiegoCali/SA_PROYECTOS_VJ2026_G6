import { Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { MailService } from '../mail/mail.service';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const buildService = () => {
    let id = 0;
    const db = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('INSERT INTO notificaciones_correo')) {
          id += 1;
          return Promise.resolve({ rows: [{ id: `notification-id-${id}` }] });
        }

        return Promise.resolve({ rows: [] });
      }),
    } as unknown as jest.Mocked<DatabaseService>;
    const mailService = {
      send: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<MailService>;
    const service = new NotificationService(db, mailService);

    return { service, db, mailService };
  };

  it('envia confirmacion de registro y marca la notificacion como enviada', async () => {
    const { service, db, mailService } = buildService();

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
    expect(db.query).toHaveBeenLastCalledWith(
      expect.stringContaining('UPDATE notificaciones_correo'),
      ['notification-id-1', 'ENVIADO', null],
    );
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
        html: expect.stringContaining('Premium'),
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
    expect(mailService.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ana@example.com',
        subject: 'Nuevo estreno: La Ruta del Quetzal',
      }),
    );
  });

  it('registra fallo cuando el correo es invalido', async () => {
    const { service, db, mailService } = buildService();

    const result = await service.sendRegistrationConfirmation({
      userId: '61cba9d8-0f30-4c22-97d4-a1f8ef96c111',
      email: 'correo-invalido',
      name: 'Ana',
    });

    expect(result.success).toBe(false);
    expect(result.errorMessage).toBe('El correo destino es invalido');
    expect(mailService.send).not.toHaveBeenCalled();
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO notificaciones_correo'),
      expect.arrayContaining(['FALLIDO', 'El correo destino es invalido']),
    );
  });

  it('registra fallos de alerta cuando faltan datos del contenido', async () => {
    const { service, db, mailService } = buildService();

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
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO notificaciones_correo'),
      expect.arrayContaining(['NUEVA_PUBLICACION', 'FALLIDO', 'El titulo del contenido es requerido']),
    );
  });

  it('marca la notificacion como fallida cuando SMTP falla', async () => {
    const { service, db, mailService } = buildService();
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
    expect(db.query).toHaveBeenLastCalledWith(
      expect.stringContaining('UPDATE notificaciones_correo'),
      ['notification-id-1', 'FALLIDO', 'SMTP no disponible'],
    );
  });

  it('escapa contenido HTML peligroso en las plantillas', async () => {
    const { service, mailService } = buildService();

    await service.sendNewContentAlert({
      recipients: [{ userId: '61cba9d8-0f30-4c22-97d4-a1f8ef96c111', email: 'ana@example.com', name: '<Ana>' }],
      title: '<script>alert(1)</script>',
      contentType: 'Serie',
      releaseYear: 2026,
      description: '<img src=x onerror=alert(1)>',
    });

    const html = (mailService.send as jest.Mock).mock.calls[0][0].html as string;
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<script>');
  });
});
