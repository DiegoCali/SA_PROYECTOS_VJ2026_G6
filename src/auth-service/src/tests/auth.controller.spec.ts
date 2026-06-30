import { AuthController } from '../auth/controllers/auth.controller';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: {
    registerUser: jest.Mock;
    login: jest.Mock;
    logout: jest.Mock;
    validateToken: jest.Mock;
    updateCredentials: jest.Mock;
    listProfiles: jest.Mock;
    createProfile: jest.Mock;
    updateProfile: jest.Mock;
    setProfileParentalPin: jest.Mock;
    clearProfileParentalPin: jest.Mock;
    checkParentalAccess: jest.Mock;
    deleteProfile: jest.Mock;
    selectProfile: jest.Mock;
    listUsers: jest.Mock;
    findUserById: jest.Mock;
    getAuthAuditLog: jest.Mock;
  };

  beforeEach(() => {
    authService = {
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
      listUsers: jest.fn(),
      findUserById: jest.fn(),
      getAuthAuditLog: jest.fn(),
    };
    controller = new AuthController(authService as never);
  });

  describe('session-style handlers', () => {
    it('registerUser returns service result on success', async () => {
      const payload = { success: true, userId: 'u1', sessionId: 's1', accessToken: 't', expiresAt: 1, cookieName: 'c', cookieOptions: '{}', errorMessage: '' };
      authService.registerUser.mockResolvedValueOnce(payload);
      const result = await controller.registerUser({ name: 'n', email: 'a@b.com', password: 'pwd12345' });
      expect(result).toBe(payload);
      expect(authService.registerUser).toHaveBeenCalledWith('n', 'a@b.com', 'pwd12345');
    });

    it('registerUser returns error envelope on failure', async () => {
      authService.registerUser.mockRejectedValueOnce(new Error('boom'));
      const result = await controller.registerUser({ name: 'n', email: 'a@b.com', password: 'pwd12345' });
      expect(result.success).toBe(false);
      expect(result.errorMessage).toBe('boom');
    });

    it('login forwards to service', async () => {
      const payload = { success: true, userId: 'u1', sessionId: 's1', accessToken: 't', expiresAt: 1, cookieName: 'c', cookieOptions: '{}', errorMessage: '' };
      authService.login.mockResolvedValueOnce(payload);
      const result = await controller.login({ email: 'a@b.com', password: 'pwd12345' });
      expect(result).toBe(payload);
    });

    it('login error envelope on failure', async () => {
      authService.login.mockRejectedValueOnce(new Error('bad creds'));
      const result = await controller.login({ email: 'a@b.com', password: 'pwd12345' });
      expect(result.success).toBe(false);
      expect(result.errorMessage).toBe('bad creds');
    });
  });

  describe('operation-style handlers', () => {
    it('logout returns success', async () => {
      authService.logout.mockResolvedValueOnce({ success: true, errorMessage: '' });
      const result = await controller.logout({ token: 'tok' });
      expect(result.success).toBe(true);
    });

    it('logout returns error envelope on failure', async () => {
      authService.logout.mockRejectedValueOnce(new Error('expired'));
      const result = await controller.logout({ token: 'tok' });
      expect(result.success).toBe(false);
      expect(result.errorMessage).toBe('expired');
    });

    it('updateCredentials forwards to service', async () => {
      authService.updateCredentials.mockResolvedValueOnce({ success: true, errorMessage: '' });
      const result = await controller.updateCredentials({ token: 'tok', currentPassword: 'c', newEmail: 'e', newPassword: 'p' });
      expect(result.success).toBe(true);
      expect(authService.updateCredentials).toHaveBeenCalledWith('tok', 'c', 'e', 'p');
    });

    it('updateCredentials error envelope on failure', async () => {
      authService.updateCredentials.mockRejectedValueOnce(new Error('bad'));
      const result = await controller.updateCredentials({ token: 'tok', currentPassword: 'c', newEmail: 'e', newPassword: 'p' });
      expect(result.success).toBe(false);
    });

    it('setProfileParentalPin returns success', async () => {
      authService.setProfileParentalPin.mockResolvedValueOnce({ success: true, errorMessage: '' });
      const result = await controller.setProfileParentalPin({ token: 't', profileId: 'p', pin: '1234' });
      expect(result.success).toBe(true);
    });

    it('setProfileParentalPin error envelope on failure', async () => {
      authService.setProfileParentalPin.mockRejectedValueOnce(new Error('bad pin'));
      const result = await controller.setProfileParentalPin({ token: 't', profileId: 'p', pin: 'abcd' });
      expect(result.errorMessage).toBe('bad pin');
    });

    it('clearProfileParentalPin returns success', async () => {
      authService.clearProfileParentalPin.mockResolvedValueOnce({ success: true, errorMessage: '' });
      const result = await controller.clearProfileParentalPin({ token: 't', profileId: 'p' });
      expect(result.success).toBe(true);
    });

    it('clearProfileParentalPin error envelope on failure', async () => {
      authService.clearProfileParentalPin.mockRejectedValueOnce(new Error('not yours'));
      const result = await controller.clearProfileParentalPin({ token: 't', profileId: 'p' });
      expect(result.errorMessage).toBe('not yours');
    });

    it('deleteProfile returns success', async () => {
      authService.deleteProfile.mockResolvedValueOnce({ success: true, errorMessage: '' });
      const result = await controller.deleteProfile({ token: 't', profileId: 'p' });
      expect(result.success).toBe(true);
    });

    it('deleteProfile error envelope on failure', async () => {
      authService.deleteProfile.mockRejectedValueOnce(new Error('nope'));
      const result = await controller.deleteProfile({ token: 't', profileId: 'p' });
      expect(result.errorMessage).toBe('nope');
    });
  });

  describe('profile-style handlers', () => {
    it('createProfile returns success envelope', async () => {
      authService.createProfile.mockResolvedValueOnce({ id: 'p1' });
      const result = await controller.createProfile({ token: 't', displayName: 'n', avatarUrl: '', maturityLevel: 'G' });
      expect(result.success).toBe(true);
      expect(result.profile).toEqual({ id: 'p1' });
    });

    it('createProfile error envelope on failure', async () => {
      authService.createProfile.mockRejectedValueOnce(new Error('limit reached'));
      const result = await controller.createProfile({ token: 't', displayName: 'n', avatarUrl: '', maturityLevel: 'G' });
      expect(result.success).toBe(false);
      expect(result.errorMessage).toBe('limit reached');
    });

    it('updateProfile returns success envelope', async () => {
      authService.updateProfile.mockResolvedValueOnce({ id: 'p1' });
      const result = await controller.updateProfile({ token: 't', profileId: 'p', displayName: 'n', avatarUrl: '', maturityLevel: 'G' });
      expect(result.success).toBe(true);
    });

    it('updateProfile error envelope on failure', async () => {
      authService.updateProfile.mockRejectedValueOnce(new Error('not yours'));
      const result = await controller.updateProfile({ token: 't', profileId: 'p', displayName: 'n', avatarUrl: '', maturityLevel: 'G' });
      expect(result.success).toBe(false);
    });
  });

  describe('listProfiles', () => {
    it('returns profiles on success', async () => {
      authService.listProfiles.mockResolvedValueOnce([{ id: 'p1' }]);
      const result = await controller.listProfiles({ token: 't' });
      expect(result.success).toBe(true);
      expect(result.profiles).toEqual([{ id: 'p1' }]);
    });

    it('returns error envelope on failure', async () => {
      authService.listProfiles.mockRejectedValueOnce(new Error('expired'));
      const result = await controller.listProfiles({ token: 't' });
      expect(result.success).toBe(false);
      expect(result.profiles).toEqual([]);
      expect(result.errorMessage).toBe('expired');
    });
  });

  describe('validateToken', () => {
    it('forwards to service', async () => {
      authService.validateToken.mockResolvedValueOnce({ isValid: true });
      const result = await controller.validateToken({ token: 't' });
      expect(result.isValid).toBe(true);
    });
  });

  describe('checkParentalAccess', () => {
    it('forwards to service on success', async () => {
      authService.checkParentalAccess.mockResolvedValueOnce({ success: true, allowed: true, requiresPin: false, errorMessage: '' });
      const result = await controller.checkParentalAccess({ token: 't', contentRating: 'G', pin: '' });
      expect(result.allowed).toBe(true);
    });

    it('returns error envelope on failure', async () => {
      authService.checkParentalAccess.mockRejectedValueOnce(new Error('no profile'));
      const result = await controller.checkParentalAccess({ token: 't', contentRating: 'G', pin: '' });
      expect(result.success).toBe(false);
      expect(result.errorMessage).toBe('no profile');
    });
  });

  describe('selectProfile', () => {
    it('forwards to service on success', async () => {
      authService.selectProfile.mockResolvedValueOnce({ success: true, activeProfileId: 'p1', accessToken: 't', expiresAt: 1, errorMessage: '' });
      const result = await controller.selectProfile({ token: 't', profileId: 'p1' });
      expect(result.success).toBe(true);
    });

    it('returns error envelope on failure', async () => {
      authService.selectProfile.mockRejectedValueOnce(new Error('not yours'));
      const result = await controller.selectProfile({ token: 't', profileId: 'p1' });
      expect(result.success).toBe(false);
      expect(result.activeProfileId).toBe('');
      expect(result.accessToken).toBe('');
      expect(result.expiresAt).toBe(0);
      expect(result.errorMessage).toBe('not yours');
    });
  });

  describe('getUser', () => {
    it('returns user data when found', async () => {
      authService.findUserById.mockResolvedValueOnce({ id: 'u1', nombre: 'N', correo: 'a@b.com', rol: 'USER' });
      const result = await controller.getUser({ userId: 'u1' });
      expect(result.userId).toBe('u1');
      expect(result.name).toBe('N');
      expect(result.email).toBe('a@b.com');
      expect(result.rol).toBe('USER');
      expect(result.errorMessage).toBe('');
    });

    it('returns not-found error envelope when user missing', async () => {
      authService.findUserById.mockResolvedValueOnce(null);
      const result = await controller.getUser({ userId: 'u1' });
      expect(result.userId).toBe('');
      expect(result.errorMessage).toBe('Usuario no encontrado');
    });

    it('returns error envelope on service failure', async () => {
      authService.findUserById.mockRejectedValueOnce(new Error('boom'));
      const result = await controller.getUser({ userId: 'u1' });
      expect(result.userId).toBe('');
      expect(result.name).toBe('');
      expect(result.email).toBe('');
      expect(result.errorMessage).toBe('boom');
    });
  });

  describe('listUsers', () => {
    it('returns users on success', async () => {
      authService.listUsers.mockResolvedValueOnce([{ userId: 'u1', name: 'N', email: 'a@b.com', rol: 'USER' }]);
      const result = await controller.listUsers();
      expect(result.users).toHaveLength(1);
      expect(result.errorMessage).toBe('');
    });

    it('returns error envelope on failure', async () => {
      authService.listUsers.mockRejectedValueOnce(new Error('db down'));
      const result = await controller.listUsers();
      expect(result.users).toEqual([]);
      expect(result.errorMessage).toBe('db down');
    });
  });

  describe('getAuthAuditLog', () => {
    it('passes normalized filters to service', async () => {
      authService.getAuthAuditLog.mockResolvedValueOnce({ success: true, data: [], total: 0, errorMessage: '' });
      await controller.getAuthAuditLog({ accion: 'A', desde: 'd', hasta: 'h', page: 3, limit: 7 });
      expect(authService.getAuthAuditLog).toHaveBeenCalledWith({
        accion: 'A',
        desde: 'd',
        hasta: 'h',
        page: 3,
        limit: 7,
      });
    });

    it('applies defaults when fields are empty', async () => {
      authService.getAuthAuditLog.mockResolvedValueOnce({ success: true, data: [], total: 0, errorMessage: '' });
      await controller.getAuthAuditLog({ accion: '', desde: '', hasta: '', page: 0, limit: 0 });
      expect(authService.getAuthAuditLog).toHaveBeenCalledWith({
        accion: undefined,
        desde: undefined,
        hasta: undefined,
        page: 1,
        limit: 20,
      });
    });
  });
});
