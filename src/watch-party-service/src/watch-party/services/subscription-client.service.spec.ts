import { SubscriptionClientService } from './subscription-client.service';
import { ClientGrpc } from '@nestjs/microservices';
import { Observable, of, throwError } from 'rxjs';

describe('SubscriptionClientService', () => {
  type Detail = { active: boolean; planNombre: string; estado: string; errorMessage: string };
  type Grpc = { getSubscriptionDetail: (req: { userId: string }) => Observable<Detail> };

  function buildService(detailOrError?: Detail | Error): {
    service: SubscriptionClientService;
    getSubscriptionDetail: jest.Mock;
  } {
    const getSubscriptionDetail = jest.fn();
    if (detailOrError instanceof Error) {
      getSubscriptionDetail.mockReturnValue(throwError(() => detailOrError));
    } else if (detailOrError) {
      getSubscriptionDetail.mockReturnValue(of(detailOrError));
    } else {
      getSubscriptionDetail.mockReturnValue(of({ active: true, planNombre: 'Premium', estado: 'A', errorMessage: '' }));
    }
    const subscriptionService = { getSubscriptionDetail } as unknown as Grpc;
    const client = {
      getService: jest.fn().mockReturnValue(subscriptionService),
    } as unknown as ClientGrpc;
    const service = new SubscriptionClientService(client);
    service.onModuleInit();
    return { service, getSubscriptionDetail };
  }

  it('returns false when the gRPC client is not yet initialized', async () => {
    const client = { getService: jest.fn() } as unknown as ClientGrpc;
    const service = new SubscriptionClientService(client);
    const result = await service.isPremium('u1');
    expect(result).toBe(false);
  });

  it('returns true for an active Premium subscription', async () => {
    const { service } = buildService({
      active: true,
      planNombre: 'Premium',
      estado: 'A',
      errorMessage: '',
    });
    await expect(service.isPremium('u1')).resolves.toBe(true);
  });

  it('matches plan name case-insensitively', async () => {
    const { service } = buildService({
      active: true,
      planNombre: 'PREMIUM',
      estado: 'A',
      errorMessage: '',
    });
    await expect(service.isPremium('u1')).resolves.toBe(true);
  });

  it('returns false for an active but non-Premium plan', async () => {
    const { service } = buildService({
      active: true,
      planNombre: 'Basico',
      estado: 'A',
      errorMessage: '',
    });
    await expect(service.isPremium('u1')).resolves.toBe(false);
  });

  it('returns false when active is false even if plan is Premium', async () => {
    const { service } = buildService({
      active: false,
      planNombre: 'Premium',
      estado: 'I',
      errorMessage: '',
    });
    await expect(service.isPremium('u1')).resolves.toBe(false);
  });

  it('returns false when the gRPC stream errors', async () => {
    const { service } = buildService(new Error('boom'));
    await expect(service.isPremium('u1')).resolves.toBe(false);
  });

  it('initializes the subscriptionGrpc service on init', () => {
    const getService = jest.fn().mockReturnValue({
      getSubscriptionDetail: jest.fn().mockReturnValue(of({ active: true, planNombre: 'Premium', estado: 'A', errorMessage: '' })),
    });
    const client = { getService } as unknown as ClientGrpc;
    const service = new SubscriptionClientService(client);
    service.onModuleInit();
    expect(getService).toHaveBeenCalledWith('SubscriptionService');
  });
});
