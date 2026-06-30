import { ConfigService } from '@nestjs/config';
import { NotificationClientService } from '../auth/services/notification-client.service';
import { of, throwError } from 'rxjs';

describe('NotificationClientService', () => {
  const buildConfig = (enabled: boolean | undefined) => ({
    get: jest.fn((key: string) => (key === 'notificationService.enabled' ? enabled : undefined)),
  });

  const buildClient = (sendImpl: (req: unknown) => unknown) => ({
    getService: jest.fn().mockReturnValue({ sendRegistrationConfirmation: sendImpl }),
  });

  const buildService = (enabled: boolean | undefined, sendImpl: (req: unknown) => unknown) => {
    const config = buildConfig(enabled);
    const client = buildClient(sendImpl);
    const service = new NotificationClientService(client as never, config as never);
    service.onModuleInit();
    return { service, config, client };
  };

  it('skips the gRPC call when notifications are disabled', async () => {
    const send = jest.fn(() => of({ success: true, notificationId: 'n1', errorMessage: '' }));
    const { service } = await Promise.resolve(buildService(false, send));
    await service.sendRegistrationConfirmation('u1', 'a@b.com', 'Name');
    expect(send).not.toHaveBeenCalled();
  });

  it('sends the registration confirmation when enabled', async () => {
    const send = jest.fn(() => of({ success: true, notificationId: 'n1', errorMessage: '' }));
    const { service } = await Promise.resolve(buildService(true, send));
    await service.sendRegistrationConfirmation('u1', 'a@b.com', 'Name');
    expect(send).toHaveBeenCalledWith({ userId: 'u1', email: 'a@b.com', name: 'Name' });
  });

  it('does not throw when the gRPC stream errors', async () => {
    const send = jest.fn(() => throwError(() => new Error('grpc down')));
    const { service } = await Promise.resolve(buildService(true, send));
    await expect(service.sendRegistrationConfirmation('u1', 'a@b.com', 'Name')).resolves.toBeUndefined();
  });

  it('returns early when service is not initialized', async () => {
    const send = jest.fn(() => of({ success: true, notificationId: 'n1', errorMessage: '' }));
    const config = buildConfig(true);
    const client = buildClient(send);
    const service = new NotificationClientService(client as never, config as never);
    await service.sendRegistrationConfirmation('u1', 'a@b.com', 'Name');
    expect(send).not.toHaveBeenCalled();
  });

  it('handles missing config flag as enabled=undefined (treated as disabled)', async () => {
    const send = jest.fn(() => of({ success: true, notificationId: 'n1', errorMessage: '' }));
    const { service } = await Promise.resolve(buildService(undefined, send));
    await service.sendRegistrationConfirmation('u1', 'a@b.com', 'Name');
    expect(send).not.toHaveBeenCalled();
  });

  it('reads enabled flag from config', async () => {
    const send = jest.fn(() => of({ success: true, notificationId: 'n1', errorMessage: '' }));
    const { config, service } = await Promise.resolve(buildService(true, send));
    await service.sendRegistrationConfirmation('u1', 'a@b.com', 'Name');
    expect(config.get).toHaveBeenCalledWith('notificationService.enabled');
  });
});
