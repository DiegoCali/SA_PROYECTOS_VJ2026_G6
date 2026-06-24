import { ConfigService } from '@nestjs/config';
import { of, throwError } from 'rxjs';
import { CacheService } from '../fx/services/cache.service';
import { FxController } from '../fx/controllers/fx.controller';
import { FxService } from '../fx/services/fx.service';

const buildConfigService = () => ({
  get: jest.fn((key: string) => {
    const values: Record<string, unknown> = {
      'fxApi.baseUrl': 'https://fx.example.com/latest',
      'fxApi.timeout': 1500,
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

describe('fx-service', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  describe('CacheService', () => {
    const buildService = () => {
      const service = new CacheService(buildConfigService());
      const client = {
        hget: jest.fn(),
        pipeline: jest.fn(),
        disconnect: jest.fn(),
        on: jest.fn(),
      };

      const pipe = {
        hset: jest.fn().mockReturnThis(),
        expire: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(undefined),
      };

      client.pipeline.mockReturnValue(pipe);
      (service as never).client = client;

      return { service, client, pipe };
    };

    it('lee entradas cacheadas y marca el resultado', async () => {
      const { service, client } = buildService();
      client.hget.mockResolvedValue(JSON.stringify({ base: 'USD', target: 'GTQ', rate: 7.8, ts: 123 }));

      await expect(service.lookup('usd', 'gtq')).resolves.toEqual({
        base: 'USD',
        target: 'GTQ',
        rate: 7.8,
        ts: 123,
        cached: true,
        isBackup: false,
      });
    });

    it('almacena tasas en cache principal y respaldo', async () => {
      const { service, client, pipe } = buildService();

      await expect(service.store('USD', 'GTQ', 7.8, 123)).resolves.toBe(true);
      expect(client.pipeline).toHaveBeenCalledTimes(1);
      expect(pipe.hset).toHaveBeenCalledTimes(2);
      expect(pipe.expire).toHaveBeenCalledTimes(2);
    });

    it('consulta varias tasas con fallback a backup cuando faltan datos', async () => {
      const { service, client } = buildService();
      client.hget.mockResolvedValueOnce(JSON.stringify({ base: 'USD', target: 'GTQ', rate: 7.8, ts: 123 }));
      client.hget.mockResolvedValueOnce(null);
      client.hget.mockResolvedValueOnce(JSON.stringify({ base: 'USD', target: 'EUR', rate: 0.9, ts: 456 }));

      await expect(service.lookupBatch('USD', ['GTQ', 'EUR'])).resolves.toEqual({
        found: {
          GTQ: { base: 'USD', target: 'GTQ', rate: 7.8, ts: 123, cached: true, isBackup: false },
        },
        missing: ['EUR'],
      });
    });
  });

  describe('FxService', () => {
    const buildService = () => {
      const cacheService = {
        lookup: jest.fn(),
        store: jest.fn().mockResolvedValue(true),
        lookupBackup: jest.fn().mockResolvedValue(null),
        lookupBatch: jest.fn(),
        storeBatch: jest.fn().mockResolvedValue(true),
        lookupBackupBatch: jest.fn().mockResolvedValue({}),
      };
      const httpService = {
        get: jest.fn(),
      };

      const service = new FxService(buildConfigService(), httpService as never, cacheService as never);
      return { service, cacheService, httpService };
    };

    it('devuelve una tasa cacheada si existe', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue({ rate: 7.8, ts: 123, cached: true, isBackup: false });

      await expect(service.convert('usd', 'gtq')).resolves.toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        rate: 7.8,
        timestamp: 123,
        fromCache: true,
        isFallback: false,
      });
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('consulta API y almacena la tasa cuando no hay cache', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue(null);
      httpService.get.mockReturnValue(
        of({
          data: {
            result: 'success',
            rates: { GTQ: 7.8 },
            time_last_update_unix: 123,
          },
        }),
      );

      await expect(service.convert('usd', 'gtq')).resolves.toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        rate: 7.8,
        timestamp: 123,
        fromCache: false,
        isFallback: false,
      });
      expect(cacheService.store).toHaveBeenCalledWith('USD', 'GTQ', 7.8, 123);
    });

    it('usa respaldo cuando la API falla', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue(null);
      cacheService.lookupBackup.mockResolvedValue({ rate: 7.5, ts: 100, cached: true, isBackup: true });
      httpService.get.mockReturnValue(throwError(() => new Error('API down')));

      await expect(service.convert('usd', 'gtq')).resolves.toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        rate: 7.5,
        timestamp: 100,
        fromCache: true,
        isFallback: true,
      });
    });

    it('rechaza montos invalidos en convertAmount', async () => {
      const { service } = buildService();

      await expect(service.convertAmount('usd', 'gtq', 0)).rejects.toThrow('El monto debe ser mayor a 0');
    });
  });

  describe('FxController', () => {
    const buildController = () => {
      const fxService = {
        convert: jest.fn().mockResolvedValue({
          fromCurrency: 'USD',
          toCurrency: 'GTQ',
          rate: 7.8,
          timestamp: 123,
          fromCache: false,
          isFallback: false,
        }),
        convertMany: jest.fn().mockResolvedValue({
          baseCurrency: 'USD',
          rates: { GTQ: 7.8 },
          timestamp: 123,
          fromCache: false,
          isFallback: false,
        }),
        convertAmount: jest.fn().mockResolvedValue({
          fromCurrency: 'USD',
          toCurrency: 'GTQ',
          originalAmount: 10,
          convertedAmount: 78,
          rate: 7.8,
          timestamp: 123,
          fromCache: false,
          isFallback: false,
        }),
      };

      return {
        controller: new FxController(fxService as never),
        fxService,
      };
    };

    it('mapea el resultado de getExchangeRate', async () => {
      const { controller } = buildController();

      await expect(controller.getExchangeRate({ fromCurrency: 'usd', toCurrency: 'gtq' })).resolves.toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        rate: 7.8,
        timestamp: 123,
        fromCache: false,
        isFallback: false,
      });
    });

    it('valida amount en convertAmount', async () => {
      const { controller } = buildController();

      await expect(controller.convertAmount({ fromCurrency: 'usd', toCurrency: 'gtq', amount: 0 })).rejects.toThrow(
        'Se requiere amount mayor a 0',
      );
    });
  });
});