import { SubscriptionController } from './subscription.controller';

describe('SubscriptionController', () => {
  const build = () => {
    const subscriptionService = {
      ensureAccountSubscription: jest.fn(),
      getAccountSubscriptionStatus: jest.fn(),
      getPlans: jest.fn(),
      processPayment: jest.fn(),
      cancelSubscription: jest.fn(),
      changePlan: jest.fn(),
      getSubscriptionDetail: jest.fn(),
      getSubscriptionAuditLog: jest.fn(),
    } as never;

    const controller = new SubscriptionController(subscriptionService);
    return { controller, subscriptionService };
  };

  it('delega ensureAccountSubscription en el servicio', async () => {
    const { controller, subscriptionService } = build();
    (subscriptionService.ensureAccountSubscription as jest.Mock).mockResolvedValue({ active: true });

    await expect(controller.ensureAccountSubscription({ userId: 'u1' })).resolves.toEqual({ active: true });
    expect(subscriptionService.ensureAccountSubscription).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('delega getAccountSubscriptionStatus en el servicio', async () => {
    const { controller, subscriptionService } = build();
    (subscriptionService.getAccountSubscriptionStatus as jest.Mock).mockResolvedValue({ active: true });

    await expect(controller.getAccountSubscriptionStatus({ userId: 'u1' })).resolves.toEqual({ active: true });
    expect(subscriptionService.getAccountSubscriptionStatus).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('delega getPlans en el servicio', async () => {
    const { controller, subscriptionService } = build();
    (subscriptionService.getPlans as jest.Mock).mockResolvedValue({ plans: [] });

    await expect(controller.getPlans({ currency: 'USD' })).resolves.toEqual({ plans: [] });
    expect(subscriptionService.getPlans).toHaveBeenCalledWith({ currency: 'USD' });
  });

  it('delega processPayment en el servicio con todos los campos', async () => {
    const { controller, subscriptionService } = build();
    (subscriptionService.processPayment as jest.Mock).mockResolvedValue({ success: true });
    const payload = {
      userId: 'u1',
      planId: 'p1',
      currency: 'USD',
      cardNumber: '4111',
      cardHolder: 'Ana',
      expiryMonth: '12',
      expiryYear: '2030',
    };

    await expect(controller.processPayment(payload)).resolves.toEqual({ success: true });
    expect(subscriptionService.processPayment).toHaveBeenCalledWith(payload);
  });

  it('delega cancelSubscription en el servicio', async () => {
    const { controller, subscriptionService } = build();
    (subscriptionService.cancelSubscription as jest.Mock).mockResolvedValue({ success: true });

    await expect(controller.cancelSubscription({ userId: 'u1' })).resolves.toEqual({ success: true });
    expect(subscriptionService.cancelSubscription).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('delega changePlan en el servicio', async () => {
    const { controller, subscriptionService } = build();
    (subscriptionService.changePlan as jest.Mock).mockResolvedValue({ success: true });

    await expect(controller.changePlan({ userId: 'u1', newPlanId: 'p2' })).resolves.toEqual({ success: true });
    expect(subscriptionService.changePlan).toHaveBeenCalledWith({ userId: 'u1', newPlanId: 'p2' });
  });

  it('delega getSubscriptionDetail en el servicio', async () => {
    const { controller, subscriptionService } = build();
    (subscriptionService.getSubscriptionDetail as jest.Mock).mockResolvedValue({ active: true });

    await expect(controller.getSubscriptionDetail({ userId: 'u1' })).resolves.toEqual({ active: true });
    expect(subscriptionService.getSubscriptionDetail).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('delega getSubscriptionAuditLog aplicando defaults a page y limit cuando están vacíos', async () => {
    const { controller, subscriptionService } = build();
    (subscriptionService.getSubscriptionAuditLog as jest.Mock).mockResolvedValue({ success: true, data: [] });

    await expect(
      controller.getSubscriptionAuditLog({
        accion: '',
        desde: '',
        hasta: '',
        page: 0 as unknown as number,
        limit: 0 as unknown as number,
      }),
    ).resolves.toEqual({ success: true, data: [] });

    expect(subscriptionService.getSubscriptionAuditLog).toHaveBeenCalledWith({
      accion: undefined,
      desde: undefined,
      hasta: undefined,
      page: 1,
      limit: 20,
    });
  });

  it('delega getSubscriptionAuditLog preservando filtros provistos', async () => {
    const { controller, subscriptionService } = build();
    (subscriptionService.getSubscriptionAuditLog as jest.Mock).mockResolvedValue({ success: true, data: [] });

    await controller.getSubscriptionAuditLog({
      accion: 'CREATE',
      desde: '2025-01-01',
      hasta: '2025-12-31',
      page: 2,
      limit: 50,
    });

    expect(subscriptionService.getSubscriptionAuditLog).toHaveBeenCalledWith({
      accion: 'CREATE',
      desde: '2025-01-01',
      hasta: '2025-12-31',
      page: 2,
      limit: 50,
    });
  });
});
