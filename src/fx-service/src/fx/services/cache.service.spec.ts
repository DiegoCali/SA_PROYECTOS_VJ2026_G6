jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => {
    const pipe = {
      hset: jest.fn().mockReturnThis(),
      expire: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(undefined),
    };
    return {
      hget: jest.fn(),
      pipeline: jest.fn().mockReturnValue(pipe),
      disconnect: jest.fn(),
      on: jest.fn(),
      __pipe: pipe,
    };
  });
});

import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { CacheService } from './cache.service';
import { CacheLookupResult } from '../entities/cache-entry.interface';

const buildConfigService = () =>
  ({
    get: jest.fn((key: string) => {
      const values: Record<string, unknown> = {
        'cache.ttl': 60,
        'cache.fallbackTtl': 600,
        'redis.host': 'localhost',
        'redis.port': 6379,
        'redis.db': 0,
        'redis.password': '',
      };
      return values[key];
    }),
  }) as unknown as ConfigService;

interface MockClient {
  hget: jest.Mock;
  pipeline: jest.Mock;
  disconnect: jest.Mock;
  on: jest.Mock;
  __pipe: {
    hset: jest.Mock;
    expire: jest.Mock;
    exec: jest.Mock;
  };
}

const asMockClient = (instance: unknown): MockClient => instance as MockClient;

const buildService = (): { service: CacheService; client: MockClient; pipe: MockClient['__pipe'] } => {
  const service = new CacheService(buildConfigService());
  service.onModuleInit();
  const instance = (Redis as unknown as jest.Mock).mock.results[
    (Redis as unknown as jest.Mock).mock.results.length - 1
  ].value as unknown;
  const client = asMockClient(instance);
  (service as unknown as { client: unknown }).client = client;
  return { service, client, pipe: client.__pipe };
};

