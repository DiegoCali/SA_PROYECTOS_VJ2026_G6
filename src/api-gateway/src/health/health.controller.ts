import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return { status: 'ok', service: 'api-gateway', version: '1.0.0' };
  }

  @Get()
  info() {
    return {
      service: 'api-gateway',
      description: 'API Gateway REST para microservicios',
      endpoints: {
        exchangeRate: 'GET /api/fx-service/exchange-rate/:from/:to',
        multipleRates:
          'GET /api/fx-service/multiple-rates/:base?targets=EUR,MXN,GTQ',
        convert: 'GET /api/fx-service/convert?from=USD&to=GTQ&amount=1500',
      },
    };
  }
}
