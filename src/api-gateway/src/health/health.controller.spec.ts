import { HealthController } from './health.controller';

describe('HealthController', () => {
  const controller = new HealthController();

  it('health() devuelve estado ok', () => {
    expect(controller.health()).toEqual({
      status: 'ok',
      service: 'api-gateway',
      version: '1.0.0',
    });
  });

  it('info() devuelve descripción y endpoints del gateway', () => {
    const info = controller.info();
    expect(info).toMatchObject({
      service: 'api-gateway',
      description: expect.any(String),
      endpoints: expect.objectContaining({
        exchangeRate: expect.any(String),
        multipleRates: expect.any(String),
        convert: expect.any(String),
      }),
    });
  });
});
