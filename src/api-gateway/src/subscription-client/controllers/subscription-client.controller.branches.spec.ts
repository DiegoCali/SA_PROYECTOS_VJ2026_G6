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

describe('SubscriptionClientController — branches', () => {
  it('extractBearerToken: 401 si scheme !== Bearer', async () => {
    const { controller } = buildController();
    await expect(
      controller.getStatus('Basic abc', { headers: {} } as never),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('extractBearerToken: 401 si Bearer sin token', async () => {
    const { controller } = buildController();
    await expect(
      controller.getStatus('Bearer', { headers: {} } as never),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('parseCookies: ignora entries sin "="', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.getStatus.mockResolvedValue({ active: true });
    const token = buildToken();
    await controller.getStatus('', {
      headers: { cookie: `noequals; qtv_session=${token}` },
    } as never);
    expect(subscriptionClientService.getStatus).toHaveBeenCalled();
  });

  it('pay: default "USD" si no hay currency', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.processPayment.mockResolvedValue({
      success: true,
    });
    await controller.pay(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      {
        plan_id: 'p',
        card_number: '4111',
        card_holder: 'J',
        expiry_month: '12',
        expiry_year: '2030',
      },
    );
    expect(subscriptionClientService.processPayment).toHaveBeenCalledWith(
      'u-1',
      'p',
      'USD',
      '4111',
      'J',
      '12',
      '2030',
    );
  });

  it('cancel: 400 con message vacío', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.cancel.mockResolvedValue({
      success: false,
      message: '',
    });
    await expect(
      controller.cancel('Bearer ' + buildToken(), { headers: {} } as never),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('changePlan: 400 con message vacío', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.changePlan.mockResolvedValue({
      success: false,
      message: '',
    });
    await expect(
      controller.changePlan(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        { new_plan_id: 'p2' },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('pay: 401 con Bearer inválido', async () => {
    const { controller } = buildController();
    await expect(
      controller.pay('Bearer not.a.jwt', { headers: {} } as never, {
        plan_id: 'p',
        card_number: '1',
        card_holder: 'h',
        expiry_month: '1',
        expiry_year: '1',
      }),
    ).rejects.toMatchObject({ status: 401 });
  });
});
