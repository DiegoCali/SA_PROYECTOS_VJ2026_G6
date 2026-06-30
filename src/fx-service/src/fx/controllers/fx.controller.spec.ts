import { FxController } from './fx.controller';

describe('FxController', () => {
  const buildService = () => ({
    convert: jest.fn(),
    convertMany: jest.fn(),
    convertAmount: jest.fn(),
  });

  const buildController = () => {
    const fxService = buildService();
    const controller = new FxController(fxService as never);
    return { controller, fxService };
  };

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getExchangeRate', () => {
    it('uppercases currencies, calls service, and maps response', async () => {
      const { controller, fxService } = buildController();
      fxService.convert.mockResolvedValue({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        rate: 7.85,
        timestamp: 1700,
        fromCache: false,
        isFallback: false,
      });

      const result = await controller.getExchangeRate({
        fromCurrency: 'usd',
        toCurrency: 'gtq',
      });
      expect(fxService.convert).toHaveBeenCalledWith('USD', 'GTQ');
      expect(result).toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        rate: 7.85,
        timestamp: 1700,
        fromCache: false,
        isFallback: false,
      });
    });

    it('throws when fromCurrency is missing', async () => {
      const { controller, fxService } = buildController();
      await expect(
        controller.getExchangeRate({ fromCurrency: '', toCurrency: 'GTQ' }),
      ).rejects.toThrow('Se requieren from_currency y to_currency');
      expect(fxService.convert).not.toHaveBeenCalled();
    });

    it('throws when toCurrency is missing', async () => {
      const { controller } = buildController();
      await expect(
        controller.getExchangeRate({ fromCurrency: 'USD', toCurrency: '' }),
      ).rejects.toThrow('Se requieren from_currency y to_currency');
    });

    it('throws when both currencies are missing', async () => {
      const { controller } = buildController();
      await expect(
        controller.getExchangeRate({ fromCurrency: undefined as never, toCurrency: undefined as never }),
      ).rejects.toThrow('Se requieren from_currency y to_currency');
    });

    it('forwards fromCache and isFallback flags', async () => {
      const { controller, fxService } = buildController();
      fxService.convert.mockResolvedValue({
        fromCurrency: 'USD',
        toCurrency: 'EUR',
        rate: 0.9,
        timestamp: 1,
        fromCache: true,
        isFallback: true,
      });

      const result = await controller.getExchangeRate({
        fromCurrency: 'USD',
        toCurrency: 'EUR',
      });
      expect(result.fromCache).toBe(true);
      expect(result.isFallback).toBe(true);
    });
  });

  describe('getMultipleRates', () => {
    it('uppercases base and target currencies and returns mapped result', async () => {
      const { controller, fxService } = buildController();
      fxService.convertMany.mockResolvedValue({
        baseCurrency: 'USD',
        rates: { GTQ: 7.85, EUR: 0.9 },
        timestamp: 1700,
        fromCache: false,
        isFallback: false,
      });

      const result = await controller.getMultipleRates({
        baseCurrency: 'usd',
        targetCurrencies: ['gtq', 'eur'],
      });
      expect(fxService.convertMany).toHaveBeenCalledWith('USD', ['GTQ', 'EUR']);
      expect(result).toEqual({
        baseCurrency: 'USD',
        rates: { GTQ: 7.85, EUR: 0.9 },
        timestamp: 1700,
        fromCache: false,
        isFallback: false,
      });
    });

    it('throws when baseCurrency is missing', async () => {
      const { controller, fxService } = buildController();
      await expect(
        controller.getMultipleRates({ baseCurrency: '', targetCurrencies: ['GTQ'] }),
      ).rejects.toThrow('Se requieren base_currency y al menos una target');
      expect(fxService.convertMany).not.toHaveBeenCalled();
    });

    it('throws when targetCurrencies is empty', async () => {
      const { controller } = buildController();
      await expect(
        controller.getMultipleRates({ baseCurrency: 'USD', targetCurrencies: [] }),
      ).rejects.toThrow('Se requieren base_currency y al menos una target');
    });

    it('throws when targetCurrencies is undefined', async () => {
      const { controller } = buildController();
      await expect(
        controller.getMultipleRates({
          baseCurrency: 'USD',
          targetCurrencies: undefined as never,
        }),
      ).rejects.toThrow('Se requieren base_currency y al menos una target');
    });
  });

  describe('convertAmount', () => {
    it('uppercases currencies, validates amount, and maps response', async () => {
      const { controller, fxService } = buildController();
      fxService.convertAmount.mockResolvedValue({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        originalAmount: 10,
        convertedAmount: 78.5,
        rate: 7.85,
        timestamp: 1700,
        fromCache: false,
        isFallback: false,
      });

      const result = await controller.convertAmount({
        fromCurrency: 'usd',
        toCurrency: 'gtq',
        amount: 10,
      });
      expect(fxService.convertAmount).toHaveBeenCalledWith('USD', 'GTQ', 10);
      expect(result).toEqual({
        fromCurrency: 'USD',
        toCurrency: 'GTQ',
        originalAmount: 10,
        convertedAmount: 78.5,
        rate: 7.85,
        timestamp: 1700,
        fromCache: false,
        isFallback: false,
      });
    });

    it('throws when fromCurrency is missing', async () => {
      const { controller, fxService } = buildController();
      await expect(
        controller.convertAmount({ fromCurrency: '', toCurrency: 'GTQ', amount: 10 }),
      ).rejects.toThrow('Se requieren from_currency y to_currency');
      expect(fxService.convertAmount).not.toHaveBeenCalled();
    });

    it('throws when toCurrency is missing', async () => {
      const { controller } = buildController();
      await expect(
        controller.convertAmount({ fromCurrency: 'USD', toCurrency: '', amount: 10 }),
      ).rejects.toThrow('Se requieren from_currency y to_currency');
    });

    it('throws when amount is 0', async () => {
      const { controller } = buildController();
      await expect(
        controller.convertAmount({ fromCurrency: 'USD', toCurrency: 'GTQ', amount: 0 }),
      ).rejects.toThrow('Se requiere amount mayor a 0');
    });

    it('throws when amount is negative', async () => {
      const { controller } = buildController();
      await expect(
        controller.convertAmount({ fromCurrency: 'USD', toCurrency: 'GTQ', amount: -1 }),
      ).rejects.toThrow('Se requiere amount mayor a 0');
    });

    it('throws when amount is missing', async () => {
      const { controller } = buildController();
      await expect(
        controller.convertAmount({
          fromCurrency: 'USD',
          toCurrency: 'GTQ',
          amount: undefined as never,
        }),
      ).rejects.toThrow('Se requiere amount mayor a 0');
    });
  });
});
