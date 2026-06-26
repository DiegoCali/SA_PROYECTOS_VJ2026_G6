import { HttpException } from '@nestjs/common';
import { AuthClientController } from './auth-client.controller';

const buildToken = (sub = 'u-1', activeProfileId = 'p-1') =>
  'header.' +
  Buffer.from(JSON.stringify({ sub, activeProfileId })).toString('base64url') +
  '.sig';

const buildService = () => {
  const authClientService = {
    registerUser: jest.fn(),
    login: jest.fn(),
    logout: jest.fn(),
    validateToken: jest.fn(),
    updateCredentials: jest.fn(),
    listProfiles: jest.fn(),
    createProfile: jest.fn(),
    updateProfile: jest.fn(),
    setProfileParentalPin: jest.fn(),
    clearProfileParentalPin: jest.fn(),
    deleteProfile: jest.fn(),
    selectProfile: jest.fn(),
  };
  return {
    controller: new AuthClientController(authClientService as never),
    authClientService,
  };
};

const buildResponse = () =>
  ({
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    cookie: jest.fn().mockReturnThis(),
    clearCookie: jest.fn().mockReturnThis(),
  }) as never;

describe('AuthClientController — branches', () => {
  it('register: NO setea cookie si accessToken vacío', async () => {
    const { controller, authClientService } = buildService();
    authClientService.registerUser.mockResolvedValue({
      success: true,
      userId: 'u1',
      sessionId: 's1',
      accessToken: '',
      cookieName: 'qtv_session',
      cookieOptions: JSON.stringify({ httpOnly: true, path: '/' }),
      expiresAt: 0,
      errorMessage: '',
    });
    const res = buildResponse();
    await controller.register(
      { name: 'A', email: 'a@x', password: 'p' },
      res,
    );
    expect((res as unknown as { cookie: jest.Mock }).cookie).not.toHaveBeenCalled();
  });

  it('register: NO setea cookie si cookieName vacío', async () => {
    const { controller, authClientService } = buildService();
    authClientService.registerUser.mockResolvedValue({
      success: true,
      userId: 'u1',
      sessionId: 's1',
      accessToken: 'tk',
      cookieName: '',
      cookieOptions: JSON.stringify({ httpOnly: true, path: '/' }),
      expiresAt: 0,
      errorMessage: '',
    });
    const res = buildResponse();
    await controller.register(
      { name: 'A', email: 'a@x', password: 'p' },
      res,
    );
    expect((res as unknown as { cookie: jest.Mock }).cookie).not.toHaveBeenCalled();
  });

  it('parseCookieOptions: usa fallback si options no es JSON válido', async () => {
    const { controller, authClientService } = buildService();
    authClientService.registerUser.mockResolvedValue({
      success: true,
      userId: 'u1',
      sessionId: 's1',
      accessToken: 'tk',
      cookieName: 'qtv_session',
      cookieOptions: 'not-json',
      expiresAt: 0,
      errorMessage: '',
    });
    const res = buildResponse();
    await controller.register(
      { name: 'A', email: 'a@x', password: 'p' },
      res,
    );
    expect((res as unknown as { cookie: jest.Mock }).cookie).toHaveBeenCalledWith(
      'qtv_session',
      'tk',
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
  });

  it('extractToken: parseCookies ignora entradas sin "="', async () => {
    const { controller, authClientService } = buildService();
    authClientService.logout.mockResolvedValue({ success: true });
    await controller.logout(
      '',
      { headers: { cookie: 'noequals; qtv_session=cookie%2D1' } } as never,
      buildResponse(),
    );
    expect(authClientService.logout).toHaveBeenCalledWith('cookie-1');
  });

  it('logout: extrae bearer "Bearer xxx" correctamente', async () => {
    const { controller, authClientService } = buildService();
    authClientService.logout.mockResolvedValue({ success: true });
    await controller.logout(
      'Bearer real-tk',
      { headers: {} } as never,
      buildResponse(),
    );
    expect(authClientService.logout).toHaveBeenCalledWith('real-tk');
  });

  it('login: 401 si success=false', async () => {
    const { controller, authClientService } = buildService();
    authClientService.login.mockResolvedValue({
      success: false,
      errorMessage: 'creds',
    });
    await expect(
      controller.login({ email: 'a', password: 'p' }, buildResponse()),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('register: 400 si success=false', async () => {
    const { controller, authClientService } = buildService();
    authClientService.registerUser.mockResolvedValue({
      success: false,
      errorMessage: 'fail',
    });
    await expect(
      controller.register(
        { name: 'A', email: 'a@x', password: 'p' },
        buildResponse(),
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
});
