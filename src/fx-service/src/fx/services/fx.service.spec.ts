import { ConfigService } from '@nestjs/config';
import { of, throwError } from 'rxjs';
import { FxService } from './fx.service';

const buildConfigService = () =>
  ({
    get: jest.fn((key: string) => {
      const values: Record<string, unknown> = {
        'fxApi.baseUrl': 'https://fx.example.com/latest',
        'fxApi.timeout': 1500,
      };
      return values[key];
    }),
  }) as unknown as ConfigService;

const buildCacheService = () => ({
  lookup: jest.fn(),
  store: jest.fn().mockResolvedValue(true),
  lookupBackup: jest.fn().mockResolvedValue(null),
  lookupBatch: jest.fn(),
  storeBatch: jest.fn().mockResolvedValue(true),
  lookupBackupBatch: jest.fn().mockResolvedValue({}),
});

const buildHttpService = () => ({ get: jest.fn() });

const buildService = () => {
  const cacheService = buildCacheService();
  const httpService = buildHttpService();
  const service = new FxService(
    buildConfigService(),
    httpService as never,
    cacheService as never,
  );
  return { service, cacheService, httpService };
};

const apiSuccess = (rates: Record<string, number>, ts = 1700000000) =>
  of({ data: { result: 'success', rates, time_last_update_unix: ts } });

