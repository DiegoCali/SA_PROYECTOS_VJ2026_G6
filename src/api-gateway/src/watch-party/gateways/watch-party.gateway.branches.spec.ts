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

describe('WatchPartyGateway — branches', () => {
  const buildGateway = () => {
    const watchParty = {
      createRoom: jest.fn(),
      joinRoom: jest.fn(),
      updatePlayback: jest.fn(),
      endRoom: jest.fn(),
      leaveRoom: jest.fn(),
      subscribeEvents: jest.fn(),
    };
    const gateway = new WatchPartyGateway(watchParty as never);
    const server = buildServer();
    (gateway as unknown as { server: unknown }).server = server;
    return { gateway, watchParty, server };
  };

  it('subscribeToRoomEvents: trigger complete y reintento (cubre la rama complete)', () => {
    jest.useFakeTimers();
    try {
      const { gateway, watchParty } = buildGateway();
      const subject = new Subject<never>();
      watchParty.subscribeEvents.mockReturnValue(subject as never);
      (gateway as unknown as { subscribeToRoomEvents: () => void }).subscribeToRoomEvents();

      subject.complete();
      expect(watchParty.subscribeEvents).toHaveBeenCalledTimes(1);

      jest.runOnlyPendingTimers();
      expect(watchParty.subscribeEvents).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('subscribeToRoomEvents: error con reintento y segunda llamada exitosa', () => {
    jest.useFakeTimers();
    try {
      const { gateway, watchParty } = buildGateway();
      const errorStream = throwError(() => new Error('stream error'));
      const okStream = of({} as never);
      watchParty.subscribeEvents
        .mockReturnValueOnce(errorStream)
        .mockReturnValue(okStream);
      (gateway as unknown as { subscribeToRoomEvents: () => void }).subscribeToRoomEvents();
      expect(watchParty.subscribeEvents).toHaveBeenCalledTimes(1);

      jest.runOnlyPendingTimers();
      expect(watchParty.subscribeEvents).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});
