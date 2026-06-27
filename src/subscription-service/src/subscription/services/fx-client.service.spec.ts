import { ConfigService } from '@nestjs/config';
import { FxClientService } from './fx-client.service';
import { of, throwError } from 'rxjs';

describe('FxClientService', () => {
  const buildClient = (response: unknown) => {
    const convertAmount = jest.fn(() => of(response));
    return {
      getService: jest.fn().mockReturnValue({ convertAmount }),
      _convertAmount: convertAmount,
    } as never;
  };

  const buildConfig = (overrides: Record<string, unknown> = {}) =>
    ({
      get: jest.fn((key: string) => {
        if (key === 'fxService.enabled') return overrides['fxService.enabled'] ?? true;
        return undefined;
      }),
    }) as unknown as ConfigService;

  it('onModuleInit obtiene el servicio gRPC FXService', () => {
    const client = buildClient({});
    const service = new FxClientService(client, buildConfig());
    service.onModuleInit();
    expect((client as unknown as { getService: jest.Mock }).getService).toHaveBeenCalledWith('FXService');
  });

  it('convertAmount devuelve fallback cuando fxService está deshabilitado', async () => {
    const client = buildClient({});
    const service = new FxClientService(client, buildConfig({ 'fxService.enabled': false }));

    const result = await service.convertAmount('USD', 'EUR', 100);

    expect(result).toEqual({ convertedAmount: 100, rate: 1, isFallback: true, fromCache: false });
  });

  it('convertAmount devuelve fallback si el servicio no fue inicializado', async () => {
    const client = buildClient({});
    const service = new FxClientService(client, buildConfig());

    const result = await service.convertAmount('USD', 'EUR', 50);

    expect(result).toEqual({ convertedAmount: 50, rate: 1, isFallback: true, fromCache: false });
  });

  it('convertAmount mapea correctamente la respuesta exitosa', async () => {
    const client = buildClient({
      fromCurrency: 'USD',
      toCurrency: 'EUR',
      originalAmount: 100,
      convertedAmount: 92,
      rate: 0.92,
      timestamp: 1700000000,
      fromCache: true,
      isFallback: false,
    });
    const service = new FxClientService(client, buildConfig());
    service.onModuleInit();

    const result = await service.convertAmount('USD', 'EUR', 100);

    expect(result).toEqual({
      convertedAmount: 92,
      rate: 0.92,
      isFallback: false,
      fromCache: true,
    });
  });

  it('convertAmount normaliza currencies a mayúsculas', async () => {
    const convertAmount = jest.fn(() =>
      of({
        convertedAmount: 90,
        rate: 0.9,
        isFallback: false,
        fromCache: false,
      }),
    );
    const client = {
      getService: jest.fn().mockReturnValue({ convertAmount }),
    } as never;
    const service = new FxClientService(client, buildConfig());
    service.onModuleInit();

    await service.convertAmount('usd', 'eur', 100);

    expect(convertAmount).toHaveBeenCalledWith({
      fromCurrency: 'USD',
      toCurrency: 'EUR',
      amount: 100,
    });
  });

  it('convertAmount devuelve fallback cuando el gRPC lanza error', async () => {
    const client = {
      getService: jest.fn().mockReturnValue({
        convertAmount: jest.fn(() => throwError(() => new Error('grpc down'))),
      }),
    } as never;
    const service = new FxClientService(client, buildConfig());
    service.onModuleInit();

    const result = await service.convertAmount('USD', 'EUR', 100);

    expect(result).toEqual({ convertedAmount: 100, rate: 1, isFallback: true, fromCache: false });
  });
});
