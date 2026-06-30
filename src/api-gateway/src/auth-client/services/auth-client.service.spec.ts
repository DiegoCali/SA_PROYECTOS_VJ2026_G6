import { of } from 'rxjs';
import { AuthClientService } from './auth-client.service';

describe('AuthClientService', () => {
  const buildService = () => {
    const authServiceGrpc = {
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
      checkParentalAccess: jest.fn(),
      deleteProfile: jest.fn(),
      selectProfile: jest.fn(),
      getUser: jest.fn(),
      listUsers: jest.fn(),
      getAuthAuditLog: jest.fn(),
    };
    const client = { getService: jest.fn().mockReturnValue(authServiceGrpc) };
    const service = new AuthClientService(client as never);
    service.onModuleInit();
    return { service, authServiceGrpc };
  };

  it('registerUser delega en gRPC con name/email/password', async () => {
    const { service, authServiceGrpc } = buildService();
    const session = { success: true, userId: 'u1' };
    authServiceGrpc.registerUser.mockReturnValue(of(session));

    await expect(
      service.registerUser('Alice', 'a@x.com', 'p'),
    ).resolves.toEqual(session);
    expect(authServiceGrpc.registerUser).toHaveBeenCalledWith({
      name: 'Alice',
      email: 'a@x.com',
      password: 'p',
    });
  });

  it('login delega en gRPC', async () => {
    const { service, authServiceGrpc } = buildService();
    const session = { success: true, userId: 'u1' };
    authServiceGrpc.login.mockReturnValue(of(session));

    await expect(service.login('a@x.com', 'p')).resolves.toEqual(session);
    expect(authServiceGrpc.login).toHaveBeenCalledWith({
      email: 'a@x.com',
      password: 'p',
    });
  });

  it('logout llama al backend con token', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.logout.mockReturnValue(of({ success: true }));

    await expect(service.logout('token-1')).resolves.toEqual({ success: true });
    expect(authServiceGrpc.logout).toHaveBeenCalledWith({ token: 'token-1' });
  });

  it('validateToken reenvía la respuesta del backend', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.validateToken.mockReturnValue(
      of({ isValid: true, userId: 'u1' }),
    );

    await expect(service.validateToken('t')).resolves.toEqual({
      isValid: true,
      userId: 'u1',
    });
  });

  it('updateCredentials usa defaults vacíos para email y password', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.updateCredentials.mockReturnValue(of({ success: true }));

    await expect(
      service.updateCredentials('t', 'current'),
    ).resolves.toEqual({ success: true });
    expect(authServiceGrpc.updateCredentials).toHaveBeenCalledWith({
      token: 't',
      currentPassword: 'current',
      newEmail: '',
      newPassword: '',
    });
  });

  it('updateCredentials pasa newEmail y newPassword explícitos', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.updateCredentials.mockReturnValue(of({ success: true }));
    await service.updateCredentials('t', 'cur', 'new@x', 'newpwd');
    expect(authServiceGrpc.updateCredentials).toHaveBeenCalledWith({
      token: 't',
      currentPassword: 'cur',
      newEmail: 'new@x',
      newPassword: 'newpwd',
    });
  });

  it('listProfiles devuelve lista del backend', async () => {
    const { service, authServiceGrpc } = buildService();
    const profiles = { success: true, profiles: [] };
    authServiceGrpc.listProfiles.mockReturnValue(of(profiles));

    await expect(service.listProfiles('t')).resolves.toEqual(profiles);
  });

  it('createProfile usa default GENERAL para maturityLevel', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.createProfile.mockReturnValue(of({ success: true }));

    await expect(
      service.createProfile('t', 'Profile 1'),
    ).resolves.toEqual({ success: true });
    expect(authServiceGrpc.createProfile).toHaveBeenCalledWith({
      token: 't',
      displayName: 'Profile 1',
      avatarUrl: '',
      maturityLevel: 'GENERAL',
    });
  });

  it('createProfile pasa avatarUrl y maturityLevel explícitos', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.createProfile.mockReturnValue(of({ success: true }));
    await service.createProfile('t', 'P', 'http://img', 'ADULT');
    expect(authServiceGrpc.createProfile).toHaveBeenCalledWith({
      token: 't',
      displayName: 'P',
      avatarUrl: 'http://img',
      maturityLevel: 'ADULT',
    });
  });

  it('updateProfile propaga los parámetros al backend', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.updateProfile.mockReturnValue(of({ success: true }));

    await expect(
      service.updateProfile('t', 'p1', 'New', 'http://img', 'ADULT'),
    ).resolves.toEqual({ success: true });
    expect(authServiceGrpc.updateProfile).toHaveBeenCalledWith({
      token: 't',
      profileId: 'p1',
      displayName: 'New',
      avatarUrl: 'http://img',
      maturityLevel: 'ADULT',
    });
  });

  it('setProfileParentalPin delega en el backend', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.setProfileParentalPin.mockReturnValue(of({ success: true }));

    await expect(
      service.setProfileParentalPin('t', 'p1', '1234'),
    ).resolves.toEqual({ success: true });
    expect(authServiceGrpc.setProfileParentalPin).toHaveBeenCalledWith({
      token: 't',
      profileId: 'p1',
      pin: '1234',
    });
  });

  it('clearProfileParentalPin delega en el backend', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.clearProfileParentalPin.mockReturnValue(of({ success: true }));

    await expect(
      service.clearProfileParentalPin('t', 'p1'),
    ).resolves.toEqual({ success: true });
  });

  it('checkParentalAccess usa pin vacío por default', async () => {
    const { service, authServiceGrpc } = buildService();
    const resp = { success: true, allowed: true, requiresPin: false };
    authServiceGrpc.checkParentalAccess.mockReturnValue(of(resp));

    await expect(
      service.checkParentalAccess('t', 'PG-13'),
    ).resolves.toEqual(resp);
    expect(authServiceGrpc.checkParentalAccess).toHaveBeenCalledWith({
      token: 't',
      contentRating: 'PG-13',
      pin: '',
    });
  });

  it('checkParentalAccess pasa pin explícito', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.checkParentalAccess.mockReturnValue(of({ success: true }));
    await service.checkParentalAccess('t', 'R', '1234');
    expect(authServiceGrpc.checkParentalAccess).toHaveBeenCalledWith({
      token: 't',
      contentRating: 'R',
      pin: '1234',
    });
  });

  it('deleteProfile delega en el backend', async () => {
    const { service, authServiceGrpc } = buildService();
    authServiceGrpc.deleteProfile.mockReturnValue(of({ success: true }));

    await expect(service.deleteProfile('t', 'p1')).resolves.toEqual({
      success: true,
    });
  });

  it('selectProfile devuelve la nueva sesión', async () => {
    const { service, authServiceGrpc } = buildService();
    const resp = {
      success: true,
      activeProfileId: 'p1',
      accessToken: 'tk',
      expiresAt: 0,
    };
    authServiceGrpc.selectProfile.mockReturnValue(of(resp));

    await expect(service.selectProfile('t', 'p1')).resolves.toEqual(resp);
  });

  it('getUser devuelve el usuario desde gRPC', async () => {
    const { service, authServiceGrpc } = buildService();
    const user = { userId: 'u1', name: 'A', email: 'a@x', rol: 'USER' };
    authServiceGrpc.getUser.mockReturnValue(of(user));

    await expect(service.getUser('u1')).resolves.toEqual(user);
  });

  it('listUsers devuelve lista de usuarios', async () => {
    const { service, authServiceGrpc } = buildService();
    const resp = { users: [], errorMessage: '' };
    authServiceGrpc.listUsers.mockReturnValue(of(resp));

    await expect(service.listUsers()).resolves.toEqual(resp);
  });

  it('getAuthAuditLog propaga filtros al backend', async () => {
    const { service, authServiceGrpc } = buildService();
    const resp = { success: true, data: [], total: 0 };
    authServiceGrpc.getAuthAuditLog.mockReturnValue(of(resp));

    await expect(
      service.getAuthAuditLog({ accion: 'LOGIN', page: 1, limit: 20 }),
    ).resolves.toEqual(resp);
    expect(authServiceGrpc.getAuthAuditLog).toHaveBeenCalledWith({
      accion: 'LOGIN',
      page: 1,
      limit: 20,
    });
  });
});
