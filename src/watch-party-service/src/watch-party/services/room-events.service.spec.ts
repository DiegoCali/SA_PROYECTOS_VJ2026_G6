import { RoomEventsService } from './room-events.service';
import { RoomEvent } from '../entities/types';

describe('RoomEventsService', () => {
  let service: RoomEventsService;

  beforeEach(() => {
    service = new RoomEventsService();
  });

  it('publishes events to subscribers via stream()', (done) => {
    const received: RoomEvent[] = [];
    service.stream().subscribe((event) => {
      received.push(event);
      if (received.length === 1) {
        expect(event.type).toBe('sync');
        expect(event.code).toBe('ROOM01');
        expect(event.originUserId).toBe('host-1');
        done();
      }
    });
    service.publish({ type: 'sync', code: 'ROOM01', originUserId: 'host-1' });
  });

  it('does not replay events emitted before subscription', () => {
    service.publish({
      type: 'closed',
      code: 'OLD',
      originUserId: 'u1',
      reason: 'host_ended',
    });

    const received: RoomEvent[] = [];
    service.stream().subscribe((e) => received.push(e));

    expect(received).toHaveLength(0);
  });

  it('supports multiple subscribers receiving the same event', () => {
    const a: RoomEvent[] = [];
    const b: RoomEvent[] = [];
    service.stream().subscribe((e) => a.push(e));
    service.stream().subscribe((e) => b.push(e));

    service.publish({ type: 'member-joined', code: 'R1', originUserId: 'u2' });

    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0]).toEqual(b[0]);
  });

  it('delivers events in publish order', () => {
    const order: RoomEvent[] = [];
    service.stream().subscribe((e) => order.push(e));

    service.publish({ type: 'member-joined', code: 'R1', originUserId: 'u1' });
    service.publish({ type: 'sync', code: 'R1', originUserId: 'u1' });
    service.publish({ type: 'member-left', code: 'R1', originUserId: 'u1' });
    service.publish({ type: 'closed', code: 'R1', originUserId: 'u1', reason: 'host_ended' });

    expect(order.map((e) => e.type)).toEqual([
      'member-joined',
      'sync',
      'member-left',
      'closed',
    ]);
  });

  it('returns an Observable from stream()', () => {
    const stream = service.stream();
    expect(stream).toBeDefined();
    expect(typeof stream.subscribe).toBe('function');
  });
});
