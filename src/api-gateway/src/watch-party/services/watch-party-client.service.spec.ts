import { of } from 'rxjs';
import { WatchPartyClientService } from './watch-party-client.service';

describe('WatchPartyClientService', () => {
  const buildService = () => {
    const watchPartyGrpc = {
      createRoom: jest.fn(),
      joinRoom: jest.fn(),
      updatePlayback: jest.fn(),
      endRoom: jest.fn(),
      leaveRoom: jest.fn(),
      subscribeEvents: jest.fn(),
    };
    const client = {
      getService: jest.fn().mockReturnValue(watchPartyGrpc),
    };
    const service = new WatchPartyClientService(client as never);
    return { service, watchPartyGrpc, client };
  };

  it('createRoom', async () => {
    const { service, watchPartyGrpc } = buildService();
    const resp = { ok: true, code: 'ABC' };
    watchPartyGrpc.createRoom.mockReturnValue(of(resp));
    await expect(service.createRoom('u1', 'c1')).resolves.toEqual(resp);
    expect(watchPartyGrpc.createRoom).toHaveBeenCalledWith({
      userId: 'u1',
      contentId: 'c1',
    });
  });

  it('joinRoom', async () => {
    const { service, watchPartyGrpc } = buildService();
    const resp = { ok: true, contentId: 'c1' };
    watchPartyGrpc.joinRoom.mockReturnValue(of(resp));
    await expect(service.joinRoom('ABC', 'u1')).resolves.toEqual(resp);
    expect(watchPartyGrpc.joinRoom).toHaveBeenCalledWith({
      code: 'ABC',
      userId: 'u1',
    });
  });

  it('updatePlayback', async () => {
    const { service, watchPartyGrpc } = buildService();
    const resp = { ok: true };
    watchPartyGrpc.updatePlayback.mockReturnValue(of(resp));
    await expect(
      service.updatePlayback('ABC', 'u1', true, 30),
    ).resolves.toEqual(resp);
    expect(watchPartyGrpc.updatePlayback).toHaveBeenCalledWith({
      code: 'ABC',
      userId: 'u1',
      isPlaying: true,
      currentTimeSec: 30,
    });
  });

  it('endRoom', async () => {
    const { service, watchPartyGrpc } = buildService();
    watchPartyGrpc.endRoom.mockReturnValue(of({ ok: true }));
    await expect(service.endRoom('ABC', 'u1')).resolves.toEqual({ ok: true });
  });

  it('leaveRoom', async () => {
    const { service, watchPartyGrpc } = buildService();
    watchPartyGrpc.leaveRoom.mockReturnValue(of({ ok: true }));
    await expect(service.leaveRoom('ABC', 'u1')).resolves.toEqual({ ok: true });
  });

  it('subscribeEvents retorna observable', () => {
    const { service, watchPartyGrpc } = buildService();
    const obs = of({ type: 'sync', code: 'ABC', originUserId: 'u1' });
    watchPartyGrpc.subscribeEvents.mockReturnValue(obs);
    const result = service.subscribeEvents();
    expect(result).toBe(obs);
    expect(watchPartyGrpc.subscribeEvents).toHaveBeenCalledWith({});
  });
});
