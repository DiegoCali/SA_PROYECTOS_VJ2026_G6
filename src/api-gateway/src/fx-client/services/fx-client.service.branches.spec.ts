import { FxClientService } from './fx-client.service';

describe('FxClientService — branches', () => {
  it('constructor admite client undefined', () => {
    const service = new FxClientService(undefined as never);
    expect(service).toBeDefined();
  });
});
