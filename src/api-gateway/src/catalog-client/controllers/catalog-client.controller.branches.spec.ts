import { HttpException } from '@nestjs/common';
import { CatalogClientController } from './catalog-client.controller';

const buildToken = (sub = 'u-1', activeProfileId = 'p-1') =>
  'header.' +
  Buffer.from(JSON.stringify({ sub, activeProfileId })).toString('base64url') +
  '.sig';

const buildController = () => {
  const catalogClientService = {
    getGenres: jest.fn(),
    getFilters: jest.fn(),
    searchContent: jest.fn(),
    getContentDetail: jest.fn(),
    checkParentalAccess: jest.fn(),
  };
  const authClientService = { checkParentalAccess: jest.fn() };
  return {
    controller: new CatalogClientController(
      catalogClientService as never,
      authClientService as never,
    ),
    catalogClientService,
    authClientService,
  };
};

describe('CatalogClientController — branches', () => {
  it('parseCookies: ignora entries sin "=" y parsea siguientes', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.getGenres.mockResolvedValue({ success: true });
    const token = buildToken();
    await controller.getGenres('', {
      headers: { cookie: `noequals; qtv_session=${token}` },
    } as never);
    expect(catalogClientService.getGenres).toHaveBeenCalled();
  });

  it('extractBearerToken: 401 cuando scheme NO es Bearer', async () => {
    const { controller } = buildController();
    await expect(
      controller.getGenres('Basic abc', { headers: {} } as never),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('extractBearerToken: 401 cuando Bearer sin token', async () => {
    const { controller } = buildController();
    await expect(
      controller.getGenres('Bearer', { headers: {} } as never),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('checkParentalAccess: 404 si success=false sin data', async () => {
    const { controller, catalogClientService, authClientService } =
      buildController();
    catalogClientService.getContentDetail.mockResolvedValue({ success: false });
    await expect(
      controller.checkParentalAccess(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        {},
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(authClientService.checkParentalAccess).not.toHaveBeenCalled();
  });

  it('checkParentalAccess: BAD_REQUEST si parental rejected sin errorMessage', async () => {
    const { controller, catalogClientService, authClientService } =
      buildController();
    catalogClientService.getContentDetail.mockResolvedValue({
      success: true,
      data: { clasificacion_edad: 'R' },
    });
    authClientService.checkParentalAccess.mockResolvedValue({
      success: false,
    });
    await expect(
      controller.checkParentalAccess(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        { pin: '0000' },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('checkParentalAccess: usa default "" para contentRating si undefined', async () => {
    const { controller, catalogClientService, authClientService } =
      buildController();
    catalogClientService.getContentDetail.mockResolvedValue({
      success: true,
      data: {},
    });
    authClientService.checkParentalAccess.mockResolvedValue({
      success: true,
    });
    await controller.checkParentalAccess(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      'c1',
      { pin: '0000' },
    );
    expect(authClientService.checkParentalAccess).toHaveBeenCalledWith(
      expect.anything(),
      '',
      '0000',
    );
  });
});
