import { of, Subject, throwError } from 'rxjs';
import { WatchPartyGateway } from './watch-party.gateway';

const buildSocket = (overrides: Record<string, unknown> = {}) => {
  const emit = jest.fn();
  const join = jest.fn().mockResolvedValue(undefined);
  const disconnect = jest.fn();
  return {
    id: 'socket-1',
    data: {},
    emit,
    join,
    disconnect,
    handshake: {
      auth: {},
      headers: {},
    },
    ...overrides,
  } as never;
};

const buildServer = () => {
  const to = jest.fn().mockReturnThis();
  const except = jest.fn().mockReturnThis();
  const emit = jest.fn();
  return { to, except, emit } as never;
};

describe('WatchPartyGateway', () => {
  const buildGateway = () => {
    const watchParty = {
      createRoom: jest.fn(),
      joinRoom: jest.fn(),
      updatePlayback: jest.fn(),
      endRoom: jest.fn(),
      leaveRoom: jest.fn(),
      subscribeEvents: jest.fn().mockReturnValue(new Subject()),
    };
    const gateway = new WatchPartyGateway(watchParty as never);
    const server = buildServer();
    (gateway as unknown as { server: unknown }).server = server;
    return { gateway, watchParty, server, to: server.to, except: server.except, emit: server.emit };
  };

  it('handleConnection: emite error y desconecta si no hay userId', () => {
    const { gateway } = buildGateway();
    const client = buildSocket();
    gateway.handleConnection(client);
    expect((client as unknown as { emit: jest.Mock }).emit).toHaveBeenCalledWith(
      'party:error',
      { message: 'No autenticado' },
    );
    expect(
      (client as unknown as { disconnect: jest.Mock }).disconnect,
    ).toHaveBeenCalledWith(true);
  });

  it('handleConnection: une al room del userId si está autenticado', () => {
    const { gateway } = buildGateway();
    const client = buildSocket({
      handshake: {
        auth: { token: 'Bearer aaa.' + Buffer.from('{"sub":"u-1"}').toString('base64url') + '.sig' },
        headers: {},
      },
    });
    gateway.handleConnection(client);
    expect((client as unknown as { join: jest.Mock }).join).toHaveBeenCalledWith(
      'user:u-1',
    );
  });

  it('handleDisconnect: llama leaveRoom si está registrado', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    watchParty.leaveRoom.mockResolvedValue({ ok: true });
    (gateway as unknown as {
      sockets: Map<string, { code: string; userId: string }>;
    }).sockets.set('socket-1', { code: 'ABC', userId: 'u1' });

    await gateway.handleDisconnect(client);
    expect(watchParty.leaveRoom).toHaveBeenCalledWith('ABC', 'u1');
  });

  it('handleDisconnect: no hace nada si no está registrado', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    await gateway.handleDisconnect(client);
    expect(watchParty.leaveRoom).not.toHaveBeenCalled();
  });

  it('handleDisconnect: ignora error de leaveRoom', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    watchParty.leaveRoom.mockRejectedValue(new Error('boom'));
    (gateway as unknown as {
      sockets: Map<string, { code: string; userId: string }>;
    }).sockets.set('socket-1', { code: 'ABC', userId: 'u1' });

    await expect(gateway.handleDisconnect(client)).resolves.toBeUndefined();
  });

  it('onCreate: éxito une a la sala y responde ok', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    (client as unknown as { data: { userId?: string } }).data.userId = 'u1';
    watchParty.createRoom.mockResolvedValue({ ok: true, code: 'ABC' });
    const cb = jest.fn();
    await gateway.onCreate(client, { contentId: 'c1' }, cb);
    expect((client as unknown as { join: jest.Mock }).join).toHaveBeenCalledWith(
      'ABC',
    );
    expect(cb).toHaveBeenCalledWith({ ok: true, code: 'ABC', message: undefined });
  });

  it('onCreate: error si falta contentId', async () => {
    const { gateway } = buildGateway();
    const client = buildSocket();
    (client as unknown as { data: { userId?: string } }).data.userId = 'u1';
    const cb = jest.fn();
    await gateway.onCreate(client, {}, cb);
    expect(cb).toHaveBeenCalledWith({
      ok: false,
      message: 'contentId requerido',
    });
  });

  it('onCreate: error de service se loguea y callback retorna error', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    (client as unknown as { data: { userId?: string } }).data.userId = 'u1';
    watchParty.createRoom.mockRejectedValue(new Error('boom'));
    const cb = jest.fn();
    await gateway.onCreate(client, { contentId: 'c1' }, cb);
    expect(cb).toHaveBeenCalledWith({
      ok: false,
      message: 'No se pudo crear la Watch Party',
    });
  });

  it('onJoin: éxito une al room uppercase', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    (client as unknown as { data: { userId?: string } }).data.userId = 'u1';
    watchParty.joinRoom.mockResolvedValue({ ok: true, contentId: 'c1' });
    const cb = jest.fn();
    await gateway.onJoin(client, { code: 'abc' }, cb);
    expect((client as unknown as { join: jest.Mock }).join).toHaveBeenCalledWith(
      'ABC',
    );
    expect(cb).toHaveBeenCalledWith(
      expect.objectContaining({ ok: true, contentId: 'c1' }),
    );
  });

  it('onJoin: error si falta code', async () => {
    const { gateway } = buildGateway();
    const client = buildSocket();
    const cb = jest.fn();
    await gateway.onJoin(client, {}, cb);
    expect(cb).toHaveBeenCalledWith({ ok: false, message: 'Código requerido' });
  });

  it('onJoin: error de service', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    watchParty.joinRoom.mockRejectedValue(new Error('boom'));
    const cb = jest.fn();
    await gateway.onJoin(client, { code: 'ABC' }, cb);
    expect(cb).toHaveBeenCalledWith({
      ok: false,
      message: 'No se pudo unir a la Watch Party',
    });
  });

  it('onPlayback: delega en forwardPlayback', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    (gateway as unknown as {
      sockets: Map<string, { code: string; userId: string }>;
    }).sockets.set('socket-1', { code: 'ABC', userId: 'u1' });
    watchParty.updatePlayback.mockResolvedValue({ ok: true });
    await gateway.onPlayback(client, { isPlaying: true, currentTimeSec: 30 });
    expect(watchParty.updatePlayback).toHaveBeenCalledWith(
      'ABC',
      'u1',
      true,
      30,
    );
  });

  it('onHeartbeat: delega en forwardPlayback', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    (gateway as unknown as {
      sockets: Map<string, { code: string; userId: string }>;
    }).sockets.set('socket-1', { code: 'ABC', userId: 'u1' });
    watchParty.updatePlayback.mockResolvedValue({ ok: true });
    await gateway.onHeartbeat(client, { isPlaying: false, currentTimeSec: 5 });
    expect(watchParty.updatePlayback).toHaveBeenCalledWith(
      'ABC',
      'u1',
      false,
      5,
    );
  });

  it('forwardPlayback: no llama service si no está tracking', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    await gateway.onPlayback(client, { isPlaying: true, currentTimeSec: 30 });
    expect(watchParty.updatePlayback).not.toHaveBeenCalled();
  });

  it('forwardPlayback: no llama service si currentTimeSec no es número', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    (gateway as unknown as {
      sockets: Map<string, { code: string; userId: string }>;
    }).sockets.set('socket-1', { code: 'ABC', userId: 'u1' });
    await gateway.onPlayback(client, {
      isPlaying: true,
      currentTimeSec: 'x' as never,
    });
    expect(watchParty.updatePlayback).not.toHaveBeenCalled();
  });

  it('forwardPlayback: ignora error de service', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    (gateway as unknown as {
      sockets: Map<string, { code: string; userId: string }>;
    }).sockets.set('socket-1', { code: 'ABC', userId: 'u1' });
    watchParty.updatePlayback.mockRejectedValue(new Error('boom'));
    await expect(
      gateway.onPlayback(client, { isPlaying: true, currentTimeSec: 30 }),
    ).resolves.toBeUndefined();
  });

  it('onEnd: llama endRoom si está tracking', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    (gateway as unknown as {
      sockets: Map<string, { code: string; userId: string }>;
    }).sockets.set('socket-1', { code: 'ABC', userId: 'u1' });
    watchParty.endRoom.mockResolvedValue({ ok: true });
    await gateway.onEnd(client);
    expect(watchParty.endRoom).toHaveBeenCalledWith('ABC', 'u1');
  });

  it('onEnd: no hace nada si no está tracking', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    await gateway.onEnd(client);
    expect(watchParty.endRoom).not.toHaveBeenCalled();
  });

  it('onEnd: ignora error de service', async () => {
    const { gateway, watchParty } = buildGateway();
    const client = buildSocket();
    (gateway as unknown as {
      sockets: Map<string, { code: string; userId: string }>;
    }).sockets.set('socket-1', { code: 'ABC', userId: 'u1' });
    watchParty.endRoom.mockRejectedValue(new Error('boom'));
    await expect(gateway.onEnd(client)).resolves.toBeUndefined();
  });

  it('subscribeToRoomEvents: emite sync, member-joined, member-left, closed', () => {
    const { gateway, watchParty, to, except, emit } = buildGateway();
    const events = new Subject<{
      type: string;
      code: string;
      originUserId: string;
      reason?: string;
      playback?: unknown;
    }>();
    watchParty.subscribeEvents.mockReturnValue(events as never);
    (gateway as unknown as { subscribeToRoomEvents: () => void }).subscribeToRoomEvents();

    events.next({
      type: 'sync',
      code: 'ABC',
      originUserId: 'u1',
      playback: { isPlaying: true, currentTimeSec: 0, serverTimeMs: 0 },
    });
    expect(to).toHaveBeenCalledWith('ABC');
    expect(except).toHaveBeenCalledWith('user:u1');
    expect(emit).toHaveBeenCalledWith('party:sync', {
      isPlaying: true,
      currentTimeSec: 0,
      serverTimeMs: 0,
    });

    events.next({ type: 'member-joined', code: 'ABC', originUserId: 'u2' });
    expect(emit).toHaveBeenCalledWith('party:member-joined');

    events.next({ type: 'member-left', code: 'ABC', originUserId: 'u3' });
    expect(emit).toHaveBeenCalledWith('party:member-left');

    events.next({
      type: 'closed',
      code: 'ABC',
      originUserId: 'u4',
      reason: 'ended',
    });
    expect(emit).toHaveBeenCalledWith('party:closed', { reason: 'ended' });
  });

  it('subscribeToRoomEvents: reintenta en error y complete', () => {
    const { gateway, watchParty } = buildGateway();
    const errorStream = throwError(() => new Error('stream error'));
    const okStream = of({} as never);
    watchParty.subscribeEvents
      .mockReturnValueOnce(errorStream)
      .mockReturnValueOnce(okStream);
    (gateway as unknown as { subscribeToRoomEvents: () => void }).subscribeToRoomEvents();
    expect(watchParty.subscribeEvents).toHaveBeenCalledTimes(1);
  });

  it('afterInit invoca subscribeToRoomEvents', () => {
    const { gateway, watchParty } = buildGateway();
    const subject = new Subject();
    watchParty.subscribeEvents.mockReturnValue(subject as never);
    gateway.afterInit();
    expect(watchParty.subscribeEvents).toHaveBeenCalled();
  });
});
