import { HttpException } from '@nestjs/common';
import { HistoryClientController } from './history-client.controller';

const buildToken = (sub = 'u-1', activeProfileId = 'p-1') =>
  'header.' +
  Buffer.from(JSON.stringify({ sub, activeProfileId })).toString('base64url') +
  '.sig';

const buildController = () => {
  const historyClientService = {
    getPlaybackProgress: jest.fn(),
    listRecentHistory: jest.fn(),
    saveProgress: jest.fn(),
  };
  const authClientService = {
    getActiveProfileId: jest.fn().mockResolvedValue('p-1'),
  };
  return {
    controller: new HistoryClientController(
      historyClientService as never,
      authClientService as never,
    ),
    historyClientService,
    authClientService,
  };
};

describe('HistoryClientController', () => {
  it('getPlaybackProgress: éxito con UUID existente', async () => {
    const { controller, historyClientService } = buildController();
    const resp = {
      contenidoId: 'c',
      progresoSegundos: 30,
      completado: false,
      ultimaReproduccionEn: '2025',
    };
    historyClientService.getPlaybackProgress.mockResolvedValue(resp);
    await expect(
      controller.getPlaybackProgress(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        '00000000-0000-0000-0000-000000000001',
      ),
    ).resolves.toEqual(resp);
  });

  it('getPlaybackProgress: convierte season:episode a UUID determinístico', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.getPlaybackProgress.mockResolvedValue({});
    await controller.getPlaybackProgress(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      'c1',
      '1:5',
    );
    expect(historyClientService.getPlaybackProgress).toHaveBeenCalledWith(
      'p-1',
      'c1',
      '00000000-0000-0000-0000-000100000005',
    );
  });

  it('getPlaybackProgress: error en service lanza 502', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.getPlaybackProgress.mockRejectedValue(new Error('x'));
    await expect(
      controller.getPlaybackProgress(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        undefined,
      ),
    ).rejects.toMatchObject({ status: 502 });
  });

  it('listRecentHistory: éxito con limit por query', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.listRecentHistory.mockResolvedValue({ historial: [] });
    await expect(
      controller.listRecentHistory(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        5,
      ),
    ).resolves.toEqual({ historial: [] });
    expect(historyClientService.listRecentHistory).toHaveBeenCalledWith(
      'p-1',
      5,
    );
  });

  it('listRecentHistory: usa default 20 si no hay limit', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.listRecentHistory.mockResolvedValue({ historial: [] });
    await controller.listRecentHistory('Bearer ' + buildToken(), {
      headers: {},
    } as never);
    expect(historyClientService.listRecentHistory).toHaveBeenCalledWith(
      'p-1',
      20,
    );
  });

  it('listRecentHistory: error lanza 502', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.listRecentHistory.mockRejectedValue(new Error('x'));
    await expect(
      controller.listRecentHistory('Bearer ' + buildToken(), {
        headers: {},
      } as never),
    ).rejects.toMatchObject({ status: 502 });
  });

  it('saveProgress: éxito con body completo', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.saveProgress.mockResolvedValue({ success: true, id: '1' });
    await expect(
      controller.saveProgress(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        undefined,
        { progresoSegundos: 30, duracionTotalSegundos: 60, completado: true },
      ),
    ).resolves.toEqual({ success: true, id: '1' });
  });

  it('saveProgress: defaults si body vacío', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.saveProgress.mockResolvedValue({ success: true });
    await controller.saveProgress(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      'c1',
      undefined,
      undefined,
    );
    expect(historyClientService.saveProgress).toHaveBeenCalledWith(
      'p-1',
      'c1',
      0,
      0,
      false,
      undefined,
    );
  });

  it('saveProgress: error lanza 502', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.saveProgress.mockRejectedValue(new Error('x'));
    await expect(
      controller.saveProgress(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        undefined,
        undefined,
      ),
    ).rejects.toMatchObject({ status: 502 });
  });

  it('auth fail: gRPC rechaza el token, el error se propaga', async () => {
    const { controller, authClientService } = buildController();
    // El token pasa el scheme check pero gRPC lo rechaza. El controller
    // actual no traduce este error a HttpException; se propaga tal cual.
    const grpcError = new Error('invalid token');
    authClientService.getActiveProfileId.mockRejectedValue(grpcError);
    await expect(
      controller.getPlaybackProgress(
        'Bearer invalid.token',
        { headers: {} } as never,
        'c1',
        undefined,
      ),
    ).rejects.toBe(grpcError);
  });

  it('auth fail: 400 si no hay activeProfileId', async () => {
    const { controller, authClientService } = buildController();
    authClientService.getActiveProfileId.mockResolvedValue(undefined);
    await expect(
      controller.getPlaybackProgress(
        'Bearer ' + buildToken('u', ''),
        { headers: {} } as never,
        'c1',
        undefined,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
});
