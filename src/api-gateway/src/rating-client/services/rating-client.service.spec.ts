import { of } from 'rxjs';
import { RatingClientService } from './rating-client.service';

describe('RatingClientService', () => {
  const buildService = () => {
    const ratingGrpc = {
      upsertRating: jest.fn(),
      getProfileRating: jest.fn(),
      listProfileRatings: jest.fn(),
      getContentSummary: jest.fn(),
      getContentSummaries: jest.fn(),
      deleteRating: jest.fn(),
    };
    const client = { getService: jest.fn().mockReturnValue(ratingGrpc) };
    const service = new RatingClientService(client as never);
    service.onModuleInit();
    return { service, ratingGrpc };
  };

  it('upsertRating con stars', async () => {
    const { service, ratingGrpc } = buildService();
    ratingGrpc.upsertRating.mockReturnValue(of({ success: true }));
    await expect(service.upsertRating('p', 'c', 4)).resolves.toEqual({
      success: true,
    });
    expect(ratingGrpc.upsertRating).toHaveBeenCalledWith({
      profileId: 'p',
      contentId: 'c',
      stars: 4,
    });
  });

  it('upsertRating con recommended', async () => {
    const { service, ratingGrpc } = buildService();
    ratingGrpc.upsertRating.mockReturnValue(of({ success: true }));
    await expect(
      service.upsertRating('p', 'c', undefined, true),
    ).resolves.toEqual({ success: true });
    expect(ratingGrpc.upsertRating).toHaveBeenCalledWith({
      profileId: 'p',
      contentId: 'c',
      recommended: true,
    });
  });

  it('upsertRating con stars y recommended', async () => {
    const { service, ratingGrpc } = buildService();
    ratingGrpc.upsertRating.mockReturnValue(of({ success: true }));
    await expect(service.upsertRating('p', 'c', 5, false)).resolves.toEqual({
      success: true,
    });
    expect(ratingGrpc.upsertRating).toHaveBeenCalledWith({
      profileId: 'p',
      contentId: 'c',
      stars: 5,
      recommended: false,
    });
  });

  it('upsertRating sin stars ni recommended no los incluye en payload', async () => {
    const { service, ratingGrpc } = buildService();
    ratingGrpc.upsertRating.mockReturnValue(of({ success: true }));
    await expect(service.upsertRating('p', 'c')).resolves.toEqual({
      success: true,
    });
    const call = ratingGrpc.upsertRating.mock.calls[0][0];
    expect(call).toEqual({ profileId: 'p', contentId: 'c' });
    expect(call).not.toHaveProperty('stars');
    expect(call).not.toHaveProperty('recommended');
  });

  it('getProfileRating', async () => {
    const { service, ratingGrpc } = buildService();
    ratingGrpc.getProfileRating.mockReturnValue(of({ success: true }));
    await expect(service.getProfileRating('p', 'c')).resolves.toEqual({
      success: true,
    });
  });

  it('listProfileRatings', async () => {
    const { service, ratingGrpc } = buildService();
    ratingGrpc.listProfileRatings.mockReturnValue(of({ success: true }));
    await expect(service.listProfileRatings('p')).resolves.toEqual({
      success: true,
    });
  });

  it('getContentSummary', async () => {
    const { service, ratingGrpc } = buildService();
    ratingGrpc.getContentSummary.mockReturnValue(of({ success: true }));
    await expect(service.getContentSummary('c')).resolves.toEqual({
      success: true,
    });
  });

  it('getContentSummaries', async () => {
    const { service, ratingGrpc } = buildService();
    ratingGrpc.getContentSummaries.mockReturnValue(of({ success: true }));
    await expect(service.getContentSummaries(['c1', 'c2'])).resolves.toEqual({
      success: true,
    });
    expect(ratingGrpc.getContentSummaries).toHaveBeenCalledWith({
      contentIds: ['c1', 'c2'],
    });
  });

  it('deleteRating', async () => {
    const { service, ratingGrpc } = buildService();
    ratingGrpc.deleteRating.mockReturnValue(of({ success: true }));
    await expect(service.deleteRating('p', 'c')).resolves.toEqual({
      success: true,
    });
  });
});
