import { SchedulerService } from './scheduler.service';

describe('SchedulerService', () => {
  const build = () => {
    const catalogClientService = {
      publishScheduledContent: jest.fn(),
      listAllContent: jest.fn(),
    };
    const authClientService = {
      listUsers: jest.fn(),
    };
    const notificationClientService = {
      sendNewContentAlert: jest.fn(),
    };
    const service = new SchedulerService(
      catalogClientService as never,
      authClientService as never,
      notificationClientService as never,
    );
    return {
      service,
      catalogClientService,
      authClientService,
      notificationClientService,
    };
  };

  it('publishScheduledContent con affected_count > 0 notifica vencidos', async () => {
    const {
      service,
      catalogClientService,
      authClientService,
      notificationClientService,
    } = build();
    catalogClientService.listAllContent.mockResolvedValue({
      success: true,
      data: [
        {
          id: 'c1',
          titulo: 'T',
          tipo_contenido: 'MOVIE',
          anio_estreno: 2025,
          sinopsis: 'S',
          fecha_estreno_disponible: '2020-01-01T00:00:00.000Z',
        },
        {
          id: 'c2',
          titulo: 'Futuro',
          fecha_estreno_disponible: '2999-01-01T00:00:00.000Z',
        },
      ],
    });
    catalogClientService.publishScheduledContent.mockResolvedValue({
      success: true,
      affected_count: 3,
    });
    authClientService.listUsers.mockResolvedValue({
      users: [{ userId: 'u1', email: 'a@x', name: 'A' }],
    });
    notificationClientService.sendNewContentAlert.mockResolvedValue({ success: true });
    await service.publishScheduledContent();
    expect(catalogClientService.listAllContent).toHaveBeenCalledWith(
      1,
      100,
      'programado',
    );
    expect(catalogClientService.publishScheduledContent).toHaveBeenCalledWith(
      undefined,
      undefined,
    );
    expect(notificationClientService.sendNewContentAlert).toHaveBeenCalledWith(
      [{ userId: 'u1', email: 'a@x', name: 'A' }],
      'T',
      'MOVIE',
      2025,
      'S',
    );
  });

  it('publishScheduledContent con affected_count = 0 no notifica', async () => {
    const { service, catalogClientService, notificationClientService } = build();
    catalogClientService.listAllContent.mockResolvedValue({
      success: true,
      data: [
        {
          id: 'c1',
          fecha_estreno_disponible: '2020-01-01T00:00:00.000Z',
        },
      ],
    });
    catalogClientService.publishScheduledContent.mockResolvedValue({
      success: true,
      affected_count: 0,
    });
    await service.publishScheduledContent();
    expect(notificationClientService.sendNewContentAlert).not.toHaveBeenCalled();
  });

  it('publishScheduledContent atrapa error', async () => {
    const { service, catalogClientService } = build();
    catalogClientService.listAllContent.mockResolvedValue({
      success: true,
      data: [],
    });
    catalogClientService.publishScheduledContent.mockRejectedValue(
      new Error('boom'),
    );
    await expect(service.publishScheduledContent()).resolves.toBeUndefined();
  });
});
