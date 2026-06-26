import { of } from 'rxjs';
import { HistoryClientService } from './history-client.service';

describe('HistoryClientService', () => {
  const buildService = () => {
    const historyGrpc = {
      getPlaybackProgress: jest.fn(),
      listRecentHistory: jest.fn(),
      saveProgress: jest.fn(),
    };
    const client = { getService: jest.fn().mockReturnValue(historyGrpc) };
    const service = new HistoryClientService(client as never);
    service.onModuleInit();
    return { service, historyGrpc };
  };

  it('getPlaybackProgress con episodioId', async () => {
    const { service, historyGrpc } = buildService();
    const resp = {
      contenidoId: 'c',
      episodioId: 'e',
      progresoSegundos: 30,
      duracionTotalSegundos: 60,
      completado: false,
      ultimaReproduccionEn: '2025-01-01',
    };
    historyGrpc.getPlaybackProgress.mockReturnValue(of(resp));
    await expect(service.getPlaybackProgress('p', 'c', 'e')).resolves.toEqual(
      resp,
    );
    expect(historyGrpc.getPlaybackProgress).toHaveBeenCalledWith({
      perfil_id: 'p',
      contenido_id: 'c',
      episodio_id: 'e',
    });
  });

  it('getPlaybackProgress sin episodioId', async () => {
    const { service, historyGrpc } = buildService();
    historyGrpc.getPlaybackProgress.mockReturnValue(of({}));
    await service.getPlaybackProgress('p', 'c');
    expect(historyGrpc.getPlaybackProgress).toHaveBeenCalledWith({
      perfil_id: 'p',
      contenido_id: 'c',
      episodio_id: undefined,
    });
  });

  it('listRecentHistory', async () => {
    const { service, historyGrpc } = buildService();
    historyGrpc.listRecentHistory.mockReturnValue(of({ historial: [] }));
    await expect(service.listRecentHistory('p', 10)).resolves.toEqual({
      historial: [],
    });
    expect(historyGrpc.listRecentHistory).toHaveBeenCalledWith({
      perfil_id: 'p',
      limit: 10,
    });
  });

  it('saveProgress con todos los params', async () => {
    const { service, historyGrpc } = buildService();
    historyGrpc.saveProgress.mockReturnValue(of({ success: true, id: '1' }));
    await expect(
      service.saveProgress('p', 'c', 30, 60, false, 'e'),
    ).resolves.toEqual({ success: true, id: '1' });
    expect(historyGrpc.saveProgress).toHaveBeenCalledWith({
      perfil_id: 'p',
      contenido_id: 'c',
      episodio_id: 'e',
      progreso_segundos: 30,
      duracion_total_segundos: 60,
      completado: false,
    });
  });

  it('saveProgress sin episodioId', async () => {
    const { service, historyGrpc } = buildService();
    historyGrpc.saveProgress.mockReturnValue(of({ success: true, id: '1' }));
    await service.saveProgress('p', 'c', 30, 60, true);
    expect(historyGrpc.saveProgress).toHaveBeenCalledWith({
      perfil_id: 'p',
      contenido_id: 'c',
      episodio_id: undefined,
      progreso_segundos: 30,
      duracion_total_segundos: 60,
      completado: true,
    });
  });
});
