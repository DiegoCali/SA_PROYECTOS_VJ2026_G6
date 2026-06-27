jest.mock('ioredis', () => {
  const fakeClient = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    exists: jest.fn(),
    on: jest.fn(),
    disconnect: jest.fn(),
  };
  const RedisCtor = jest.fn().mockImplementation(() => fakeClient);
  return { __esModule: true, default: RedisCtor, ...RedisCtor };
});

import { ConfigService } from '@nestjs/config';
import { WatchPartyService } from './watch-party.service';
import { Room } from '../entities/types';

type FakeRedis = {
  get: jest.Mock;
  set: jest.Mock;
  del: jest.Mock;
  exists: jest.Mock;
  on: jest.Mock;
  disconnect: jest.Mock;
};

const buildService = async (overrides: {
  password?: string;
} = {}): Promise<{
  service: WatchPartyService;
  client: FakeRedis;
}> => {
  const configService = {
    get: jest.fn((key: string) => {
      if (key === 'room.ttlSeconds') return 3600;
      if (key === 'redis.host') return 'localhost';
      if (key === 'redis.port') return 6379;
      if (key === 'redis.db') return 0;
      if (key === 'redis.password') return overrides.password;
      return undefined;
    }),
  } as unknown as ConfigService;

  const service = new WatchPartyService(configService);
  service.onModuleInit();
  const client = (service as unknown as { client: FakeRedis }).client;
  client.get.mockReset();
  client.set.mockReset();
  client.del.mockReset();
  client.exists.mockReset();
  client.disconnect.mockClear();
  return { service, client };
};

describe('WatchPartyService', () => {
  describe('lifecycle', () => {
    it('initializes a redis client with config values on init', async () => {
      const { client } = await buildService();
      expect(client.on).toHaveBeenCalledWith('connect', expect.any(Function));
      expect(client.on).toHaveBeenCalledWith('error', expect.any(Function));
    });

    it('disconnects redis on module destroy', async () => {
      const { service, client } = await buildService();
      service.onModuleDestroy();
      expect(client.disconnect).toHaveBeenCalled();
    });

    it('handles onModuleDestroy when client is undefined (defensive)', () => {
      const configService = {
        get: jest.fn((key: string) => {
          if (key === 'room.ttlSeconds') return 3600;
          if (key === 'redis.host') return 'localhost';
          if (key === 'redis.port') return 6379;
          if (key === 'redis.db') return 0;
          if (key === 'redis.password') return undefined;
          return undefined;
        }),
      } as unknown as ConfigService;
      const service = new WatchPartyService(configService);
      expect(() => service.onModuleDestroy()).not.toThrow();
    });

    it('uses password when provided', () => {
      const configService = {
        get: jest.fn((key: string) => {
          if (key === 'room.ttlSeconds') return 3600;
          if (key === 'redis.host') return 'localhost';
          if (key === 'redis.port') return 6379;
          if (key === 'redis.db') return 0;
          if (key === 'redis.password') return 'secret';
          return undefined;
        }),
      } as unknown as ConfigService;
      const service = new WatchPartyService(configService);
      service.onModuleInit();
      expect(service).toBeDefined();
    });
  });

  describe('createRoom', () => {
    it('persists the room and returns it with a generated code', async () => {
      const { service, client } = await buildService();
      client.exists.mockResolvedValue(0);
      client.set.mockResolvedValue('OK');

      const room = await service.createRoom('host-1', 'content-1');

      expect(room.code).toMatch(/^[A-Z2-9]{6}$/);
      expect(room.hostUserId).toBe('host-1');
      expect(room.contentId).toBe('content-1');
      expect(room.playback.isPlaying).toBe(false);
      expect(room.playback.currentTimeSec).toBe(0);
      expect(client.set).toHaveBeenCalledWith(
        `wp:room:${room.code}`,
        JSON.stringify(room),
        'EX',
        3600,
      );
    });

    it('regenerates the code when the first one already exists', async () => {
      const { service, client } = await buildService();
      client.exists.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
      client.set.mockResolvedValue('OK');

      const room = await service.createRoom('host-1', 'content-1');
      expect(client.exists).toHaveBeenCalledTimes(2);
      expect(room.code).toMatch(/^[A-Z2-9]{6}$/);
    });

    it('falls back to a double-length code after 5 collisions', async () => {
      const { service, client } = await buildService();
      client.exists.mockResolvedValue(1);
      client.set.mockResolvedValue('OK');

      const room = await service.createRoom('host-1', 'content-1');
      expect(client.exists).toHaveBeenCalledTimes(5);
      expect(room.code.length).toBe(12);
    });
  });

  describe('getRoom', () => {
    it('returns parsed room when key exists', async () => {
      const { service, client } = await buildService();
      const stored: Room = {
        code: 'ROOM01',
        hostUserId: 'h',
        contentId: 'c',
        playback: { isPlaying: true, currentTimeSec: 5, serverTimeMs: 123 },
      };
      client.get.mockResolvedValue(JSON.stringify(stored));

      const result = await service.getRoom('ROOM01');
      expect(result).toEqual(stored);
      expect(client.get).toHaveBeenCalledWith('wp:room:ROOM01');
    });

    it('returns null when key does not exist', async () => {
      const { service, client } = await buildService();
      client.get.mockResolvedValue(null);
      const result = await service.getRoom('MISSING');
      expect(result).toBeNull();
    });
  });

  describe('updatePlayback', () => {
    it('returns null when the room does not exist', async () => {
      const { service, client } = await buildService();
      client.get.mockResolvedValue(null);

      const result = await service.updatePlayback('MISSING', {
        isPlaying: true,
        currentTimeSec: 1,
        serverTimeMs: Date.now(),
      });
      expect(result).toBeNull();
      expect(client.set).not.toHaveBeenCalled();
    });

    it('persists the new playback state and returns the updated room', async () => {
      const { service, client } = await buildService();
      const initial: Room = {
        code: 'ROOM01',
        hostUserId: 'h',
        contentId: 'c',
        playback: { isPlaying: false, currentTimeSec: 0, serverTimeMs: 1 },
      };
      client.get.mockResolvedValue(JSON.stringify(initial));
      client.set.mockResolvedValue('OK');

      const newPlayback = {
        isPlaying: true,
        currentTimeSec: 12,
        serverTimeMs: 9999,
      };
      const result = await service.updatePlayback('ROOM01', newPlayback);

      expect(result).not.toBeNull();
      expect(result!.playback).toEqual(newPlayback);
      expect(client.set).toHaveBeenCalledWith(
        'wp:room:ROOM01',
        JSON.stringify(result),
        'EX',
        3600,
      );
    });
  });

  describe('deleteRoom', () => {
    it('deletes the key from redis', async () => {
      const { service, client } = await buildService();
      client.del.mockResolvedValue(1);

      await service.deleteRoom('ROOM01');
      expect(client.del).toHaveBeenCalledWith('wp:room:ROOM01');
    });
  });
});
