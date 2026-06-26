import { of, throwError } from 'rxjs';
import { NotificationClientService } from './notification-client.service';

describe('NotificationClientService', () => {
  const buildService = () => {
    const notificationGrpc = {
      sendNewContentAlert: jest.fn(),
    };
    const client = { getService: jest.fn().mockReturnValue(notificationGrpc) };
    const service = new NotificationClientService(client as never);
    service.onModuleInit();
    return { service, notificationGrpc };
  };

  it('sendNewContentAlert: éxito', async () => {
    const { service, notificationGrpc } = buildService();
    const resp = {
      success: true,
      sentCount: 2,
      failedCount: 0,
      notificationIds: ['1', '2'],
      errorMessage: '',
    };
    notificationGrpc.sendNewContentAlert.mockReturnValue(of(resp));
    await expect(
      service.sendNewContentAlert(
        [
          { userId: 'u1', email: 'a@x', name: 'A' },
          { userId: 'u2', email: 'b@x', name: 'B' },
        ],
        'Titulo',
        'MOVIE',
        2025,
        'Desc',
      ),
    ).resolves.toEqual(resp);
    expect(notificationGrpc.sendNewContentAlert).toHaveBeenCalledWith({
      recipients: [
        { userId: 'u1', email: 'a@x', name: 'A' },
        { userId: 'u2', email: 'b@x', name: 'B' },
      ],
      title: 'Titulo',
      contentType: 'MOVIE',
      releaseYear: 2025,
      description: 'Desc',
    });
  });

  it('sendNewContentAlert: error retorna respuesta de error', async () => {
    const { service, notificationGrpc } = buildService();
    notificationGrpc.sendNewContentAlert.mockReturnValue(
      throwError(() => new Error('boom')),
    );
    const out = await service.sendNewContentAlert(
      [],
      'T',
      'MOVIE',
      2025,
      'D',
    );
    expect(out).toEqual({
      success: false,
      sentCount: 0,
      failedCount: 0,
      notificationIds: [],
      errorMessage: 'boom',
    });
  });
});
