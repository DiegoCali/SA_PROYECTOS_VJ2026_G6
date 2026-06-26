import { HealthController } from './health.controller';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(() => {
    controller = new HealthController();
  });

  it('exposes a health endpoint with ok status', () => {
    expect(controller.health()).toEqual({
      status: 'ok',
      service: 'watch-party-service',
      version: '1.0.0',
    });
  });

  it('exposes an info endpoint describing the service', () => {
    const info = controller.info();
    expect(info.service).toBe('watch-party-service');
    expect(typeof info.description).toBe('string');
    expect(info.description.length).toBeGreaterThan(0);
  });
});
