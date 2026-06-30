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

describe('RatingClientController — branches', () => {
  it('extractBearerToken: 401 con scheme distinto', async () => {
    const { controller } = buildController();
    await expect(
      controller.upsertRating('Basic abc', { headers: {} } as never, 'c1', {
        stars: 4,
      }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('extractBearerToken: 401 con Bearer sin token', async () => {
    const { controller } = buildController();
    await expect(
      controller.upsertRating('Bearer', { headers: {} } as never, 'c1', {
        stars: 4,
      }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('parseCookies: ignora entries sin "="', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.upsertRating.mockResolvedValue({ success: true });
    const token = buildToken();
    await controller.upsertRating('', {
      headers: { cookie: `noequals; qtv_session=${token}` },
    } as never, 'c1', { stars: 5 });
    expect(ratingClientService.upsertRating).toHaveBeenCalled();
  });

  it('upsertRating: 400 con success=false sin errorMessage', async () => {
    const { controller, ratingClientService } = buildController();
    ratingClientService.upsertRating.mockResolvedValue({ success: false });
    await expect(
      controller.upsertRating(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        { stars: 4 },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('listProfileRatings: 401 si token mal formado', async () => {
    const { controller } = buildController();
    await expect(
      controller.listProfileRatings('Bearer not.a.jwt', {
        headers: {},
      } as never),
    ).rejects.toMatchObject({ status: 401 });
  });
});
