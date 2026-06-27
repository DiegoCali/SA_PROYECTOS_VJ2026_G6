import { WatchPartyController } from './watch-party.controller';
import { RoomEventsService } from '../services/room-events.service';
import { WatchPartyService } from '../services/watch-party.service';
import { SubscriptionClientService } from '../services/subscription-client.service';
import { Room, RoomEvent } from '../entities/types';

const buildRoom = (overrides: Partial<Room> = {}): Room => ({
  code: 'ROOM01',
  hostUserId: 'host-1',
  contentId: 'movie-1',
  playback: { isPlaying: false, currentTimeSec: 0, serverTimeMs: 1 },
  ...overrides,
});

type WP = jest.Mocked<
  Pick<WatchPartyService, 'createRoom' | 'getRoom' | 'updatePlayback' | 'deleteRoom'>
>;
type SUB = jest.Mocked<Pick<SubscriptionClientService, 'isPremium'>>;

const buildController = () => {
  const events = new RoomEventsService();
  const watchParty: WP = {
    createRoom: jest.fn(),
    getRoom: jest.fn(),
    updatePlayback: jest.fn(),
    deleteRoom: jest.fn(),
  };
  const subscriptions: SUB = { isPremium: jest.fn() };
  const controller = new WatchPartyController(
    watchParty as unknown as WatchPartyService,
    events,
    subscriptions as unknown as SubscriptionClientService,
  );
  return { controller, events, watchParty, subscriptions };
};

