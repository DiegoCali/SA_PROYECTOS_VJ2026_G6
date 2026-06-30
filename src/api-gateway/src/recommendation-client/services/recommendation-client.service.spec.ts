import { of } from 'rxjs';
import { RecommendationClientService } from './recommendation-client.service';

describe('RecommendationClientService', () => {
  const buildService = () => {
    const recommendationGrpc = {
      getRecommendations: jest.fn(),
    };
    const client = {
      getService: jest.fn().mockReturnValue(recommendationGrpc),
    };
    const service = new RecommendationClientService(client as never);
    service.onModuleInit();
    return { service, recommendationGrpc };
  };

  it('getRecommendations: usa limit por default 10', async () => {
    const { service, recommendationGrpc } = buildService();
    const resp = {
      success: true,
      recommendations: [],
      errorMessage: '',
    };
    recommendationGrpc.getRecommendations.mockReturnValue(of(resp));
    await expect(service.getRecommendations('p1')).resolves.toEqual(resp);
    expect(recommendationGrpc.getRecommendations).toHaveBeenCalledWith({
      profileId: 'p1',
      limit: 10,
    });
  });

  it('getRecommendations: pasa limit custom', async () => {
    const { service, recommendationGrpc } = buildService();
    recommendationGrpc.getRecommendations.mockReturnValue(of({ success: true }));
    await service.getRecommendations('p1', 25);
    expect(recommendationGrpc.getRecommendations).toHaveBeenCalledWith({
      profileId: 'p1',
      limit: 25,
    });
  });
});
