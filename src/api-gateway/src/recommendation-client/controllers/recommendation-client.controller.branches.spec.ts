import { HttpException } from '@nestjs/common';
import { RecommendationClientController } from './recommendation-client.controller';

const buildToken = (sub = 'u-1', activeProfileId = 'p-1') =>
  'header.' +
  Buffer.from(JSON.stringify({ sub, activeProfileId })).toString('base64url') +
  '.sig';

const buildController = () => {
  const recommendationClientService = {
    getRecommendations: jest.fn(),
  };
  return {
    controller: new RecommendationClientController(
      recommendationClientService as never,
    ),
    recommendationClientService,
  };
};

describe('RecommendationClientController — branches', () => {
  it('extractBearerToken: 401 con scheme distinto', async () => {
    const { controller } = buildController();
    await expect(
      controller.getRecommendations('Basic abc', { headers: {} } as never),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('extractBearerToken: 401 con Bearer sin token', async () => {
    const { controller } = buildController();
    await expect(
      controller.getRecommendations('Bearer', { headers: {} } as never),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('parseCookies: ignora entries sin "="', async () => {
    const { controller, recommendationClientService } = buildController();
    recommendationClientService.getRecommendations.mockResolvedValue({
      success: true,
    });
    const token = buildToken();
    await controller.getRecommendations('', {
      headers: { cookie: `noequals; qtv_session=${token}` },
    } as never);
    expect(recommendationClientService.getRecommendations).toHaveBeenCalled();
  });

  it('limit vacío cae al default 10', async () => {
    const { controller, recommendationClientService } = buildController();
    recommendationClientService.getRecommendations.mockResolvedValue({
      success: true,
    });
    await controller.getRecommendations('Bearer ' + buildToken(), {
      headers: {},
    } as never, '');
    expect(recommendationClientService.getRecommendations).toHaveBeenCalledWith(
      'p-1',
      10,
    );
  });

  it('success=false sin errorMessage', async () => {
    const { controller, recommendationClientService } = buildController();
    recommendationClientService.getRecommendations.mockResolvedValue({
      success: false,
    });
    await expect(
      controller.getRecommendations('Bearer ' + buildToken(), {
        headers: {},
      } as never),
    ).rejects.toMatchObject({ status: 400 });
  });
});
