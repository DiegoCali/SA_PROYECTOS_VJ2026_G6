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

describe('FxClientController — branches', () => {
  it('getMultipleRates: error 400 si list de targets queda vacía después de filtrar', async () => {
    const { controller } = buildController();
    await expect(
      controller.getMultipleRates('usd', '   '),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('getExchangeRate: 502 con mensaje del error', async () => {
    const { controller, fxClientService } = buildController();
    fxClientService.getExchangeRate.mockRejectedValue(new Error('upstream'));
    await expect(
      controller.getExchangeRate('usd', 'gtq'),
    ).rejects.toMatchObject({ status: 502 });
  });
});
