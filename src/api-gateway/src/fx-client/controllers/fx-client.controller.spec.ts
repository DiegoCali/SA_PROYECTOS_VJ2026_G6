import { HttpException } from '@nestjs/common';
import { FxClientController } from './fx-client.controller';

const buildController = () => {
  const fxClientService = {
    getExchangeRate: jest.fn(),
    getMultipleRates: jest.fn(),
    convertAmount: jest.fn(),
  };
  return {
    controller: new FxClientController(fxClientService as never),
    fxClientService,
  };
};

describe('FxClientController', () => {
  it('getExchangeRate: éxito y error 502', async () => {
    const { controller, fxClientService } = buildController();
    fxClientService.getExchangeRate.mockResolvedValue({ rate: 7.8 });
    await expect(
      controller.getExchangeRate('usd', 'gtq'),
    ).resolves.toEqual({ rate: 7.8 });

    fxClientService.getExchangeRate.mockRejectedValue(new Error('boom'));
    await expect(
      controller.getExchangeRate('usd', 'gtq'),
    ).rejects.toMatchObject({ status: 502 });
  });

  it('getMultipleRates: éxito', async () => {
    const { controller, fxClientService } = buildController();
    fxClientService.getMultipleRates.mockResolvedValue({ rates: {} });
    await expect(
      controller.getMultipleRates('usd', 'EUR,MXN'),
    ).resolves.toEqual({ rates: {} });
    expect(fxClientService.getMultipleRates).toHaveBeenCalledWith('usd', [
      'EUR',
      'MXN',
    ]);
  });

  it('getMultipleRates: error si falta targets', async () => {
    const { controller } = buildController();
    await expect(
      controller.getMultipleRates('usd', undefined as never),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('getMultipleRates: error si targets vacío', async () => {
    const { controller } = buildController();
    await expect(
      controller.getMultipleRates('usd', ',,,'),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('getMultipleRates: error de service lanza 502', async () => {
    const { controller, fxClientService } = buildController();
    fxClientService.getMultipleRates.mockRejectedValue(new Error('boom'));
    await expect(
      controller.getMultipleRates('usd', 'EUR'),
    ).rejects.toMatchObject({ status: 502 });
  });

  it('convertAmount: éxito', async () => {
    const { controller, fxClientService } = buildController();
    fxClientService.convertAmount.mockResolvedValue({ convertedAmount: 780 });
    await expect(
      controller.convertAmount('USD', 'GTQ', '100'),
    ).resolves.toEqual({ convertedAmount: 780 });
    expect(fxClientService.convertAmount).toHaveBeenCalledWith('USD', 'GTQ', 100);
  });

  it('convertAmount: error 400 si falta from o to', async () => {
    const { controller } = buildController();
    await expect(
      controller.convertAmount('', 'GTQ', '100'),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('convertAmount: error 400 si falta amount', async () => {
    const { controller } = buildController();
    await expect(
      controller.convertAmount('USD', 'GTQ', ''),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('convertAmount: error 400 si amount inválido', async () => {
    const { controller } = buildController();
    await expect(
      controller.convertAmount('USD', 'GTQ', 'abc'),
    ).rejects.toBeInstanceOf(HttpException);
    await expect(
      controller.convertAmount('USD', 'GTQ', '-5'),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('convertAmount: error de service lanza 502', async () => {
    const { controller, fxClientService } = buildController();
    fxClientService.convertAmount.mockRejectedValue(new Error('boom'));
    await expect(
      controller.convertAmount('USD', 'GTQ', '100'),
    ).rejects.toMatchObject({ status: 502 });
  });
});
