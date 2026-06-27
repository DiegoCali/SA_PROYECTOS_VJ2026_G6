/**
 * Prometheus metrics module for NestJS services.
 *
 * Exposes a `/metrics` endpoint that scrapes the shared `Registry` and
 * returns default process / nodejs metrics. Service-specific metrics
 * (request counters, gRPC call histograms, etc.) should be added via
 * the same registry and queried through this controller.
 */
import { Controller, Get, Header, Res } from '@nestjs/common';
import { register, collectDefaultMetrics } from 'prom-client';

let installed = false;
function ensureDefaults(): void {
  if (!installed) {
    collectDefaultMetrics({ register });
    installed = true;
  }
}

@Controller()
export class MetricsController {
  @Get('metrics')
  @Header('Content-Type', register.contentType)
  async metrics(@Res() res: any): Promise<void> {
    ensureDefaults();
    res.send(await register.metrics());
  }
}
