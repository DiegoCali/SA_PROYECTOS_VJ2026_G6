import { of } from 'rxjs';
import { SubscriptionClientService } from './subscription-client.service';

describe('SubscriptionClientService', () => {
  const buildService = () => {
    const subscriptionGrpc = {
      getPlans: jest.fn(),
      processPayment: jest.fn(),
      getAccountSubscriptionStatus: jest.fn(),
      getSubscriptionDetail: jest.fn(),
      cancelSubscription: jest.fn(),
      changePlan: jest.fn(),
      getSubscriptionAuditLog: jest.fn(),
    };
    const client = { getService: jest.fn().mockReturnValue(subscriptionGrpc) };
    const service = new SubscriptionClientService(client as never);
    service.onModuleInit();
    return { service, subscriptionGrpc };
  };

  it('getPlans usa USD por default si currency vacío', async () => {
    const { service, subscriptionGrpc } = buildService();
    const resp = { plans: [], currency: 'USD', isFallbackCurrency: false };
    subscriptionGrpc.getPlans.mockReturnValue(of(resp));
    await expect(service.getPlans('')).resolves.toEqual(resp);
    expect(subscriptionGrpc.getPlans).toHaveBeenCalledWith({ currency: 'USD' });
  });

  it('getPlans usa currency indicada', async () => {
    const { service, subscriptionGrpc } = buildService();
    subscriptionGrpc.getPlans.mockReturnValue(of({ plans: [] }));
    await service.getPlans('GTQ');
    expect(subscriptionGrpc.getPlans).toHaveBeenCalledWith({ currency: 'GTQ' });
  });

  it('processPayment delega params', async () => {
    const { service, subscriptionGrpc } = buildService();
    const resp = {
      success: true,
      subscriptionId: 's1',
      paymentId: 'p1',
      amountPaid: 100,
      currency: 'USD',
      errorMessage: '',
    };
    subscriptionGrpc.processPayment.mockReturnValue(of(resp));
    await expect(
      service.processPayment('u1', 'plan-1', 'USD', '4111', 'John', '12', '2030'),
    ).resolves.toEqual(resp);
    expect(subscriptionGrpc.processPayment).toHaveBeenCalledWith({
      userId: 'u1',
      planId: 'plan-1',
      currency: 'USD',
      cardNumber: '4111',
      cardHolder: 'John',
      expiryMonth: '12',
      expiryYear: '2030',
    });
  });

  it('getStatus delega', async () => {
    const { service, subscriptionGrpc } = buildService();
    const resp = { active: true, subscriptionId: 's1', planId: 'p1', maxProfiles: 4, errorMessage: '' };
    subscriptionGrpc.getAccountSubscriptionStatus.mockReturnValue(of(resp));
    await expect(service.getStatus('u1')).resolves.toEqual(resp);
  });

  it('getDetail delega', async () => {
    const { service, subscriptionGrpc } = buildService();
    const resp = {
      active: true,
      subscriptionId: 's1',
      planId: 'p1',
      planNombre: 'Pro',
      maxPerfiles: 4,
      calidadVideo: '4K',
      estado: 'ACTIVA',
      iniciadoEn: 0,
      proximoCobroEn: 0,
      errorMessage: '',
    };
    subscriptionGrpc.getSubscriptionDetail.mockReturnValue(of(resp));
    await expect(service.getDetail('u1')).resolves.toEqual(resp);
  });

  it('cancel delega', async () => {
    const { service, subscriptionGrpc } = buildService();
    subscriptionGrpc.cancelSubscription.mockReturnValue(
      of({ success: true, message: 'ok' }),
    );
    await expect(service.cancel('u1')).resolves.toEqual({
      success: true,
      message: 'ok',
    });
  });

  it('changePlan delega', async () => {
    const { service, subscriptionGrpc } = buildService();
    subscriptionGrpc.changePlan.mockReturnValue(
      of({ success: true, message: 'ok' }),
    );
    await expect(service.changePlan('u1', 'plan-2')).resolves.toEqual({
      success: true,
      message: 'ok',
    });
    expect(subscriptionGrpc.changePlan).toHaveBeenCalledWith({
      userId: 'u1',
      newPlanId: 'plan-2',
    });
  });

  it('getAuditLog propaga filtros', async () => {
    const { service, subscriptionGrpc } = buildService();
    const resp = { success: true, data: [], total: 0, errorMessage: '' };
    subscriptionGrpc.getSubscriptionAuditLog.mockReturnValue(of(resp));
    await expect(
      service.getAuditLog({ accion: 'PAYMENT', page: 1, limit: 20 }),
    ).resolves.toEqual(resp);
  });
});
