// test/auth.integration.spec.ts
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { join } from 'path';

// Configuración del cliente gRPC para pruebas reales
const PROTO_PATH = join(__dirname, '../proto/auth.proto');
const GRPC_URL = process.env.GRPC_URL || 'localhost:50051';

let authClient: any;

beforeAll(async () => {
  const packageDefinition = await protoLoader.load(PROTO_PATH, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  const proto = grpc.loadPackageDefinition(packageDefinition) as any;
  authClient = new proto.AuthService(GRPC_URL, grpc.credentials.createInsecure());
});

describe('Auth Service Integration Tests', () => {
  let testUserEmail: string;
  let accessToken: string;

  describe('RegisterUser', () => {
    it('should register a new user successfully', (done) => {
      const uniqueId = Date.now();
      testUserEmail = `test${uniqueId}@example.com`;
      
      authClient.RegisterUser({
        name: 'Test User',
        email: testUserEmail,
        password: 'Password123!'
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.success).toBe(true);
        expect(response.userId).toBeDefined();
        expect(response.accessToken).toBeDefined();
        expect(response.sessionId).toBeDefined();
        accessToken = response.accessToken;
        done();
      });
    });

    it('should reject duplicate email', (done) => {
      authClient.RegisterUser({
        name: 'Another User',
        email: testUserEmail,
        password: 'Password123!'
      }, (error: any, response: any) => {
        expect(error).toBeNull(); // gRPC no lanza error, la respuesta contiene errorMessage
        expect(response.success).toBe(false);
        expect(response.errorMessage).toContain('correo ya está registrado');
        done();
      });
    });

    it('should reject short password', (done) => {
      authClient.RegisterUser({
        name: 'Weak User',
        email: 'weak@example.com',
        password: '123'
      }, (error: any, response: any) => {
        expect(response.success).toBe(false);
        expect(response.errorMessage).toContain('8 caracteres');
        done();
      });
    });
  });

  describe('Login', () => {
    it('should login with valid credentials', (done) => {
      authClient.Login({
        email: testUserEmail,
        password: 'Password123!'
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.success).toBe(true);
        expect(response.accessToken).toBeDefined();
        expect(response.userId).toBeDefined();
        accessToken = response.accessToken;
        done();
      });
    });

    it('should reject invalid password', (done) => {
      authClient.Login({
        email: testUserEmail,
        password: 'WrongPassword!'
      }, (error: any, response: any) => {
        expect(response.success).toBe(false);
        expect(response.errorMessage).toContain('Credenciales inválidas');
        done();
      });
    });

    it('should reject non-existent email', (done) => {
      authClient.Login({
        email: 'nonexistent@example.com',
        password: 'anything'
      }, (error: any, response: any) => {
        expect(response.success).toBe(false);
        expect(response.errorMessage).toContain('Credenciales inválidas');
        done();
      });
    });
  });

  describe('ValidateToken', () => {
    it('should validate a valid token', (done) => {
      authClient.ValidateToken({
        token: accessToken
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.isValid).toBe(true);
        expect(response.userId).toBeDefined();
        expect(response.sessionId).toBeDefined();
        done();
      });
    });

    it('should reject invalid token', (done) => {
      authClient.ValidateToken({
        token: 'invalid-token-12345'
      }, (error: any, response: any) => {
        expect(response.isValid).toBe(false);
        expect(response.errorMessage).toBeDefined();
        done();
      });
    });
  });

  describe('Profile Management', () => {
    let profileId: string;

    it('should create a profile', (done) => {
      authClient.CreateProfile({
        token: accessToken,
        displayName: 'Mi Perfil Principal',
        avatarUrl: 'https://example.com/avatar.jpg',
        maturityLevel: 'GENERAL'
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.success).toBe(true);
        expect(response.profile).toBeDefined();
        expect(response.profile.displayName).toBe('Mi Perfil Principal');
        profileId = response.profile.id;
        done();
      });
    });

    it('should list profiles', (done) => {
      authClient.ListProfiles({
        token: accessToken
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.success).toBe(true);
        expect(Array.isArray(response.profiles)).toBe(true);
        expect(response.profiles.length).toBeGreaterThan(0);
        done();
      });
    });

    it('should update a profile', (done) => {
      authClient.UpdateProfile({
        token: accessToken,
        profileId: profileId,
        displayName: 'Perfil Actualizado',
        avatarUrl: 'https://example.com/new-avatar.jpg',
        maturityLevel: 'TEEN'
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.success).toBe(true);
        expect(response.profile.displayName).toBe('Perfil Actualizado');
        expect(response.profile.maturityLevel).toBe('TEEN');
        done();
      });
    });

    it('should select a profile', (done) => {
      authClient.SelectProfile({
        token: accessToken,
        profileId: profileId
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.success).toBe(true);
        expect(response.activeProfileId).toBe(profileId);
        expect(response.accessToken).toBeDefined(); // Nuevo token con el perfil activo
        // Actualizar token para pruebas siguientes
        accessToken = response.accessToken;
        done();
      });
    });

    it('should delete a profile', (done) => {
      authClient.DeleteProfile({
        token: accessToken,
        profileId: profileId
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.success).toBe(true);
        done();
      });
    });

    it('should not allow access to deleted profile', (done) => {
      authClient.SelectProfile({
        token: accessToken,
        profileId: profileId
      }, (error: any, response: any) => {
        expect(response.success).toBe(false);
        expect(response.errorMessage).toContain('perfil no pertenece');
        done();
      });
    });
  });

  describe('UpdateCredentials', () => {
    const newEmail = `updated-${Date.now()}@example.com`;

    it('should update email successfully', (done) => {
      authClient.UpdateCredentials({
        token: accessToken,
        currentPassword: 'Password123!',
        newEmail: newEmail,
        newPassword: ''
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.success).toBe(true);
        done();
      });
    });

    it('should login with new email', (done) => {
      authClient.Login({
        email: newEmail,
        password: 'Password123!'
      }, (error: any, response: any) => {
        expect(response.success).toBe(true);
        accessToken = response.accessToken;
        done();
      });
    });

    it('should update password successfully', (done) => {
      authClient.UpdateCredentials({
        token: accessToken,
        currentPassword: 'Password123!',
        newEmail: '',
        newPassword: 'NewPassword456!'
      }, (error: any, response: any) => {
        expect(response.success).toBe(true);
        done();
      });
    });

    it('should login with new password', (done) => {
      const newEmail = `updated-${Date.now()}@example.com`;
      authClient.Login({
        email: newEmail,
        password: 'NewPassword456!'
      }, (error: any, response: any) => {
        expect(response.success).toBe(true);
        done();
      });
    });
  });

  describe('Logout', () => {
    it('should logout successfully', (done) => {
      authClient.Logout({
        token: accessToken
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.success).toBe(true);
        done();
      });
    });

    it('should reject token after logout', (done) => {
      authClient.ValidateToken({
        token: accessToken
      }, (error: any, response: any) => {
        expect(response.isValid).toBe(false);
        expect(response.errorMessage).toContain('Sesión inválida');
        done();
      });
    });
  });

  describe('GetUser', () => {
    let userId: string;

    beforeAll((done) => {
      // Registrar un usuario para obtener ID
      const email = `getuser-${Date.now()}@example.com`;
      authClient.RegisterUser({
        name: 'GetUser Test',
        email: email,
        password: 'Password123!'
      }, (error: any, response: any) => {
        userId = response.userId;
        done();
      });
    });

    it('should get user by ID', (done) => {
      authClient.GetUser({
        userId: userId
      }, (error: any, response: any) => {
        expect(error).toBeNull();
        expect(response.userId).toBe(userId);
        expect(response.name).toBe('GetUser Test');
        expect(response.email).toBeDefined();
        expect(response.errorMessage).toBe('');
        done();
      });
    });

    it('should return error for non-existent user', (done) => {
      authClient.GetUser({
        userId: '00000000-0000-0000-0000-000000000000'
      }, (error: any, response: any) => {
        expect(response.userId).toBe('');
        expect(response.errorMessage).toBe('Usuario no encontrado');
        done();
      });
    });
  });
});