describe('CacheService', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('lifecycle', () => {
    it('connects to Redis and registers handlers in onModuleInit', () => {
      const { service, client } = buildService();
      const config = buildConfigService();
      (service as unknown as { configService: unknown }).configService = config;

      service.onModuleInit();

      expect(client.on).toHaveBeenCalledWith('connect', expect.any(Function));
      expect(client.on).toHaveBeenCalledWith('error', expect.any(Function));

      const connectHandler = client.on.mock.calls.find(([evt]) => evt === 'connect')?.[1] as () => void;
      const errorHandler = client.on.mock.calls.find(([evt]) => evt === 'error')?.[1] as (e: Error) => void;
      expect(connectHandler).toBeDefined();
      expect(errorHandler).toBeDefined();
      expect(() => connectHandler()).not.toThrow();
      expect(() => errorHandler(new Error('boom'))).not.toThrow();
    });

    it('disconnects the client on module destroy', () => {
      const { service, client } = buildService();
      service.onModuleDestroy();
      expect(client.disconnect).toHaveBeenCalled();
    });

    it('does not throw if disconnecting when no client was created', () => {
      const config = buildConfigService();
      const service = new CacheService(config);
      expect(() => service.onModuleDestroy()).not.toThrow();
    });
  });

  describe('lookup', () => {
    it('returns parsed entry on cache hit', async () => {
      const { service, client } = buildService();
      const stored = JSON.stringify({ base: 'USD', target: 'GTQ', rate: 7.8, ts: 100 });
      client.hget.mockResolvedValue(stored);

      const result = await service.lookup('USD', 'GTQ');
      expect(result).toEqual<CacheLookupResult>({
        base: 'USD',
        target: 'GTQ',
        rate: 7.8,
        ts: 100,
        cached: true,
        isBackup: false,
      });
      expect(client.hget).toHaveBeenCalledWith('rates:USD', 'GTQ');
    });

    it('returns null on cache miss', async () => {
      const { service, client } = buildService();
      client.hget.mockResolvedValue(null);

      await expect(service.lookup('USD', 'EUR')).resolves.toBeNull();
    });

    it('returns null and logs error when redis throws', async () => {
      const { service, client } = buildService();
      client.hget.mockRejectedValue(new Error('redis down'));

      await expect(service.lookup('USD', 'EUR')).resolves.toBeNull();
    });
  });

  describe('lookupBackup', () => {
    it('returns parsed backup entry with isBackup=true on hit', async () => {
      const { service, client } = buildService();
      const stored = JSON.stringify({ base: 'USD', target: 'GTQ', rate: 7.5, ts: 200 });
      client.hget.mockResolvedValue(stored);

      const result = await service.lookupBackup('USD', 'GTQ');
      expect(result).toEqual<CacheLookupResult>({
        base: 'USD',
        target: 'GTQ',
        rate: 7.5,
        ts: 200,
        cached: true,
        isBackup: true,
      });
      expect(client.hget).toHaveBeenCalledWith('backup:USD', 'GTQ');
    });

    it('returns null when backup missing', async () => {
      const { service, client } = buildService();
      client.hget.mockResolvedValue(null);

      await expect(service.lookupBackup('USD', 'EUR')).resolves.toBeNull();
    });

    it('returns null when redis errors', async () => {
      const { service, client } = buildService();
      client.hget.mockRejectedValue(new Error('boom'));

      await expect(service.lookupBackup('USD', 'EUR')).resolves.toBeNull();
    });
  });

  describe('lookupBatch', () => {
    it('returns found and missing entries', async () => {
      const { service, client } = buildService();
      client.hget
        .mockResolvedValueOnce(JSON.stringify({ base: 'USD', target: 'GTQ', rate: 7.8, ts: 1 }))
        .mockResolvedValueOnce(JSON.stringify({ base: 'USD', target: 'EUR', rate: 0.9, ts: 2 }));

      const result = await service.lookupBatch('USD', ['GTQ', 'EUR']);
      expect(result.found.GTQ.rate).toBe(7.8);
      expect(result.found.EUR.rate).toBe(0.9);
      expect(result.missing).toEqual([]);
    });

    it('lists missing targets', async () => {
      const { service, client } = buildService();
      client.hget.mockResolvedValue(null);

      const result = await service.lookupBatch('USD', ['AAA', 'BBB']);
      expect(result.found).toEqual({});
      expect(result.missing).toEqual(['AAA', 'BBB']);
    });
  });

  describe('lookupBackupBatch', () => {
    it('returns only entries present in backup', async () => {
      const { service, client } = buildService();
      client.hget
        .mockResolvedValueOnce(JSON.stringify({ base: 'USD', target: 'GTQ', rate: 7.5, ts: 5 }))
        .mockResolvedValueOnce(null);

      const result = await service.lookupBackupBatch('USD', ['GTQ', 'EUR']);
      expect(Object.keys(result)).toEqual(['GTQ']);
    });

    it('returns empty object when nothing found', async () => {
      const { service, client } = buildService();
      client.hget.mockResolvedValue(null);

      const result = await service.lookupBackupBatch('USD', ['AAA']);
      expect(result).toEqual({});
    });
  });

  describe('store', () => {
    it('writes to both prefix and backup hashes with expire', async () => {
      const { service, client, pipe } = buildService();

      await expect(service.store('USD', 'GTQ', 7.8, 100)).resolves.toBe(true);
      expect(client.pipeline).toHaveBeenCalled();
      expect(pipe.hset).toHaveBeenCalledWith('rates:USD', 'GTQ', expect.any(String));
      expect(pipe.hset).toHaveBeenCalledWith('backup:USD', 'GTQ', expect.any(String));
      expect(pipe.expire).toHaveBeenCalledWith('rates:USD', 60);
      expect(pipe.expire).toHaveBeenCalledWith('backup:USD', 600);
      expect(pipe.exec).toHaveBeenCalled();
    });

    it('returns false on redis pipeline error', async () => {
      const { service, pipe } = buildService();
      pipe.exec.mockRejectedValue(new Error('write fail'));

      await expect(service.store('USD', 'GTQ', 7.8, 100)).resolves.toBe(false);
    });
  });

  describe('storeBatch', () => {
    it('stores each rate and sets expiry on both keys', async () => {
      const { service, client, pipe } = buildService();

      await expect(
        service.storeBatch('USD', { GTQ: 7.8, EUR: 0.9 }, 999),
      ).resolves.toBe(true);
      expect(client.pipeline).toHaveBeenCalled();
      expect(pipe.hset).toHaveBeenCalledTimes(4);
      expect(pipe.expire).toHaveBeenCalledWith('rates:USD', 60);
      expect(pipe.expire).toHaveBeenCalledWith('backup:USD', 600);
    });

    it('returns false when pipeline errors', async () => {
      const { service, pipe } = buildService();
      pipe.exec.mockRejectedValue(new Error('write fail'));

      await expect(service.storeBatch('USD', { GTQ: 7.8 }, 1)).resolves.toBe(false);
    });

    it('handles an empty rates map gracefully', async () => {
      const { service, client, pipe } = buildService();

      await expect(service.storeBatch('USD', {}, 1)).resolves.toBe(true);
      expect(client.pipeline).toHaveBeenCalled();
      expect(pipe.hset).not.toHaveBeenCalled();
      expect(pipe.expire).toHaveBeenCalledTimes(2);
    });
  });
});
