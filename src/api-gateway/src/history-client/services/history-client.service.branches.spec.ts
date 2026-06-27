import { HistoryClientService } from './history-client.service';

describe('HistoryClientService — branches', () => {
  it('constructor admite client undefined', () => {
    const service = new HistoryClientService(undefined as never);
    expect(service).toBeDefined();
  });
});
