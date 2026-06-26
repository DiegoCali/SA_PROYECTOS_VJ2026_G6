import { HealthController } from '../health/health.controller';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(() => {
    controller = new HealthController();
  });

  it('responde con status ok en /health', () => {
    expect(controller.health()).toEqual({
      status: 'ok',
      service: 'notification-service',
      version: '1.0.0',
    });
  });

  it('retorna informacion del servicio en la ruta raiz', () => {
    expect(controller.info()).toEqual({
      service: 'notification-service',
      description: 'Microservicio de notificaciones por correo SMTP',
    });
  });
});
