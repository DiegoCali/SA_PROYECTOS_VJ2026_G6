import { HealthController } from './health.controller';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(() => {
    controller = new HealthController();
  });

  it('returns ok status from /health', () => {
    expect(controller.health()).toEqual({
      status: 'ok',
      service: 'fx-service',
      version: '1.0.0',
    });
  });

  it('returns service info from /', () => {
    expect(controller.info()).toEqual({
      service: 'fx-service',
      description: 'Microservicio de conversion de divisas con cache Redis',
    });
  });
});
