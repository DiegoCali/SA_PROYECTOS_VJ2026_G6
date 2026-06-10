import { DatabaseService } from '../database/database.service';
import { NotificationRepository } from '../notification/repositories/notification.repository';

describe('NotificationRepository', () => {
  const buildRepository = () => {
    const db = {
      query: jest.fn().mockResolvedValue({
        rows: [{ id: 'notification-id-1' }],
      }),
    } as unknown as jest.Mocked<DatabaseService>;

    return {
      db,
      repository: new NotificationRepository(db),
    };
  };

  it('registra intentos usando la funcion de base de datos', async () => {
    const { db, repository } = buildRepository();

    const notificationId = await repository.createAttempt({
      userId: '61cba9d8-0f30-4c22-97d4-a1f8ef96c111',
      type: 'REGISTRO_CONFIRMACION',
      email: 'ana@example.com',
      subject: 'Bienvenido a Quetxal TV',
      status: 'PENDIENTE',
    });

    expect(notificationId).toBe('notification-id-1');
    expect(db.query).toHaveBeenCalledWith(
      'SELECT fn_registrar_notificacion_correo($1, $2, $3, $4, $5, $6) AS id',
      [
        '61cba9d8-0f30-4c22-97d4-a1f8ef96c111',
        'REGISTRO_CONFIRMACION',
        'ana@example.com',
        'Bienvenido a Quetxal TV',
        'PENDIENTE',
        null,
      ],
    );
  });

  it('marca notificaciones enviadas usando la funcion de actualizacion', async () => {
    const { db, repository } = buildRepository();

    await repository.markSent('notification-id-1');

    expect(db.query).toHaveBeenCalledWith(
      'SELECT fn_actualizar_estado_notificacion_correo($1, $2, $3)',
      ['notification-id-1', 'ENVIADO', null],
    );
  });

  it('marca notificaciones fallidas usando la funcion de actualizacion', async () => {
    const { db, repository } = buildRepository();

    await repository.markFailed('notification-id-1', 'SMTP no disponible');

    expect(db.query).toHaveBeenCalledWith(
      'SELECT fn_actualizar_estado_notificacion_correo($1, $2, $3)',
      ['notification-id-1', 'FALLIDO', 'SMTP no disponible'],
    );
  });
});
