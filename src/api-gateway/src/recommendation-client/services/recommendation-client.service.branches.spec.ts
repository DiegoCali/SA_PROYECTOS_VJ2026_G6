import { RecommendationClientService } from './recommendation-client.service';

describe('RecommendationClientService — branches', () => {
  it('constructor admite client undefined', () => {
    const service = new RecommendationClientService(undefined as never);
    expect(service).toBeDefined();
  });
});
