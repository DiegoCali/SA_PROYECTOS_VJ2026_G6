import { Test } from '@nestjs/testing';
import { MetricsController } from './metrics.controller';

describe('MetricsController', () => {
  it('GET /metrics returns text/plain from the prom-client registry', async () => {
    const module = await Test.createTestingModule({
      controllers: [MetricsController],
    }).compile();
    const controller = module.get(MetricsController);
    const res: any = { send: jest.fn() };
    await controller.metrics(res);
    expect(res.send).toHaveBeenCalledTimes(1);
    const payload = res.send.mock.calls[0][0];
    expect(typeof payload).toBe('string');
    // Default metrics should be present.
    expect(payload).toMatch(/process_cpu_user_seconds_total|nodejs_eventloop_lag_seconds/);
  });
});
