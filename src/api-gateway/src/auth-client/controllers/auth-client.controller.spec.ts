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

describe('AuthClientController', () => {
  it('register: éxito y luego error si success=false', async () => {
    const { controller, authClientService } = buildService();
    authClientService.registerUser.mockResolvedValue({
      success: true,
      userId: 'u1',
      sessionId: 's1',
      accessToken: 'a',
      cookieName: 'qtv_session',
      cookieOptions: JSON.stringify({ httpOnly: true, path: '/' }),
      expiresAt: 0,
      errorMessage: '',
    });
    const res = buildResponse();
    const out = await controller.register(
      { name: 'A', email: 'a@x', password: 'p' },
      res,
    );
    expect(out).toMatchObject({ success: true, userId: 'u1' });
    expect((res as unknown as { cookie: jest.Mock }).cookie).toHaveBeenCalled();

    authClientService.registerUser.mockResolvedValue({
      success: false,
      errorMessage: 'email duplicado',
    });
    await expect(
      controller.register(
        { name: 'A', email: 'a@x', password: 'p' },
        buildResponse(),
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('login: éxito y error success=false', async () => {
    const { controller, authClientService } = buildService();
    authClientService.login.mockResolvedValue({
      success: true,
      userId: 'u1',
      sessionId: 's1',
      accessToken: 'a',
      cookieName: 'qtv_session',
      cookieOptions: JSON.stringify({ httpOnly: true, path: '/' }),
      expiresAt: 0,
      errorMessage: '',
    });
    await expect(
      controller.login({ email: 'a', password: 'p' }, buildResponse()),
    ).resolves.toMatchObject({ success: true });

    authClientService.login.mockResolvedValue({
      success: false,
      errorMessage: 'creds',
    });
    await expect(
      controller.login({ email: 'a', password: 'p' }, buildResponse()),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('logout: extrae bearer y limpia cookie', async () => {
    const { controller, authClientService } = buildService();
    authClientService.logout.mockResolvedValue({ success: true });
    const res = buildResponse();
    const out = await controller.logout(
      'Bearer tk-1',
      { headers: {} } as never,
      res,
    );
    expect(out).toEqual({ success: true });
    expect(authClientService.logout).toHaveBeenCalledWith('tk-1');
    expect(
      (res as unknown as { clearCookie: jest.Mock }).clearCookie,
    ).toHaveBeenCalled();
  });

  it('logout: usa token de cookie si no hay bearer', async () => {
    const { controller, authClientService } = buildService();
    authClientService.logout.mockResolvedValue({ success: true });
    await controller.logout(
      '',
      { headers: { cookie: 'qtv_session=cookie%2D1' } } as never,
      buildResponse(),
    );
    expect(authClientService.logout).toHaveBeenCalledWith('cookie-1');
  });

  it('logout: error si no hay token', async () => {
    const { controller } = buildService();
    await expect(
      controller.logout('', { headers: {} } as never, buildResponse()),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('validateSession: éxito', async () => {
    const { controller, authClientService } = buildService();
    authClientService.validateToken.mockResolvedValue({
      isValid: true,
      userId: 'u1',
      sessionId: 's1',
      activeProfileId: 'p1',
      rol: 'USER',
      errorMessage: '',
    });
    await expect(
      controller.validateSession('Bearer tk', { headers: {} } as never),
    ).resolves.toMatchObject({ isValid: true });
  });

  it('validateSession: 401 si isValid=false', async () => {
    const { controller, authClientService } = buildService();
    authClientService.validateToken.mockResolvedValue({
      isValid: false,
      userId: '',
      sessionId: '',
      activeProfileId: '',
      rol: '',
      errorMessage: 'expired',
    });
    await expect(
      controller.validateSession('Bearer tk', { headers: {} } as never),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('updateCredentials: éxito y success=false', async () => {
    const { controller, authClientService } = buildService();
    authClientService.updateCredentials.mockResolvedValue({ success: true });
    await expect(
      controller.updateCredentials(
        'Bearer tk',
        { headers: {} } as never,
        { currentPassword: 'p', newEmail: 'b@x', newPassword: '' },
      ),
    ).resolves.toEqual({ success: true });

    authClientService.updateCredentials.mockResolvedValue({
      success: false,
      errorMessage: 'rechazado',
    });
    await expect(
      controller.updateCredentials(
        'Bearer tk',
        { headers: {} } as never,
        { currentPassword: 'p' },
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('listProfiles: usa default [] si profiles undefined', async () => {
    const { controller, authClientService } = buildService();
    authClientService.listProfiles.mockResolvedValue({
      success: true,
      profiles: undefined as never,
      errorMessage: '',
    });
    await expect(
      controller.listProfiles('Bearer tk', { headers: {} } as never),
    ).resolves.toEqual({ success: true, profiles: [], errorMessage: '' });
  });

  it('listProfiles: success=false lanza 401', async () => {
    const { controller, authClientService } = buildService();
    authClientService.listProfiles.mockResolvedValue({
      success: false,
      profiles: [],
      errorMessage: 'rechazado',
    });
    await expect(
      controller.listProfiles('Bearer tk', { headers: {} } as never),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('createProfile: éxito y error', async () => {
    const { controller, authClientService } = buildService();
    authClientService.createProfile.mockResolvedValue({ success: true });
    await expect(
      controller.createProfile(
        'Bearer tk',
        { headers: {} } as never,
        { displayName: 'p' },
      ),
    ).resolves.toEqual({ success: true });

    authClientService.createProfile.mockResolvedValue({
      success: false,
      errorMessage: 'rechazado',
    });
    await expect(
      controller.createProfile(
        'Bearer tk',
        { headers: {} } as never,
        { displayName: 'p' },
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('updateProfile: delega params', async () => {
    const { controller, authClientService } = buildService();
    authClientService.updateProfile.mockResolvedValue({ success: true });
    await expect(
      controller.updateProfile(
        'Bearer tk',
        { headers: {} } as never,
        'pid',
        { displayName: 'n' },
      ),
    ).resolves.toEqual({ success: true });
  });

  it('setProfileParentalPin: éxito y error', async () => {
    const { controller, authClientService } = buildService();
    authClientService.setProfileParentalPin.mockResolvedValue({ success: true });
    await expect(
      controller.setProfileParentalPin(
        'Bearer tk',
        { headers: {} } as never,
        'pid',
        { pin: '1234' },
      ),
    ).resolves.toEqual({ success: true });

    authClientService.setProfileParentalPin.mockResolvedValue({
      success: false,
      errorMessage: '',
    });
    await expect(
      controller.setProfileParentalPin(
        'Bearer tk',
        { headers: {} } as never,
        'pid',
        { pin: '1234' },
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('clearProfileParentalPin: éxito y error', async () => {
    const { controller, authClientService } = buildService();
    authClientService.clearProfileParentalPin.mockResolvedValue({
      success: true,
    });
    await expect(
      controller.clearProfileParentalPin(
        'Bearer tk',
        { headers: {} } as never,
        'pid',
      ),
    ).resolves.toEqual({ success: true });

    authClientService.clearProfileParentalPin.mockResolvedValue({
      success: false,
      errorMessage: '',
    });
    await expect(
      controller.clearProfileParentalPin(
        'Bearer tk',
        { headers: {} } as never,
        'pid',
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('deleteProfile: éxito y error', async () => {
    const { controller, authClientService } = buildService();
    authClientService.deleteProfile.mockResolvedValue({ success: true });
    await expect(
      controller.deleteProfile('Bearer tk', { headers: {} } as never, 'pid'),
    ).resolves.toEqual({ success: true });

    authClientService.deleteProfile.mockResolvedValue({
      success: false,
      errorMessage: '',
    });
    await expect(
      controller.deleteProfile('Bearer tk', { headers: {} } as never, 'pid'),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('selectProfile: setea cookie y devuelve activeProfileId', async () => {
    const { controller, authClientService } = buildService();
    authClientService.selectProfile.mockResolvedValue({
      success: true,
      activeProfileId: 'p1',
      accessToken: 'tk',
      expiresAt: 0,
      errorMessage: '',
    });
    const res = buildResponse();
    const out = await controller.selectProfile(
      'Bearer tk',
      { headers: {} } as never,
      res,
      'p1',
    );
    expect(out).toMatchObject({ success: true, activeProfileId: 'p1' });
    expect((res as unknown as { cookie: jest.Mock }).cookie).toHaveBeenCalled();
  });

  it('selectProfile: success=false lanza', async () => {
    const { controller, authClientService } = buildService();
    authClientService.selectProfile.mockResolvedValue({
      success: false,
      activeProfileId: '',
      accessToken: '',
      expiresAt: 0,
      errorMessage: 'rechazado',
    });
    await expect(
      controller.selectProfile(
        'Bearer tk',
        { headers: {} } as never,
        buildResponse(),
        'p1',
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('extractToken: bearer scheme, cookie fallback, error si falta', async () => {
    const { controller, authClientService } = buildService();
    authClientService.logout.mockResolvedValue({ success: true });

    await controller.logout(
      'Bearer my-tk',
      { headers: {} } as never,
      buildResponse(),
    );
    expect(authClientService.logout).toHaveBeenCalledWith('my-tk');

    await controller.logout(
      'Bearer',
      { headers: { cookie: 'qtv_session=cookie%2D1; foo=bar' } } as never,
      buildResponse(),
    );
    expect(authClientService.logout).toHaveBeenCalledWith('cookie-1');

    await expect(
      controller.logout('Bearer', { headers: {} } as never, buildResponse()),
    ).rejects.toBeInstanceOf(HttpException);
    await expect(
      controller.logout(
        '',
        { headers: { cookie: 'other=1' } } as never,
        buildResponse(),
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });
});