describe('WatchPartyController', () => {
  describe('createRoom', () => {
    it('rejects when contentId is missing', async () => {
      const { controller, watchParty, subscriptions } = buildController();
      const res = await controller.createRoom({
        userId: 'u1',
        contentId: '',
      });
      expect(res.ok).toBe(false);
      expect(res.message).toBe('contentId requerido');
      expect(subscriptions.isPremium).not.toHaveBeenCalled();
      expect(watchParty.createRoom).not.toHaveBeenCalled();
    });

    it('rejects when the user is not Premium', async () => {
      const { controller, watchParty, subscriptions } = buildController();
      subscriptions.isPremium.mockResolvedValue(false);
      const res = await controller.createRoom({
        userId: 'u1',
        contentId: 'movie-1',
      });
      expect(res.ok).toBe(false);
      expect(res.message).toMatch(/Premium/);
      expect(watchParty.createRoom).not.toHaveBeenCalled();
    });

    it('creates the room for Premium users and returns the code', async () => {
      const { controller, watchParty, subscriptions } = buildController();
      subscriptions.isPremium.mockResolvedValue(true);
      watchParty.createRoom.mockResolvedValue(buildRoom());
      const res = await controller.createRoom({
        userId: 'host-1',
        contentId: 'movie-1',
      });
      expect(res.ok).toBe(true);
      expect(res.code).toBe('ROOM01');
      expect(watchParty.createRoom).toHaveBeenCalledWith('host-1', 'movie-1');
    });
  });

  describe('joinRoom', () => {
    it('rejects when code is missing', async () => {
      const { controller, watchParty } = buildController();
      const res = await controller.joinRoom({ code: '   ', userId: 'u1' });
      expect(res.ok).toBe(false);
      expect(res.message).toBe('Código requerido');
      expect(watchParty.getRoom).not.toHaveBeenCalled();
    });

    it('rejects when the room does not exist', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(null);
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.joinRoom({ code: 'NOPE', userId: 'u1' });
      expect(res.ok).toBe(false);
      expect(res.message).toBe('La sala no existe o ya finalizó');
      expect(emitted).toHaveLength(0);
    });

    it('joins, normalizes code, returns content and playback, and emits member-joined', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(buildRoom());
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.joinRoom({ code: ' room01 ', userId: 'u2' });
      expect(res.ok).toBe(true);
      expect(res.contentId).toBe('movie-1');
      expect(res.playback).toEqual({
        isPlaying: false,
        currentTimeSec: 0,
        serverTimeMs: 1,
      });
      expect(watchParty.getRoom).toHaveBeenCalledWith('ROOM01');
      expect(emitted).toHaveLength(1);
      expect(emitted[0].type).toBe('member-joined');
      expect(emitted[0].code).toBe('ROOM01');
      expect(emitted[0].originUserId).toBe('u2');
    });
  });

  describe('updatePlayback', () => {
    it('rejects when the room does not exist', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(null);
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.updatePlayback({
        code: 'NOPE',
        userId: 'host-1',
        isPlaying: true,
        currentTimeSec: 1,
      });
      expect(res.ok).toBe(false);
      expect(res.message).toBe('La sala no existe');
      expect(emitted).toHaveLength(0);
    });

    it('rejects when the requester is not the host', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(buildRoom());
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.updatePlayback({
        code: 'ROOM01',
        userId: 'guest-9',
        isPlaying: true,
        currentTimeSec: 1,
      });
      expect(res.ok).toBe(false);
      expect(res.message).toMatch(/anfitrión/);
      expect(watchParty.updatePlayback).not.toHaveBeenCalled();
      expect(emitted).toHaveLength(0);
    });

    it('updates playback and emits a sync event when the host acts', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(buildRoom());
      watchParty.updatePlayback.mockResolvedValue(buildRoom());
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.updatePlayback({
        code: 'ROOM01',
        userId: 'host-1',
        isPlaying: true,
        currentTimeSec: 42,
      });
      expect(res.ok).toBe(true);
      expect(watchParty.updatePlayback).toHaveBeenCalledWith(
        'ROOM01',
        expect.objectContaining({
          isPlaying: true,
          currentTimeSec: 42,
          serverTimeMs: expect.any(Number),
        }),
      );
      expect(emitted).toHaveLength(1);
      expect(emitted[0].type).toBe('sync');
      expect(emitted[0].code).toBe('ROOM01');
      expect(emitted[0].originUserId).toBe('host-1');
      expect(emitted[0].playback?.isPlaying).toBe(true);
    });

    it('coerces isPlaying to boolean (falsy value)', async () => {
      const { controller, watchParty } = buildController();
      watchParty.getRoom.mockResolvedValue(buildRoom());
      watchParty.updatePlayback.mockResolvedValue(buildRoom());

      await controller.updatePlayback({
        code: 'ROOM01',
        userId: 'host-1',
        isPlaying: undefined as unknown as boolean,
        currentTimeSec: 0,
      });
      const passed = watchParty.updatePlayback.mock.calls[0][1];
      expect(passed.isPlaying).toBe(false);
    });
  });

  describe('endRoom', () => {
    it('returns ok when the room does not exist (idempotent)', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(null);
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.endRoom({ code: 'NOPE', userId: 'host-1' });
      expect(res.ok).toBe(true);
      expect(watchParty.deleteRoom).not.toHaveBeenCalled();
      expect(emitted).toHaveLength(0);
    });

    it('rejects when the requester is not the host', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(buildRoom());
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.endRoom({ code: 'ROOM01', userId: 'guest-9' });
      expect(res.ok).toBe(false);
      expect(res.message).toMatch(/anfitrión/);
      expect(watchParty.deleteRoom).not.toHaveBeenCalled();
      expect(emitted).toHaveLength(0);
    });

    it('deletes the room and emits a closed event with reason host_ended when the host ends it', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(buildRoom());
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.endRoom({ code: 'ROOM01', userId: 'host-1' });
      expect(res.ok).toBe(true);
      expect(watchParty.deleteRoom).toHaveBeenCalledWith('ROOM01');
      expect(emitted).toHaveLength(1);
      expect(emitted[0].type).toBe('closed');
      expect(emitted[0].reason).toBe('host_ended');
      expect(emitted[0].originUserId).toBe('host-1');
    });
  });

  describe('leaveRoom', () => {
    it('returns ok when the room does not exist (idempotent)', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(null);
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.leaveRoom({ code: 'NOPE', userId: 'u1' });
      expect(res.ok).toBe(true);
      expect(watchParty.deleteRoom).not.toHaveBeenCalled();
      expect(emitted).toHaveLength(0);
    });

    it('when the host leaves, deletes the room and emits closed (host_left)', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(buildRoom());
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.leaveRoom({ code: 'ROOM01', userId: 'host-1' });
      expect(res.ok).toBe(true);
      expect(watchParty.deleteRoom).toHaveBeenCalledWith('ROOM01');
      expect(emitted).toHaveLength(1);
      expect(emitted[0].type).toBe('closed');
      expect(emitted[0].reason).toBe('host_left');
    });

    it('when a guest leaves, emits member-left without deleting the room', async () => {
      const { controller, watchParty, events } = buildController();
      watchParty.getRoom.mockResolvedValue(buildRoom());
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.leaveRoom({ code: 'ROOM01', userId: 'guest-9' });
      expect(res.ok).toBe(true);
      expect(watchParty.deleteRoom).not.toHaveBeenCalled();
      expect(emitted).toHaveLength(1);
      expect(emitted[0].type).toBe('member-left');
      expect(emitted[0].code).toBe('ROOM01');
      expect(emitted[0].originUserId).toBe('guest-9');
    });
  });

  describe('subscribeEvents', () => {
    it('returns an Observable from the events service', () => {
      const { controller, events } = buildController();
      const obs = controller.subscribeEvents();
      expect(obs).toBeDefined();
      expect(typeof obs.subscribe).toBe('function');

      const received: RoomEvent[] = [];
      obs.subscribe((e) => received.push(e));
      events.publish({ type: 'sync', code: 'ROOM01', originUserId: 'h' });
      expect(received).toHaveLength(1);
    });
  });
});
