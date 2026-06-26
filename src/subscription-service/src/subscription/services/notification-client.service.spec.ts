import { NotificationClientService } from './notification-client.service';
import { of, throwError } from 'rxjs';

describe('NotificationClientService', () => {
  it('onModuleInit obtiene el servicio gRPC NotificationService', () => {
    const sendPurchaseReceipt = jest.fn(() => of({}));
    const client = {
      getService: jest.fn().mockReturnValue({ sendPurchaseReceipt }),
    } as never;

    const service = new NotificationClientService(client);
    service.onModuleInit();

    expect((client as unknown as { getService: jest.Mock }).getService).toHaveBeenCalledWith(
      'NotificationService',
    );
  });

  it('sendPurchaseReceipt no hace nada si el cliente no fue inicializado', async () => {
    const sendPurchaseReceipt = jest.fn(() => of({}));
    const client = {
      getService: jest.fn().mockReturnValue({ sendPurchaseReceipt }),
    } as never;

    const service = new NotificationClientService(client);

    await expect(service.sendPurchaseReceipt('u1', 'Premium', 100, 'USD', 'p1')).resolves.toBeUndefined();
    expect(sendPurchaseReceipt).not.toHaveBeenCalled();
  });

  it('sendPurchaseReceipt invoca gRPC con los parámetros correctos', async () => {
    const sendPurchaseReceipt = jest.fn(() =>
      of({ success: true, notificationId: 'n1', errorMessage: '' }),
    );
    const client = {
      getService: jest.fn().mockReturnValue({ sendPurchaseReceipt }),
    } as never;

    const service = new NotificationClientService(client);
    service.onModuleInit();

    await service.sendPurchaseReceipt('u1', 'Premium', 9.99, 'USD', 'p1');

    expect(sendPurchaseReceipt).toHaveBeenCalledWith({
      userId: 'u1',
      planName: 'Premium',
      amountPaid: 9.99,
      currency: 'USD',
      paymentId: 'p1',
    });
  });

  it('sendPurchaseReceipt swallow errors del gRPC', async () => {
    const sendPurchaseReceipt = jest.fn(() => throwError(() => new Error('boom')));
    const client = {
      getService: jest.fn().mockReturnValue({ sendPurchaseReceipt }),
    } as never;

    const service = new NotificationClientService(client);
    service.onModuleInit();

    await expect(
      service.sendPurchaseReceipt('u1', 'Premium', 9.99, 'USD', 'p1'),
    ).resolves.toBeUndefined();
  });
});
