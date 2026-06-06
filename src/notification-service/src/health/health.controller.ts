import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return { status: 'ok', service: 'notification-service', version: '1.0.0' };
  }

  @Get()
  info() {
    return {
      service: 'notification-service',
      description: 'Microservicio de notificaciones por correo usando gRPC y SMTP',
    };
  }
}
