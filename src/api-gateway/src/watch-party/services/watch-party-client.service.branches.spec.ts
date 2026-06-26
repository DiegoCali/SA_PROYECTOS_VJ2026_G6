import { of } from 'rxjs';
import { WatchPartyClientService } from './watch-party-client.service';

describe('WatchPartyClientService — branches', () => {
  it('usa la inicialización perezosa cuando no se llama onModuleInit', async () => {
    const watchPartyGrpc = {
      createRoom: jest.fn().mockReturnValue(of({ ok: true, code: 'ABC' })),
    };
    const client = { getService: jest.fn().mockReturnValue(watchPartyGrpc) };
    const service = new WatchPartyClientService(client as never);

    await expect(service.createRoom('u1', 'c1')).resolves.toEqual({
      ok: true,
      code: 'ABC',
    });
    expect(client.getService).toHaveBeenCalledWith('WatchPartyService');
  });

  it('reutiliza grpcRef tras primera llamada', async () => {
    const watchPartyGrpc = {
      joinRoom: jest.fn().mockReturnValue(of({ ok: true })),
    };
    const client = { getService: jest.fn().mockReturnValue(watchPartyGrpc) };
    const service = new WatchPartyClientService(client as never);

    await service.joinRoom('ABC', 'u1');
    await service.joinRoom('ABC', 'u2');
    expect(client.getService).toHaveBeenCalledTimes(1);
  });
});
