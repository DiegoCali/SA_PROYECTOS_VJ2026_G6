import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return { status: 'ok', service: 'watch-party-service', version: '1.0.0' };
  }

  @Get()
  info() {
    return {
      service: 'watch-party-service',
      description:
        'Microservicio de salas de Watch Party (reproduccion sincronizada)',
    };
  }
}
