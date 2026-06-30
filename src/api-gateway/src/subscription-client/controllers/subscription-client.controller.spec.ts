import { HttpException } from '@nestjs/common';
import { SubscriptionClientController } from './subscription-client.controller';

const buildToken = (sub = 'u-1', activeProfileId = 'p-1') =>
  'header.' +
  Buffer.from(JSON.stringify({ sub, activeProfileId })).toString('base64url') +
  '.sig';

const buildController = () => {
  const subscriptionClientService = {
    getPlans: jest.fn(),
    processPayment: jest.fn(),
    getStatus: jest.fn(),
    getDetail: jest.fn(),
    cancel: jest.fn(),
    changePlan: jest.fn(),
  };
  return {
    controller: new SubscriptionClientController(
      subscriptionClientService as never,
    ),
    subscriptionClientService,
  };
};

describe('SubscriptionClientController', () => {
  it('getPlans: éxito', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.getPlans.mockResolvedValue({ plans: [] });
    await expect(controller.getPlans('USD')).resolves.toEqual({ plans: [] });
  });

  it('getPlans: error lanza SERVICE_UNAVAILABLE', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.getPlans.mockRejectedValue(new Error('boom'));
    await expect(controller.getPlans('USD')).rejects.toMatchObject({
      status: 503,
    });
  });

  it('pay: éxito', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.processPayment.mockResolvedValue({
      success: true,
      subscriptionId: 's1',
    });
    await expect(
      controller.pay(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        {
          plan_id: 'p',
          card_number: '4111',
          card_holder: 'J',
          expiry_month: '12',
          expiry_year: '2030',
        },
      ),
    ).resolves.toEqual({ success: true, subscriptionId: 's1' });
  });

  it('pay: success=false lanza 400', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.processPayment.mockResolvedValue({
      success: false,
      errorMessage: 'tarjeta rechazada',
    });
    await expect(
      controller.pay(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        {
          plan_id: 'p',
          card_number: '4111',
          card_holder: 'J',
          expiry_month: '12',
          expiry_year: '2030',
        },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('getStatus: delega', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.getStatus.mockResolvedValue({ active: true });
    await expect(
      controller.getStatus('Bearer ' + buildToken(), { headers: {} } as never),
    ).resolves.toEqual({ active: true });
  });

  it('getDetail: delega', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.getDetail.mockResolvedValue({ active: true });
    await expect(
      controller.getDetail('Bearer ' + buildToken(), { headers: {} } as never),
    ).resolves.toEqual({ active: true });
  });

  it('cancel: éxito y success=false lanza 400', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.cancel.mockResolvedValue({
      success: true,
      message: 'ok',
    });
    await expect(
      controller.cancel('Bearer ' + buildToken(), { headers: {} } as never),
    ).resolves.toEqual({ success: true, message: 'ok' });

    subscriptionClientService.cancel.mockResolvedValue({
      success: false,
      message: 'fail',
    });
    await expect(
      controller.cancel('Bearer ' + buildToken(), { headers: {} } as never),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('changePlan: éxito y success=false lanza 400', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.changePlan.mockResolvedValue({
      success: true,
      message: 'ok',
    });
    await expect(
      controller.changePlan(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        { new_plan_id: 'p2' },
      ),
    ).resolves.toEqual({ success: true, message: 'ok' });

    subscriptionClientService.changePlan.mockResolvedValue({
      success: false,
      message: 'fail',
    });
    await expect(
      controller.changePlan(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        { new_plan_id: 'p2' },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('extractToken: bearer', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.getStatus.mockResolvedValue({ active: true });
    await controller.getStatus('Bearer ' + buildToken(), { headers: {} } as never);
    expect(subscriptionClientService.getStatus).toHaveBeenCalled();
  });

  it('extractToken: cookie', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.getStatus.mockResolvedValue({ active: true });
    const token = buildToken();
    await controller.getStatus('', {
      headers: { cookie: `qtv_session=${token}` },
    } as never);
    expect(subscriptionClientService.getStatus).toHaveBeenCalled();
  });

  it('extractToken: sin token lanza 401', async () => {
    const { controller } = buildController();
    await expect(
      controller.getStatus('', { headers: {} } as never),
    ).rejects.toBeInstanceOf(HttpException);
  });
});
