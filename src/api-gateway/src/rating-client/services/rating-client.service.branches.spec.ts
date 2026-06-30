import { RatingClientService } from './rating-client.service';

describe('RatingClientService — branches', () => {
  it('constructor admite client undefined', () => {
    const service = new RatingClientService(undefined as never);
    expect(service).toBeDefined();
  });
});
