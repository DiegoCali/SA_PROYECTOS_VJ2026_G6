import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { AuthService } from '../auth/services/auth.service';
import { DatabaseService } from '../auth/services/database.service';
import { NotificationClientService } from '../auth/services/notification-client.service';
import { SubscriptionClientService } from '../auth/services/subscription-client.service';
import { ProfileRecord, SessionRecord, UserRecord } from '../auth/entities/types';

jest.mock('bcryptjs');
jest.mock('jsonwebtoken');

const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;
const mockedJwt = jwt as jest.Mocked<typeof jwt>;

const JWT_SECRET = 'test-secret';
const JWT_ISSUER = 'test-issuer';
const JWT_AUDIENCE = 'test-audience';
const JWT_EXPIRES = 3600;
const COOKIE_NAME = 'qtv_session';

const baseUser: UserRecord = {
  id: 'user-1',
  nombre: 'Test User',
  correo: 'test@example.com',
  contrasena_hash: '$2a$12$hashedpassword',
  estado: 'ACTIVO',
  rol: 'USER',
};

const futureDate = new Date(Date.now() + 60_000);
const baseSession: SessionRecord = {
  id: 'session-1',
  usuario_id: 'user-1',
  hash_token: 'hash',
  expires_on: futureDate,
  revocado_en: null,
  active_profile_id: null,
};

const baseProfile: ProfileRecord = {
  id: 'profile-1',
  usuario_id: 'user-1',
  nombre_visible: 'Profile',
  url_avatar: 'http://avatar',
  nivel_madurez: 'GENERAL',
  pin_parental_hash: null,
  create_at: new Date(),
};

const buildConfigStub = (): Partial<ConfigService> => ({
  get: jest.fn((key: string) => {
    if (key === 'jwt.secret') return JWT_SECRET;
    if (key === 'jwt.issuer') return JWT_ISSUER;
    if (key === 'jwt.audience') return JWT_AUDIENCE;
    if (key === 'jwt.expiresInSeconds') return JWT_EXPIRES;
    if (key === 'session.cookieName') return COOKIE_NAME;
    if (key === 'session.secure') return true;
    if (key === 'session.sameSite') return 'Strict';
    if (key === 'notificationService.enabled') return false;
    if (key === 'subscriptionService.enabled') return false;
    return undefined;
  }),
});

const buildDbStub = () => ({
  query: jest.fn(),
  transaction: jest.fn(),
});

const buildNotificationStub = () => ({
  sendRegistrationConfirmation: jest.fn().mockResolvedValue(undefined),
});

const buildSubscriptionStub = () => ({
  ensureAccountSubscription: jest.fn().mockResolvedValue({
    active: true,
    subscriptionId: 'sub-1',
    planId: 'plan-1',
    maxProfiles: 5,
    errorMessage: '',
  }),
  getAccountSubscriptionStatus: jest.fn().mockResolvedValue({
    active: true,
    subscriptionId: 'sub-1',
    planId: 'plan-1',
    maxProfiles: 5,
    errorMessage: '',
  }),
});

const buildService = async () => {
  const db = buildDbStub();
  const notification = buildNotificationStub();
  const subscription = buildSubscriptionStub();
  const config = buildConfigStub();

  const moduleRef: TestingModule = await Test.createTestingModule({
    providers: [
      AuthService,
      { provide: DatabaseService, useValue: db },
      { provide: ConfigService, useValue: config },
      { provide: NotificationClientService, useValue: notification },
      { provide: SubscriptionClientService, useValue: subscription },
    ],
  }).compile();

  const service = moduleRef.get(AuthService);
  return { service, db, notification, subscription, config };
};

const signValidToken = (session: SessionRecord = baseSession, rol = 'USER') => {
  const payload = { sub: session.usuario_id, sid: session.id, rol };
  return `valid.${session.id}.${rol}`;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockedBcrypt.hash.mockResolvedValue('hashed' as never);
  mockedBcrypt.compare.mockResolvedValue(true as never);
  mockedJwt.sign.mockReturnValue('signed-token' as never);
  mockedJwt.verify.mockImplementation(((token: string) => {
    if (token === 'expired') {
      const err = new Error('jwt expired');
      (err as Error & { name: string }).name = 'TokenExpiredError';
      throw err;
    }
    if (token === 'bad-sig') throw new Error('invalid signature');
    if (token.startsWith('valid.')) {
      const parts = token.split('.');
      return { sub: baseSession.usuario_id, sid: parts[1], rol: parts[2] };
    }
    throw new Error('unrecognized token');
  }) as never);
});

