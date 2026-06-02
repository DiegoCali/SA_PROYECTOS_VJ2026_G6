import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return { status: 'ok', service: 'fx-service', version: '1.0.0' };
  }

  @Get()
  info() {
    return {
      service: 'fx-service',
      description: 'Microservicio de conversion de divisas con cache Redis',
    };
  }
}
