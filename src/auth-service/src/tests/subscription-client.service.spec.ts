import { SubscriptionClientService } from '../auth/services/subscription-client.service';
import { of, throwError } from 'rxjs';

describe('SubscriptionClientService', () => {
  const buildConfig = (enabled: boolean | undefined) => ({
    get: jest.fn((key: string) => (key === 'subscriptionService.enabled' ? enabled : undefined)),
  });

  const buildClient = (impls: { ensure?: (req: unknown) => unknown; status?: (req: unknown) => unknown }) => ({
    getService: jest.fn().mockReturnValue({
      ensureAccountSubscription: impls.ensure ?? jest.fn(),
      getAccountSubscriptionStatus: impls.status ?? jest.fn(),
    }),
  });

  const buildService = (enabled: boolean | undefined, impls: { ensure?: (req: unknown) => unknown; status?: (req: unknown) => unknown }) => {
    const config = buildConfig(enabled);
    const client = buildClient(impls);
    const service = new SubscriptionClientService(client as never, config as never);
    service.onModuleInit();
    return { service, config, client };
  };

  describe('ensureAccountSubscription', () => {
    it('returns default status when disabled', async () => {
      const ensure = jest.fn(() => of({}));
      const { service } = await Promise.resolve(buildService(false, { ensure }));
      const result = await service.ensureAccountSubscription('u1');
      expect(ensure).not.toHaveBeenCalled();
      expect(result.active).toBe(true);
      expect(result.maxProfiles).toBe(5);
    });

    it('returns default status when not initialized', async () => {
      const ensure = jest.fn(() => of({}));
      const config = buildConfig(true);
      const client = buildClient({ ensure });
      const service = new SubscriptionClientService(client as never, config as never);
      const result = await service.ensureAccountSubscription('u1');
      expect(ensure).not.toHaveBeenCalled();
      expect(result.active).toBe(true);
    });

    it('forwards request when enabled', async () => {
      const ensure = jest.fn(() => of({ active: true, subscriptionId: 's', planId: 'p', maxProfiles: 7, errorMessage: '' }));
      const { service } = await Promise.resolve(buildService(true, { ensure }));
      const result = await service.ensureAccountSubscription('u1');
      expect(ensure).toHaveBeenCalledWith({ userId: 'u1' });
      expect(result.maxProfiles).toBe(7);
    });

    it('returns default status on gRPC error', async () => {
      const ensure = jest.fn(() => throwError(() => new Error('grpc fail')));
      const { service } = await Promise.resolve(buildService(true, { ensure }));
      const result = await service.ensureAccountSubscription('u1');
      expect(result.active).toBe(true);
      expect(result.maxProfiles).toBe(5);
      expect(result.errorMessage).toBe('');
    });

    it('handles undefined enabled flag as disabled', async () => {
      const ensure = jest.fn(() => of({}));
      const { service } = await Promise.resolve(buildService(undefined, { ensure }));
      const result = await service.ensureAccountSubscription('u1');
      expect(ensure).not.toHaveBeenCalled();
      expect(result.active).toBe(true);
    });
  });

  describe('getAccountSubscriptionStatus', () => {
    it('returns default status when disabled', async () => {
      const status = jest.fn(() => of({}));
      const { service } = await Promise.resolve(buildService(false, { status }));
      const result = await service.getAccountSubscriptionStatus('u1');
      expect(status).not.toHaveBeenCalled();
      expect(result.active).toBe(true);
      expect(result.maxProfiles).toBe(5);
    });

    it('returns default status when not initialized', async () => {
      const status = jest.fn(() => of({}));
      const config = buildConfig(true);
      const client = buildClient({ status });
      const service = new SubscriptionClientService(client as never, config as never);
      const result = await service.getAccountSubscriptionStatus('u1');
      expect(status).not.toHaveBeenCalled();
    });

    it('forwards request when enabled', async () => {
      const status = jest.fn(() => of({ active: true, subscriptionId: 's', planId: 'p', maxProfiles: 3, errorMessage: '' }));
      const { service } = await Promise.resolve(buildService(true, { status }));
      const result = await service.getAccountSubscriptionStatus('u1');
      expect(status).toHaveBeenCalledWith({ userId: 'u1' });
      expect(result.maxProfiles).toBe(3);
    });

    it('returns default status on gRPC error', async () => {
      const status = jest.fn(() => throwError(() => new Error('grpc fail')));
      const { service } = await Promise.resolve(buildService(true, { status }));
      const result = await service.getAccountSubscriptionStatus('u1');
      expect(result.active).toBe(true);
      expect(result.maxProfiles).toBe(5);
    });

    it('handles undefined enabled flag as disabled', async () => {
      const status = jest.fn(() => of({}));
      const { service } = await Promise.resolve(buildService(undefined, { status }));
      const result = await service.getAccountSubscriptionStatus('u1');
      expect(status).not.toHaveBeenCalled();
      expect(result.active).toBe(true);
    });
  });

  it('reads enabled flag from config', async () => {
    const ensure = jest.fn(() => of({}));
    const { config, service } = await Promise.resolve(buildService(true, { ensure }));
    await service.ensureAccountSubscription('u1');
    expect(config.get).toHaveBeenCalledWith('subscriptionService.enabled');
  });
});
