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
  return {
    controller: new HistoryClientController(historyClientService as never),
    historyClientService,
  };
};

describe('HistoryClientController — branches', () => {
  it('extractBearerToken: 401 con scheme distinto', async () => {
    const { controller } = buildController();
    await expect(
      controller.getPlaybackProgress('Basic abc', { headers: {} } as never, 'c1'),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('extractBearerToken: 401 con Bearer sin token', async () => {
    const { controller } = buildController();
    await expect(
      controller.getPlaybackProgress('Bearer', { headers: {} } as never, 'c1'),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('parseCookies: ignora entries sin "="', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.listRecentHistory.mockResolvedValue({ historial: [] });
    const token = buildToken();
    await controller.listRecentHistory('', {
      headers: { cookie: `noequals; qtv_session=${token}` },
    } as never);
    expect(historyClientService.listRecentHistory).toHaveBeenCalled();
  });

  it('getPlaybackProgress: episodioId numérico se convierte a UUID', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.getPlaybackProgress.mockResolvedValue({});
    await controller.getPlaybackProgress(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      'c1',
      '7',
    );
    expect(historyClientService.getPlaybackProgress).toHaveBeenCalledWith(
      'p-1',
      'c1',
      '00000000-0000-0000-0000-000000000007',
    );
  });

  it('getPlaybackProgress: episodioId no numérico retorna undefined', async () => {
    const { controller, historyClientService } = buildController();
    historyClientService.getPlaybackProgress.mockResolvedValue({});
    await controller.getPlaybackProgress(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      'c1',
      'abc:xyz',
    );
    expect(historyClientService.getPlaybackProgress).toHaveBeenCalledWith(
      'p-1',
      'c1',
      undefined,
    );
  });

  it('listRecentHistory: 401 si token mal formado', async () => {
    const { controller } = buildController();
    await expect(
      controller.listRecentHistory('Bearer not.a.jwt', {
        headers: {},
      } as never),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('saveProgress: 401 si token mal formado', async () => {
    const { controller } = buildController();
    await expect(
      controller.saveProgress(
        'Bearer not.a.jwt',
        { headers: {} } as never,
        'c1',
        undefined,
        {},
      ),
    ).rejects.toMatchObject({ status: 401 });
  });
});