describe('FxService', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('convert', () => {
    it('returns formatted rate from cache without hitting the API', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue({
        base: 'USD',
        target: 'GTQ',
        rate: 7.8,
        ts: 123,
        cached: true,
        isBackup: false,
      });

      const result = await service.convert('usd', 'gtq');
      expect(result).toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        rate: 7.8,
        timestamp: 123,
        fromCache: true,
        isFallback: false,
      });
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('fetches rate from API and stores it when cache is empty', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue(null);
      httpService.get.mockReturnValue(apiSuccess({ GTQ: 7.85, EUR: 0.9 }, 1700));

      const result = await service.convert('usd', 'gtq');
      expect(result).toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        rate: 7.85,
        timestamp: 1700,
        fromCache: false,
        isFallback: false,
      });
      expect(httpService.get).toHaveBeenCalledWith('https://fx.example.com/latest/USD', {
        timeout: 1500,
      });
      expect(cacheService.store).toHaveBeenCalledWith('USD', 'GTQ', 7.85, 1700);
    });

    it('falls back to backup when API throws and backup is available', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue(null);
      cacheService.lookupBackup.mockResolvedValue({
        base: 'USD',
        target: 'GTQ',
        rate: 7.5,
        ts: 100,
        cached: true,
        isBackup: true,
      });
      httpService.get.mockReturnValue(throwError(() => new Error('API down')));

      const result = await service.convert('USD', 'GTQ');
      expect(result).toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        rate: 7.5,
        timestamp: 100,
        fromCache: true,
        isFallback: true,
      });
    });

    it('throws when API fails and no backup is available', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue(null);
      cacheService.lookupBackup.mockResolvedValue(null);
      httpService.get.mockReturnValue(throwError(() => new Error('API down')));

      await expect(service.convert('USD', 'GTQ')).rejects.toThrow(
        'Sin tasa disponible para USD->GTQ',
      );
    });

    it('throws when API responds with non-success result', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue(null);
      cacheService.lookupBackup.mockResolvedValue(null);
      httpService.get.mockReturnValue(
        of({ data: { result: 'error', 'error-type': 'invalid_key' } }),
      );

      await expect(service.convert('USD', 'GTQ')).rejects.toThrow(
        'Sin tasa disponible para USD->GTQ',
      );
    });

    it('throws when API result has no error-type on failure', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue(null);
      cacheService.lookupBackup.mockResolvedValue(null);
      httpService.get.mockReturnValue(of({ data: { result: 'error' } }));

      await expect(service.convert('USD', 'GTQ')).rejects.toThrow('Sin tasa disponible');
    });

    it('uses fallback timestamp when API response omits it', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue(null);
      httpService.get.mockReturnValue(
        of({ data: { result: 'success', rates: { GTQ: 7.5 } } }),
      );

      const result = await service.convert('USD', 'GTQ');
      expect(typeof result.timestamp).toBe('number');
      expect(result.rate).toBe(7.5);
    });

    it('falls back to backup when target currency is missing from API response', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookup.mockResolvedValue(null);
      cacheService.lookupBackup.mockResolvedValue({
        base: 'USD',
        target: 'GTQ',
        rate: 7.4,
        ts: 99,
        cached: true,
        isBackup: true,
      });
      httpService.get.mockReturnValue(apiSuccess({ EUR: 0.9 }));

      const result = await service.convert('USD', 'GTQ');
      expect(result.rate).toBe(7.4);
      expect(result.isFallback).toBe(true);
    });
  });

  describe('convertMany', () => {
    it('returns all rates from cache when none are missing', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookupBatch.mockResolvedValue({
        found: {
          GTQ: { base: 'USD', target: 'GTQ', rate: 7.8, ts: 100, cached: true, isBackup: false },
          EUR: { base: 'USD', target: 'EUR', rate: 0.9, ts: 200, cached: true, isBackup: false },
        },
        missing: [],
      });

      const result = await service.convertMany('usd', ['gtq', 'eur']);
      expect(result).toEqual({
        baseCurrency: 'USD',
        rates: { GTQ: 7.8, EUR: 0.9 },
        timestamp: 200,
        fromCache: true,
        isFallback: false,
      });
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('falls through to API for missing targets and stores them', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookupBatch.mockResolvedValue({
        found: {
          GTQ: { base: 'USD', target: 'GTQ', rate: 7.8, ts: 100, cached: true, isBackup: false },
        },
        missing: ['EUR'],
      });
      httpService.get.mockReturnValue(apiSuccess({ EUR: 0.91, JPY: 150 }, 1700));

      const result = await service.convertMany('USD', ['GTQ', 'EUR']);
      expect(result).toEqual({
        baseCurrency: 'USD',
        rates: { EUR: 0.91 },
        timestamp: 1700,
        fromCache: false,
        isFallback: false,
      });
      expect(cacheService.storeBatch).toHaveBeenCalledWith(
        'USD',
        { EUR: 0.91 },
        1700,
      );
    });

    it('throws when none of the requested currencies are in the API response', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookupBatch.mockResolvedValue({
        found: {},
        missing: ['XXX'],
      });
      cacheService.lookupBackupBatch.mockResolvedValue({});
      httpService.get.mockReturnValue(apiSuccess({ EUR: 0.9 }));

      await expect(service.convertMany('USD', ['XXX'])).rejects.toThrow();
    });

    it('returns backup rates when API fails and backup has data', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookupBatch.mockResolvedValue({
        found: {},
        missing: ['GTQ', 'EUR'],
      });
      cacheService.lookupBackupBatch.mockResolvedValue({
        GTQ: { base: 'USD', target: 'GTQ', rate: 7.1, ts: 50, cached: true, isBackup: true },
        EUR: { base: 'USD', target: 'EUR', rate: 0.85, ts: 75, cached: true, isBackup: true },
      });
      httpService.get.mockReturnValue(throwError(() => new Error('API down')));

      const result = await service.convertMany('USD', ['GTQ', 'EUR']);
      expect(result).toEqual({
        baseCurrency: 'USD',
        rates: { GTQ: 7.1, EUR: 0.85 },
        timestamp: 75,
        fromCache: true,
        isFallback: true,
      });
    });

    it('rethrows original error when API fails and no backup exists', async () => {
      const { service, cacheService, httpService } = buildService();
      cacheService.lookupBatch.mockResolvedValue({
        found: {},
        missing: ['GTQ'],
      });
      cacheService.lookupBackupBatch.mockResolvedValue({});
      httpService.get.mockReturnValue(throwError(() => new Error('API down')));

      await expect(service.convertMany('USD', ['GTQ'])).rejects.toThrow('API down');
    });
  });

  describe('convertAmount', () => {
    it('rejects non-positive amounts before calling the API', async () => {
      const { service, cacheService } = buildService();

      await expect(service.convertAmount('USD', 'GTQ', 0)).rejects.toThrow(
        'El monto debe ser mayor a 0',
      );
      await expect(service.convertAmount('USD', 'GTQ', -5)).rejects.toThrow(
        'El monto debe ser mayor a 0',
      );
      expect(cacheService.lookup).not.toHaveBeenCalled();
    });

    it('multiplies rate by amount and returns converted result', async () => {
      const { service, cacheService } = buildService();
      cacheService.lookup.mockResolvedValue({
        base: 'USD',
        target: 'GTQ',
        rate: 7.8,
        ts: 123,
        cached: true,
        isBackup: false,
      });

      const result = await service.convertAmount('USD', 'GTQ', 10);
      expect(result).toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        originalAmount: 10,
        convertedAmount: 78,
        rate: 7.8,
        timestamp: 123,
        fromCache: true,
        isFallback: false,
      });
    });
  });
});
