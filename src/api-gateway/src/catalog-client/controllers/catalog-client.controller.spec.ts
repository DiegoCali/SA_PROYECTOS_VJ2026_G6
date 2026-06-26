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

describe('CatalogClientController', () => {
  it('getGenres: éxito', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.getGenres.mockResolvedValue({ success: true });
    await expect(
      controller.getGenres('Bearer ' + buildToken(), { headers: {} } as never),
    ).resolves.toEqual({ success: true });
  });

  it('getGenres: lanza SERVICE_UNAVAILABLE si success=false', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.getGenres.mockResolvedValue({ success: false });
    await expect(
      controller.getGenres('Bearer ' + buildToken(), { headers: {} } as never),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('getFilters: delega en service', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.getFilters.mockResolvedValue({
      generos: ['A'],
      anios: [2020],
    });
    await expect(controller.getFilters()).resolves.toEqual({
      generos: ['A'],
      anios: [2020],
    });
  });

  it('searchContent: delega en service con query params', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.searchContent.mockResolvedValue({ success: true });
    await expect(
      controller.searchContent('foo', 'MOVIE', 'Accion', 2000, 2025),
    ).resolves.toEqual({ success: true });
  });

  it('getContentDetail: delega', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.getContentDetail.mockResolvedValue({ success: true });
    await expect(controller.getContentDetail('c1')).resolves.toEqual({
      success: true,
    });
  });

  it('checkParentalAccess: éxito', async () => {
    const { controller, catalogClientService, authClientService } =
      buildController();
    catalogClientService.getContentDetail.mockResolvedValue({
      success: true,
      data: { clasificacion_edad: 'PG-13' },
    });
    authClientService.checkParentalAccess.mockResolvedValue({
      success: true,
      allowed: true,
      requiresPin: false,
    });
    await expect(
      controller.checkParentalAccess(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        { pin: '1234' },
      ),
    ).resolves.toMatchObject({ success: true, allowed: true });
  });

  it('checkParentalAccess: NOT_FOUND si content no existe', async () => {
    const { controller, catalogClientService, authClientService } =
      buildController();
    catalogClientService.getContentDetail.mockResolvedValue({
      success: false,
    });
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

  it('checkParentalAccess: BAD_REQUEST si parental rechazado', async () => {
    const { controller, catalogClientService, authClientService } =
      buildController();
    catalogClientService.getContentDetail.mockResolvedValue({
      success: true,
      data: { clasificacion_edad: 'R' },
    });
    authClientService.checkParentalAccess.mockResolvedValue({
      success: false,
      errorMessage: 'PIN incorrecto',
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

  it('extractToken: bearer scheme', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.getGenres.mockResolvedValue({ success: true });
    await controller.getGenres('Bearer ' + buildToken(), { headers: {} } as never);
    expect(catalogClientService.getGenres).toHaveBeenCalled();
  });

  it('extractToken: cookie fallback', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.getGenres.mockResolvedValue({ success: true });
    const token = buildToken();
    await controller.getGenres('', {
      headers: { cookie: `qtv_session=${token}` },
    } as never);
    expect(catalogClientService.getGenres).toHaveBeenCalled();
  });

  it('extractToken: error si no hay token', async () => {
    const { controller } = buildController();
    await expect(
      controller.getGenres('', { headers: {} } as never),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('extractUserId: token válido', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.getGenres.mockResolvedValue({ success: true });
    const token = buildToken('user-xyz');
    await controller.getGenres('Bearer ' + token, { headers: {} } as never);
    expect(catalogClientService.getGenres).toHaveBeenCalled();
  });

  it('extractUserId: token inválido lanza 401', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.getGenres.mockResolvedValue({ success: true });
    await expect(
      controller.getGenres('Bearer not.a.jwt', { headers: {} } as never),
    ).rejects.toMatchObject({ status: 401 });
  });
});
