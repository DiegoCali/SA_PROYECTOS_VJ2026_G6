import { HttpException } from '@nestjs/common';
import { RatingClientController } from './rating-client.controller';

const buildToken = (sub = 'u-1', activeProfileId = 'p-1') =>
  'header.' +
  Buffer.from(JSON.stringify({ sub, activeProfileId })).toString('base64url') +
  '.sig';

const buildController = () => {
  const ratingClientService = {
    upsertRating: jest.fn(),
    listProfileRatings: jest.fn(),
    getProfileRating: jest.fn(),
    getContentSummary: jest.fn(),
    getContentSummaries: jest.fn(),
    deleteRating: jest.fn(),
  };
  return {
    controller: new RatingClientController(ratingClientService as never),
    ratingClientService,
  };
};

describe('RatingClientController', () => {
  it('upsertRating con stars', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.upsertRating.mockResolvedValue({ success: true });
    await expect(
      controller.upsertRating(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        { stars: 4 },
      ),
    ).resolves.toEqual({ success: true });
    expect(ratingClientService.upsertRating).toHaveBeenCalledWith(
      'p-1',
      'c1',
      4,
      undefined,
    );
  });

  it('upsertRating con recommended', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.upsertRating.mockResolvedValue({ success: true });
    await expect(
      controller.upsertRating(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        { recommended: true },
      ),
    ).resolves.toEqual({ success: true });
    expect(ratingClientService.upsertRating).toHaveBeenCalledWith(
      'p-1',
      'c1',
      undefined,
      true,
    );
  });

  it('upsertRating usa body.value como fallback de stars', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.upsertRating.mockResolvedValue({ success: true });
    await expect(
      controller.upsertRating(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        { value: 3 },
      ),
    ).resolves.toEqual({ success: true });
    expect(ratingClientService.upsertRating).toHaveBeenCalledWith(
      'p-1',
      'c1',
      3,
      undefined,
    );
  });

  it('upsertRating: lanza 400 si no hay activeProfileId', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.upsertRating.mockResolvedValue({ success: true });
    await expect(
      controller.upsertRating(
        'Bearer ' + buildToken('u-1', ''),
        { headers: {} } as never,
        'c1',
        { stars: 4 },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('upsertRating: success=false lanza 400', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.upsertRating.mockResolvedValue({
      success: false,
      errorMessage: 'fail',
    });
    await expect(
      controller.upsertRating(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        { stars: 4 },
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('listProfileRatings: éxito y error', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.listProfileRatings.mockResolvedValue({ success: true });
    await expect(
      controller.listProfileRatings('Bearer ' + buildToken(), {
        headers: {},
      } as never),
    ).resolves.toEqual({ success: true });

    ratingClientService.listProfileRatings.mockResolvedValue({
      success: false,
      errorMessage: '',
    });
    await expect(
      controller.listProfileRatings('Bearer ' + buildToken(), {
        headers: {},
      } as never),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('getMyRating: éxito y error', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.getProfileRating.mockResolvedValue({ success: true });
    await expect(
      controller.getMyRating(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
      ),
    ).resolves.toEqual({ success: true });

    ratingClientService.getProfileRating.mockResolvedValue({
      success: false,
      errorMessage: '',
    });
    await expect(
      controller.getMyRating(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('getSummary: éxito', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.getContentSummary.mockResolvedValue({ success: true });
    await expect(controller.getSummary('c1')).resolves.toEqual({
      success: true,
    });
  });

  it('getAverage: devuelve average y percentage', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.getContentSummary.mockResolvedValue({
      success: true,
      summary: {
        contentId: 'c1',
        averageStars: 4.5,
        ratingsCount: 10,
        recommendationsCount: 8,
        thumbsUpCount: 8,
        thumbsDownCount: 2,
        recommendationPercentage: 80,
      },
    });
    await expect(controller.getAverage('c1')).resolves.toEqual({
      contentId: 'c1',
      average: 4.5,
      recommendationPercentage: 80,
    });
  });

  it('getAverage: usa fallbacks si summary undefined', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.getContentSummary.mockResolvedValue({ success: true });
    await expect(controller.getAverage('c1')).resolves.toEqual({
      contentId: 'c1',
      average: 0,
      recommendationPercentage: 0,
    });
  });

  it('getCount: devuelve count y recommendationsCount', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.getContentSummary.mockResolvedValue({
      success: true,
      summary: {
        contentId: 'c1',
        averageStars: 4,
        ratingsCount: 12,
        recommendationsCount: 7,
        thumbsUpCount: 7,
        thumbsDownCount: 5,
        recommendationPercentage: 60,
      },
    });
    await expect(controller.getCount('c1')).resolves.toEqual({
      contentId: 'c1',
      count: 12,
      recommendationsCount: 7,
    });
  });

  it('deleteRating: éxito y error', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.deleteRating.mockResolvedValue({ success: true });
    await expect(
      controller.deleteRating(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
      ),
    ).resolves.toEqual({ success: true });

    ratingClientService.deleteRating.mockResolvedValue({
      success: false,
      errorMessage: '',
    });
    await expect(
      controller.deleteRating(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });
});
