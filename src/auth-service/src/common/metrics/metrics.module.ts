/**
 * Module that wires up the Prometheus `/metrics` controller.
 */
import { Module } from '@nestjs/common';
import { MetricsController } from './metrics.controller';

@Module({
  controllers: [MetricsController],
})
export class MetricsModule {}
