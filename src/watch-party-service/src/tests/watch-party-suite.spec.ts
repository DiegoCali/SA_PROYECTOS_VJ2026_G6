import { RoomEventsService } from '../watch-party/services/room-events.service';
import { WatchPartyController } from '../watch-party/controllers/watch-party.controller';
import { WatchPartyService } from '../watch-party/services/watch-party.service';
import { SubscriptionClientService } from '../watch-party/services/subscription-client.service';
import { Room, RoomEvent } from '../watch-party/entities/types';

describe('watch-party-service', () => {
  describe('RoomEventsService', () => {
    it('entrega los eventos publicados a los suscriptores', (done) => {
      const events = new RoomEventsService();
      const received: RoomEvent[] = [];

      events.stream().subscribe((event) => {
        received.push(event);
        if (received.length === 1) {
          expect(received[0].type).toBe('sync');
          expect(received[0].code).toBe('ABC123');
          done();
        }
      });

      events.publish({ type: 'sync', code: 'ABC123', originUserId: 'u1' });
    });

    it('no entrega eventos emitidos antes de suscribirse', () => {
      const events = new RoomEventsService();
      events.publish({ type: 'closed', code: 'OLD', originUserId: 'u1' });

      const received: RoomEvent[] = [];
      events.stream().subscribe((event) => received.push(event));

      expect(received).toHaveLength(0);
    });
  });

  describe('WatchPartyController', () => {
    const buildRoom = (overrides: Partial<Room> = {}): Room => ({
      code: 'ROOM01',
      hostUserId: 'host-1',
      contentId: 'movie-1',
      playback: { isPlaying: false, currentTimeSec: 0, serverTimeMs: 1 },
      ...overrides,
    });

    let events: RoomEventsService;
    let watchParty: jest.Mocked<
      Pick<
        WatchPartyService,
        'createRoom' | 'getRoom' | 'updatePlayback' | 'deleteRoom'
      >
    >;
    let subscriptions: jest.Mocked<
      Pick<SubscriptionClientService, 'isPremium'>
    >;
    let controller: WatchPartyController;

    beforeEach(() => {
      events = new RoomEventsService();
      watchParty = {
        createRoom: jest.fn(),
        getRoom: jest.fn(),
        updatePlayback: jest.fn(),
        deleteRoom: jest.fn(),
      };
      subscriptions = { isPremium: jest.fn() };
      controller = new WatchPartyController(
        watchParty as unknown as WatchPartyService,
        events,
        subscriptions as unknown as SubscriptionClientService,
      );
    });

    it('rechaza crear sala si el usuario no es Premium', async () => {
      subscriptions.isPremium.mockResolvedValue(false);

      const res = await controller.createRoom({
        userId: 'u1',
        contentId: 'movie-1',
      });

      expect(res.ok).toBe(false);
      expect(watchParty.createRoom).not.toHaveBeenCalled();
    });

    it('crea sala si el usuario es Premium', async () => {
      subscriptions.isPremium.mockResolvedValue(true);
      watchParty.createRoom.mockResolvedValue(buildRoom());

      const res = await controller.createRoom({
        userId: 'host-1',
        contentId: 'movie-1',
      });

      expect(res.ok).toBe(true);
      expect(res.code).toBe('ROOM01');
    });

    it('solo el anfitrión puede actualizar la reproducción', async () => {
      watchParty.getRoom.mockResolvedValue(buildRoom());

      const fromGuest = await controller.updatePlayback({
        code: 'ROOM01',
        userId: 'guest-9',
        isPlaying: true,
        currentTimeSec: 10,
      });
      expect(fromGuest.ok).toBe(false);
      expect(watchParty.updatePlayback).not.toHaveBeenCalled();

      watchParty.updatePlayback.mockResolvedValue(buildRoom());
      const fromHost = await controller.updatePlayback({
        code: 'ROOM01',
        userId: 'host-1',
        isPlaying: true,
        currentTimeSec: 10,
      });
      expect(fromHost.ok).toBe(true);
      expect(watchParty.updatePlayback).toHaveBeenCalled();
    });

    it('al salir el anfitrión, cierra la sala', async () => {
      watchParty.getRoom.mockResolvedValue(buildRoom());
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.leaveRoom({
        code: 'ROOM01',
        userId: 'host-1',
      });

      expect(res.ok).toBe(true);
      expect(watchParty.deleteRoom).toHaveBeenCalledWith('ROOM01');
      expect(emitted[0].type).toBe('closed');
      expect(emitted[0].reason).toBe('host_left');
    });

    it('al salir un invitado, emite member-left sin borrar la sala', async () => {
      watchParty.getRoom.mockResolvedValue(buildRoom());
      const emitted: RoomEvent[] = [];
      events.stream().subscribe((e) => emitted.push(e));

      const res = await controller.leaveRoom({
        code: 'ROOM01',
        userId: 'guest-9',
      });

      expect(res.ok).toBe(true);
      expect(watchParty.deleteRoom).not.toHaveBeenCalled();
      expect(emitted[0].type).toBe('member-left');
    });
  });
});
