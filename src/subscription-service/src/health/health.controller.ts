import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return { status: 'ok', service: 'subscription-service', version: '1.0.0' };
  }

  @Get()
  info() {
    return {
      service: 'subscription-service',
      description: 'Microservicio de gestión de suscripciones y planes',
    };
  }
}