describe('AuthService', () => {
  describe('registerUser', () => {
    it('rejects missing name/email/password', async () => {
      const { service } = await buildService();
      await expect(service.registerUser('', 'a@b.c', 'password123')).rejects.toThrow('requeridos');
      await expect(service.registerUser('Name', '', 'password123')).rejects.toThrow('requeridos');
      await expect(service.registerUser('Name', 'a@b.c', '')).rejects.toThrow('requeridos');
    });

    it('rejects short passwords', async () => {
      const { service } = await buildService();
      await expect(service.registerUser('Name', 'a@b.c', 'short')).rejects.toThrow('8 caracteres');
    });

    it('rejects when email is already registered', async () => {
      const { service, db } = await buildService();
      db.transaction.mockImplementation(async (work: (client: { query: jest.Mock }) => Promise<unknown>) => {
        const clientQuery = jest.fn().mockResolvedValueOnce({ rowCount: 1, rows: [] });
        return work({ query: clientQuery });
      });

      await expect(service.registerUser('Name', 'a@b.com', 'password123')).rejects.toThrow('ya está registrado');
    });

    it('registers a new user, sends notification, ensures subscription and returns session', async () => {
      const { service, db, notification, subscription } = await buildService();
      const insertRow = { ...baseUser };
      db.transaction.mockImplementation(async (work: (client: { query: jest.Mock }) => Promise<unknown>) => {
        const clientQuery = jest
          .fn()
          .mockResolvedValueOnce({ rowCount: 0, rows: [] })
          .mockResolvedValueOnce({ rows: [insertRow] });
        return work({ query: clientQuery });
      });
      db.query
        .mockResolvedValueOnce({ rows: [baseUser] })
        .mockResolvedValueOnce({ rows: [baseSession] });

      const result = await service.registerUser('Name', 'A@B.COM', 'password123');

      expect(mockedBcrypt.hash).toHaveBeenCalledWith('password123', 12);
      expect(notification.sendRegistrationConfirmation).toHaveBeenCalledWith(baseUser.id, baseUser.correo, baseUser.nombre);
      expect(subscription.ensureAccountSubscription).toHaveBeenCalledWith(baseUser.id);
      expect(result.success).toBe(true);
      expect(result.accessToken).toBe('signed-token');
      expect(result.userId).toBe(baseUser.id);
    });
  });

  describe('login', () => {
    it('rejects missing email or password', async () => {
      const { service } = await buildService();
      await expect(service.login('', 'pwd')).rejects.toThrow('requeridos');
      await expect(service.login('a@b.c', '')).rejects.toThrow('requeridos');
    });

    it('rejects unknown user or inactive user', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.login('a@b.com', 'pwd12345')).rejects.toThrow('Credenciales inválidas');

      db.query.mockResolvedValueOnce({ rows: [{ ...baseUser, estado: 'INACTIVO' }] });
      await expect(service.login('a@b.com', 'pwd12345')).rejects.toThrow('Credenciales inválidas');
    });

    it('rejects when password does not match', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseUser] });
      mockedBcrypt.compare.mockResolvedValueOnce(false as never);
      await expect(service.login('a@b.com', 'pwd12345')).rejects.toThrow('Credenciales inválidas');
    });

    it('returns session on successful login', async () => {
      const { service, db } = await buildService();
      db.query
        .mockResolvedValueOnce({ rows: [baseUser] })
        .mockResolvedValueOnce({ rows: [{ ...baseUser }] })
        .mockResolvedValueOnce({ rows: [baseSession] });
      const result = await service.login('a@b.com', 'pwd12345');
      expect(result.success).toBe(true);
      expect(result.accessToken).toBe('signed-token');
    });
  });

  describe('logout', () => {
    it('rejects when session cannot be resolved', async () => {
      const { service } = await buildService();
      mockedJwt.verify.mockImplementationOnce((() => {
        throw new Error('bad token');
      }) as never);
      await expect(service.logout('bad-token')).rejects.toThrow();
    });

    it('marks session as revoked', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await service.logout('valid.session-1.USER');
      expect(result).toEqual({ success: true, errorMessage: '' });
      expect(db.query).toHaveBeenLastCalledWith(expect.stringContaining('UPDATE sesiones_usuario'), [baseSession.id]);
    });
  });

  describe('validateToken', () => {
    it('returns invalid result for empty token', async () => {
      const { service } = await buildService();
      const result = await service.validateToken('');
      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toBeTruthy();
    });

    it('returns invalid result when jwt.verify throws', async () => {
      const { service } = await buildService();
      const result = await service.validateToken('bad-sig');
      expect(result.isValid).toBe(false);
      expect(result.userId).toBe('');
    });

    it('returns invalid when session not found in DB', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await service.validateToken('valid.session-1.USER');
      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toContain('Sesión inválida');
    });

    it('returns invalid when session is revoked', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, revocado_en: new Date() }] });
      const result = await service.validateToken('valid.session-1.USER');
      expect(result.isValid).toBe(false);
    });

    it('returns invalid when session is expired', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, expires_on: new Date(Date.now() - 1000) }] });
      const result = await service.validateToken('valid.session-1.USER');
      expect(result.isValid).toBe(false);
    });

    it('returns valid token info for a healthy session', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      const result = await service.validateToken('valid.session-1.ADMIN');
      expect(result.isValid).toBe(true);
      expect(result.userId).toBe(baseSession.usuario_id);
      expect(result.activeProfileId).toBe('p1');
      expect(result.rol).toBe('ADMIN');
    });
  });

  describe('updateCredentials', () => {
    it('rejects when user not found', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.updateCredentials('valid.session-1.USER', 'pwd', 'a@b.com')).rejects.toThrow('Usuario no encontrado');
    });

    it('rejects when current password is wrong', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [baseUser] });
      mockedBcrypt.compare.mockResolvedValueOnce(false as never);
      await expect(service.updateCredentials('valid.session-1.USER', 'wrong', 'a@b.com')).rejects.toThrow('Confirmación de contraseña inválida');
    });

    it('updates email only', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [baseUser] });
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await service.updateCredentials('valid.session-1.USER', 'current', 'NEW@B.COM');
      expect(result.success).toBe(true);
      expect(db.query).toHaveBeenLastCalledWith(expect.stringContaining('UPDATE usuarios'), ['new@b.com', baseUser.contrasena_hash, baseUser.id]);
    });

    it('updates password only', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [baseUser] });
      db.query.mockResolvedValueOnce({ rows: [] });
      mockedBcrypt.hash.mockResolvedValueOnce('new-hash' as never);
      const result = await service.updateCredentials('valid.session-1.USER', 'current', undefined, 'newpass1234');
      expect(result.success).toBe(true);
      expect(db.query).toHaveBeenLastCalledWith(expect.stringContaining('UPDATE usuarios'), [baseUser.correo, 'new-hash', baseUser.id]);
    });
  });

  describe('listProfiles', () => {
    it('returns mapped profiles', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [baseProfile] });
      const result = await service.listProfiles('valid.session-1.USER');
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(baseProfile.id);
      expect(result[0].hasParentalPin).toBe(false);
    });
  });

  describe('createProfile', () => {
    it('rejects when subscription is inactive', async () => {
      const { service, db, subscription } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      subscription.getAccountSubscriptionStatus.mockResolvedValueOnce({
        active: false,
        subscriptionId: '',
        planId: '',
        maxProfiles: 0,
        errorMessage: '',
      });
      await expect(service.createProfile('valid.session-1.USER', 'Name')).rejects.toThrow('suscripción activa');
    });

    it('rejects when display name is empty', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [{ total: '0' }] });
      await expect(service.createProfile('valid.session-1.USER', '   ')).rejects.toThrow('visible del perfil es requerido');
    });

    it('rejects when profile limit is reached', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [{ total: '5' }] });
      await expect(service.createProfile('valid.session-1.USER', 'Name')).rejects.toThrow('límite de perfiles');
    });

    it('respects subscription maxProfiles when lower than default', async () => {
      const { service, db, subscription } = await buildService();
      subscription.getAccountSubscriptionStatus.mockResolvedValueOnce({
        active: true,
        subscriptionId: '',
        planId: '',
        maxProfiles: 1,
        errorMessage: '',
      });
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [{ total: '1' }] });
      await expect(service.createProfile('valid.session-1.USER', 'Name')).rejects.toThrow('límite de perfiles');
    });

    it('uses default maxProfiles when subscription maxProfiles is zero/missing', async () => {
      const { service, db, subscription } = await buildService();
      subscription.getAccountSubscriptionStatus.mockResolvedValueOnce({
        active: true,
        subscriptionId: '',
        planId: '',
        maxProfiles: 0,
        errorMessage: '',
      });
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [{ total: 0 }] });
      db.query.mockResolvedValueOnce({ rows: [baseProfile] });
      const result = await service.createProfile('valid.session-1.USER', 'Name', 'avatar', 'GENERAL');
      expect(result.id).toBe(baseProfile.id);
    });

    it('creates a profile and returns mapped DTO', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [{ total: '0' }] });
      db.query.mockResolvedValueOnce({ rows: [baseProfile] });
      const result = await service.createProfile('valid.session-1.USER', 'Name');
      expect(result.displayName).toBe(baseProfile.nombre_visible);
      expect(db.query).toHaveBeenLastCalledWith(expect.stringContaining('INSERT INTO perfiles'), [baseSession.usuario_id, 'Name', null, 'GENERAL']);
    });

    it('passes null avatar when not provided', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [{ total: '0' }] });
      db.query.mockResolvedValueOnce({ rows: [baseProfile] });
      await service.createProfile('valid.session-1.USER', 'Name');
      const call = db.query.mock.calls[2][1];
      expect(call[2]).toBeNull();
    });

    it('falls back to GENERAL maturity when not provided', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rows: [{ total: '0' }] });
      db.query.mockResolvedValueOnce({ rows: [baseProfile] });
      await service.createProfile('valid.session-1.USER', 'Name', 'avatar', '');
      const call = db.query.mock.calls[2][1];
      expect(call[3]).toBe('GENERAL');
    });
  });

  describe('updateProfile', () => {
    it('rejects empty display name', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      await expect(service.updateProfile('valid.session-1.USER', 'p1', '   ')).rejects.toThrow('visible del perfil es requerido');
    });

    it('rejects when profile does not belong to user', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 0 });
      await expect(service.updateProfile('valid.session-1.USER', 'p1', 'Name')).rejects.toThrow('perfil no pertenece');
    });

    it('updates profile and returns mapped DTO', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      db.query.mockResolvedValueOnce({ rows: [{ ...baseProfile, nombre_visible: 'New' }] });
      const result = await service.updateProfile('valid.session-1.USER', 'p1', 'New', 'av', 'GENERAL');
      expect(result.displayName).toBe('New');
    });
  });

  describe('setProfileParentalPin / clearProfileParentalPin', () => {
    it('rejects invalid PIN format (short)', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      await expect(service.setProfileParentalPin('valid.session-1.USER', 'p1', '12')).rejects.toThrow('4 dígitos');
    });

    it('rejects invalid PIN format (non-digits)', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      await expect(service.setProfileParentalPin('valid.session-1.USER', 'p1', 'abcd')).rejects.toThrow('4 dígitos');
    });

    it('sets a valid PIN', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await service.setProfileParentalPin('valid.session-1.USER', 'p1', '1234');
      expect(result.success).toBe(true);
      expect(db.query).toHaveBeenLastCalledWith(expect.stringContaining('SET pin_parental_hash'), ['hashed', 'p1', baseSession.usuario_id]);
    });

    it('clears the PIN', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await service.clearProfileParentalPin('valid.session-1.USER', 'p1');
      expect(result.success).toBe(true);
      expect(db.query).toHaveBeenLastCalledWith(expect.stringContaining('SET pin_parental_hash = NULL'), ['p1', baseSession.usuario_id]);
    });
  });

  describe('checkParentalAccess', () => {
    const adolescenteProfile: ProfileRecord = { ...baseProfile, nivel_madurez: 'ADOLESCENTE' };

    it('rejects when session has no active profile', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      await expect(service.checkParentalAccess('valid.session-1.USER', 'G')).rejects.toThrow('Selecciona un perfil');
    });

    it('rejects when active profile does not belong to user', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.checkParentalAccess('valid.session-1.USER', 'G')).rejects.toThrow('perfil activo no pertenece');
    });

    it('allows content below PG-13 for ADOLESCENTE without PIN', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [adolescenteProfile] });
      const result = await service.checkParentalAccess('valid.session-1.USER', 'G');
      expect(result).toEqual({ success: true, allowed: true, requiresPin: false, errorMessage: '' });
    });

    it('requires PIN setup when no PIN configured', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [adolescenteProfile] });
      const result = await service.checkParentalAccess('valid.session-1.USER', 'R', '');
      expect(result.allowed).toBe(false);
      expect(result.requiresPin).toBe(true);
      expect(result.errorMessage).toContain('Configura un PIN');
    });

    it('requires PIN when none provided', async () => {
      const { service, db } = await buildService();
      const profileWithPin: ProfileRecord = { ...adolescenteProfile, pin_parental_hash: 'hashed' };
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [profileWithPin] });
      const result = await service.checkParentalAccess('valid.session-1.USER', 'R', '');
      expect(result.errorMessage).toBe('PIN parental requerido');
    });

    it('rejects invalid PIN format', async () => {
      const { service, db } = await buildService();
      const profileWithPin: ProfileRecord = { ...adolescenteProfile, pin_parental_hash: 'hashed' };
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [profileWithPin] });
      await expect(service.checkParentalAccess('valid.session-1.USER', 'R', '12')).rejects.toThrow('4 dígitos');
    });

    it('returns allowed=false on bad PIN', async () => {
      const { service, db } = await buildService();
      const profileWithPin: ProfileRecord = { ...adolescenteProfile, pin_parental_hash: 'hashed' };
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [profileWithPin] });
      mockedBcrypt.compare.mockResolvedValueOnce(false as never);
      const result = await service.checkParentalAccess('valid.session-1.USER', 'R', '1234');
      expect(result.allowed).toBe(false);
      expect(result.errorMessage).toBe('PIN parental incorrecto');
    });

    it('returns allowed=true on correct PIN', async () => {
      const { service, db } = await buildService();
      const profileWithPin: ProfileRecord = { ...adolescenteProfile, pin_parental_hash: 'hashed' };
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [profileWithPin] });
      mockedBcrypt.compare.mockResolvedValueOnce(true as never);
      const result = await service.checkParentalAccess('valid.session-1.USER', 'R', '1234');
      expect(result.allowed).toBe(true);
      expect(result.requiresPin).toBe(false);
    });

    it('returns allowed=true for non-ADOLESCENTE maturity regardless of rating', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [baseProfile] });
      const result = await service.checkParentalAccess('valid.session-1.USER', 'R');
      expect(result.allowed).toBe(true);
      expect(result.requiresPin).toBe(false);
    });

    it('allows PG content on ADOLESCENTE profile (no PIN needed)', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [adolescenteProfile] });
      const result = await service.checkParentalAccess('valid.session-1.USER', 'PG');
      expect(result.allowed).toBe(true);
      expect(result.requiresPin).toBe(false);
    });

    it('handles unknown content rating as adult-level (requires PIN for ADOLESCENTE)', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [{ ...baseSession, active_profile_id: 'p1' }] });
      db.query.mockResolvedValueOnce({ rows: [adolescenteProfile] });
      const result = await service.checkParentalAccess('valid.session-1.USER', 'XYZ_UNKNOWN');
      expect(result.requiresPin).toBe(true);
    });
  });

  describe('deleteProfile', () => {
    it('rejects when profile does not belong to user', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 0 });
      await expect(service.deleteProfile('valid.session-1.USER', 'p1')).rejects.toThrow('perfil no pertenece');
    });

    it('deletes profile and clears active_profile_id in sessions', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      db.query.mockResolvedValueOnce({ rows: [] });
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await service.deleteProfile('valid.session-1.USER', 'p1');
      expect(result.success).toBe(true);
      expect(db.query.mock.calls[2][0]).toContain('DELETE FROM perfiles');
      expect(db.query.mock.calls[3][0]).toContain('UPDATE sesiones_usuario SET active_profile_id = NULL');
    });
  });

  describe('selectProfile', () => {
    it('rejects when profile does not belong to user', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 0 });
      await expect(service.selectProfile('valid.session-1.USER', 'p1')).rejects.toThrow('perfil no pertenece');
    });

    it('returns new token and active profile id', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      db.query.mockResolvedValueOnce({ rows: [] });
      db.query.mockResolvedValueOnce({ rows: [baseUser] });
      const result = await service.selectProfile('valid.session-1.USER', 'p1');
      expect(result.success).toBe(true);
      expect(result.activeProfileId).toBe('p1');
      expect(result.accessToken).toBe('signed-token');
    });

    it('falls back to USER role when user lookup returns null', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseSession] });
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      db.query.mockResolvedValueOnce({ rows: [] });
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await service.selectProfile('valid.session-1.USER', 'p1');
      expect(result.success).toBe(true);
      expect(mockedJwt.sign).toHaveBeenCalledWith(expect.objectContaining({ rol: 'USER' }), expect.anything(), expect.anything());
    });
  });

  describe('listUsers', () => {
    it('returns active users', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseUser, { ...baseUser, id: 'user-2', correo: 'b@b.com' }] });
      const result = await service.listUsers();
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({ userId: 'user-1', name: baseUser.nombre, email: baseUser.correo, rol: baseUser.rol });
    });

    it('returns empty array when no users', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await service.listUsers();
      expect(result).toEqual([]);
    });
  });

  describe('getAuthAuditLog', () => {
    it('builds query without filters', async () => {
      const { service, db } = await buildService();
      db.query
        .mockResolvedValueOnce({ rows: [{ total: '0' }] })
        .mockResolvedValueOnce({ rows: [] });
      const result = await service.getAuthAuditLog({});
      expect(result.success).toBe(true);
      expect(result.total).toBe(0);
      expect(result.data).toEqual([]);
      expect(db.query.mock.calls[0][0]).toContain('COUNT(*)');
      expect(db.query.mock.calls[1][0]).toContain('ORDER BY timestamp DESC');
    });

    it('builds query with all filters', async () => {
      const { service, db } = await buildService();
      db.query
        .mockResolvedValueOnce({ rows: [{ total: '1' }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'a1',
              timestamp: new Date('2024-01-02T00:00:00.000Z'),
              accion: 'CAMBIO_CREDENCIALES',
              usuario_id: 'u1',
              usuario_nombre: 'Alice',
              detalle: 'det',
            },
          ],
        });
      const result = await service.getAuthAuditLog({
        accion: 'CAMBIO_CREDENCIALES',
        desde: '2024-01-01',
        hasta: '2024-01-02',
        page: 2,
        limit: 5,
      });
      expect(result.total).toBe(1);
      expect(result.data[0].timestamp).toBe('2024-01-02T00:00:00.000Z');
      expect(db.query.mock.calls[1][1]).toEqual(['CAMBIO_CREDENCIALES', '2024-01-01', '2024-01-02 23:59:59.999', 5, 5]);
    });

    it('handles null/missing total in count result', async () => {
      const { service, db } = await buildService();
      db.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });
      const result = await service.getAuthAuditLog({});
      expect(result.total).toBe(0);
    });

    it('serializes string timestamps to ISO string', async () => {
      const { service, db } = await buildService();
      db.query
        .mockResolvedValueOnce({ rows: [{ total: '1' }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'a1',
              timestamp: '2024-05-01T00:00:00.000Z',
              accion: 'REGISTRO_USUARIO',
              usuario_id: null,
              usuario_nombre: null,
              detalle: null,
            },
          ],
        });
      const result = await service.getAuthAuditLog({});
      expect(result.data[0].timestamp).toBe('2024-05-01T00:00:00.000Z');
      expect(result.data[0].usuarioId).toBe('');
      expect(result.data[0].usuarioNombre).toBe('Sistema');
      expect(result.data[0].detalle).toBe('');
    });
  });

  describe('findUserById', () => {
    it('returns user when found', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [baseUser] });
      const result = await service.findUserById('user-1');
      expect(result).toEqual(baseUser);
    });

    it('returns null when not found', async () => {
      const { service, db } = await buildService();
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await service.findUserById('user-x');
      expect(result).toBeNull();
    });
  });
});
