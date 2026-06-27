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

describe('RecommendationClientController', () => {
  it('getRecommendations: éxito', async () => {
    const { controller, recommendationClientService } = buildController();
    recommendationClientService.getRecommendations.mockResolvedValue({
      success: true,
    });
    await expect(
      controller.getRecommendations('Bearer ' + buildToken(), {
        headers: {},
      } as never),
    ).resolves.toEqual({ success: true });
  });

  it('getRecommendations: clamp limit entre 1 y 50', async () => {
    const { controller, recommendationClientService } = buildController();
    recommendationClientService.getRecommendations.mockResolvedValue({
      success: true,
    });

    await controller.getRecommendations('Bearer ' + buildToken(), {
      headers: {},
    } as never, '100');
    expect(recommendationClientService.getRecommendations).toHaveBeenCalledWith(
      'p-1',
      50,
    );

    await controller.getRecommendations('Bearer ' + buildToken(), {
      headers: {},
    } as never, '0');
    expect(recommendationClientService.getRecommendations).toHaveBeenCalledWith(
      'p-1',
      1,
    );

    await controller.getRecommendations('Bearer ' + buildToken(), {
      headers: {},
    } as never, '20');
    expect(recommendationClientService.getRecommendations).toHaveBeenCalledWith(
      'p-1',
      20,
    );
  });

  it('getRecommendations: success=false lanza 400', async () => {
    const { controller, recommendationClientService } = buildController();
    recommendationClientService.getRecommendations.mockResolvedValue({
      success: false,
      errorMessage: 'fail',
    });
    await expect(
      controller.getRecommendations('Bearer ' + buildToken(), {
        headers: {},
      } as never),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('getRecommendations: 400 si no hay activeProfileId', async () => {
    const { controller } = buildController();
    await expect(
      controller.getRecommendations('Bearer ' + buildToken('u', ''), {
        headers: {},
      } as never),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('getRecommendations: 401 si token inválido', async () => {
    const { controller } = buildController();
    await expect(
      controller.getRecommendations('Bearer bad.token', {
        headers: {},
      } as never),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('getRecommendations: usa cookie si no hay bearer', async () => {
    const { controller, recommendationClientService } = buildController();
    recommendationClientService.getRecommendations.mockResolvedValue({
      success: true,
    });
    const token = buildToken();
    await controller.getRecommendations('', {
      headers: { cookie: `qtv_session=${token}` },
    } as never);
    expect(recommendationClientService.getRecommendations).toHaveBeenCalled();
  });
});
