import { HealthController } from './health.controller';

describe('HealthController', () => {
  const controller = new HealthController();

  it('GET /health devuelve estado ok', () => {
    expect(controller.health()).toEqual({
      status: 'ok',
      service: 'subscription-service',
      version: '1.0.0',
    });
  });

  it('GET / devuelve información del servicio', () => {
    expect(controller.info()).toEqual({
      service: 'subscription-service',
      description: 'Microservicio de gestión de suscripciones y planes',
    });
  });
});
