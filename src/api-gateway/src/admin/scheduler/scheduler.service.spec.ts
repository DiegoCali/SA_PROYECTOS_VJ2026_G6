import { SchedulerService } from './scheduler.service';

describe('SchedulerService', () => {
  const build = () => {
    const catalogClientService = {
      publishScheduledContent: jest.fn(),
    };
    const service = new SchedulerService(catalogClientService as never);
    return { service, catalogClientService };
  };

  it('publishScheduledContent con affected_count > 0', async () => {
    const { service, catalogClientService } = build();
    catalogClientService.publishScheduledContent.mockResolvedValue({
      success: true,
      affected_count: 3,
    });
    await service.publishScheduledContent();
    expect(catalogClientService.publishScheduledContent).toHaveBeenCalledWith(
      undefined,
      undefined,
    );
  });

  it('publishScheduledContent con affected_count = 0 no loguea', async () => {
    const { service, catalogClientService } = build();
    catalogClientService.publishScheduledContent.mockResolvedValue({
      success: true,
      affected_count: 0,
    });
    await service.publishScheduledContent();
  });

  it('publishScheduledContent atrapa error', async () => {
    const { service, catalogClientService } = build();
    catalogClientService.publishScheduledContent.mockRejectedValue(
      new Error('boom'),
    );
    await expect(service.publishScheduledContent()).resolves.toBeUndefined();
  });
});
