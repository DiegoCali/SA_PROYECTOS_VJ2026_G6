import { NotificationController } from '../notification/controllers/notification.controller';
import { NotificationService } from '../notification/services/notification.service';

describe('NotificationController', () => {
  let controller: NotificationController;
  let service: jest.Mocked<NotificationService>;

  beforeEach(() => {
    service = {
      sendRegistrationConfirmation: jest.fn(),
      sendPurchaseReceipt: jest.fn(),
      sendNewContentAlert: jest.fn(),
    } as unknown as jest.Mocked<NotificationService>;

    controller = new NotificationController(service);
  });

  it('delega sendRegistrationConfirmation al NotificationService', async () => {
    const request = {
      userId: 'u-1',
      email: 'u@example.com',
      name: 'User',
    };
    const expected = { success: true, notificationId: 'n-1', errorMessage: '' };
    service.sendRegistrationConfirmation.mockResolvedValue(expected);

    const result = await controller.sendRegistrationConfirmation(request);

    expect(service.sendRegistrationConfirmation).toHaveBeenCalledWith(request);
    expect(result).toBe(expected);
  });

  it('delega sendPurchaseReceipt al NotificationService', async () => {
    const request = {
      userId: 'u-2',
      email: 'u@example.com',
      name: 'User',
      planName: 'Premium',
      amountPaid: 100,
      currency: 'USD',
      paymentId: 'pay-1',
    };
    const expected = { success: true, notificationId: 'n-2', errorMessage: '' };
    service.sendPurchaseReceipt.mockResolvedValue(expected);

    const result = await controller.sendPurchaseReceipt(request);

    expect(service.sendPurchaseReceipt).toHaveBeenCalledWith(request);
    expect(result).toBe(expected);
  });

  it('delega sendNewContentAlert al NotificationService', async () => {
    const request = {
      recipients: [{ userId: 'u-3', email: 'u@example.com', name: 'User' }],
      title: 'New show',
      contentType: 'Serie',
      releaseYear: 2026,
      description: 'desc',
    };
    const expected = {
      success: true,
      sentCount: 1,
      failedCount: 0,
      notificationIds: ['n-3'],
      errorMessage: '',
    };
    service.sendNewContentAlert.mockResolvedValue(expected);

    const result = await controller.sendNewContentAlert(request);

    expect(service.sendNewContentAlert).toHaveBeenCalledWith(request);
    expect(result).toBe(expected);
  });
});
