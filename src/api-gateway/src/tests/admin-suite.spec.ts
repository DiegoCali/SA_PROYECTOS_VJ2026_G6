jest.mock('@aws-sdk/lib-storage', () => {
  const mockUploadDone = jest.fn();
  const mockUploadCtor = jest
    .fn()
    .mockImplementation(() => ({ done: mockUploadDone }));
  return {
    Upload: mockUploadCtor,
    __mockUploadDone: mockUploadDone,
    __mockUploadCtor: mockUploadCtor,
  };
});

jest.mock('crypto', () => {
  const actual = jest.requireActual('crypto');
  return { ...actual, randomUUID: jest.fn(actual.randomUUID) };
});

import { AdminAuthService } from '../admin/admin-auth.service';
import { UploadController } from '../admin/upload.controller';
import { StorageService } from '../admin/storage/storage.service';
import * as libStorage from '@aws-sdk/lib-storage';
import * as crypto from 'crypto';

const mockUploadDone = (
  libStorage as unknown as { __mockUploadDone: jest.Mock }
).__mockUploadDone;
const mockUploadCtor = (
  libStorage as unknown as { __mockUploadCtor: jest.Mock }
).__mockUploadCtor;
const mockRandomUUID = crypto.randomUUID as jest.Mock;

describe('api-gateway', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    delete process.env.STORAGE_PUBLIC_BASE_URL;
    delete process.env.STORAGE_BUCKET;
  });

  describe('AdminAuthService', () => {
    const buildService = () => {
      const authClientService = {
        validateToken: jest.fn(),
      };

      return {
        service: new AdminAuthService(authClientService as never),
        authClientService,
      };
    };

    it('autoriza con bearer token y rol admin', async () => {
      const { service, authClientService } = buildService();
      authClientService.validateToken.mockResolvedValue({
        isValid: true,
        userId: 'user-1',
        sessionId: 'session-1',
        activeProfileId: '',
        rol: 'ADMIN',
        errorMessage: '',
      });

      await expect(
        service.requireAdmin({ headers: {} } as never, 'Bearer token-123'),
      ).resolves.toEqual({
        sub: 'user-1',
        rol: 'ADMIN',
      });
      expect(authClientService.validateToken).toHaveBeenCalledWith('token-123');
    });

    it('toma el token desde la cookie cuando no hay bearer', async () => {
      const { service, authClientService } = buildService();
      authClientService.validateToken.mockResolvedValue({
        isValid: true,
        userId: 'user-1',
        sessionId: 'session-1',
        activeProfileId: '',
        rol: 'ADMIN',
        errorMessage: '',
      });

      await expect(
        service.requireAdmin({
          headers: { cookie: 'qtv_session=cookie-token%2D123' },
        } as never),
      ).resolves.toEqual({ sub: 'user-1', rol: 'ADMIN' });
      expect(authClientService.validateToken).toHaveBeenCalledWith(
        'cookie-token-123',
      );
    });

    it('rechaza si no existe token de sesión', async () => {
      const { service } = buildService();

      await expect(
        service.requireAdmin({ headers: {} } as never),
      ).rejects.toMatchObject({
        message: 'Se requiere token de sesión',
      });
    });

    it('rechaza si el token no es valido', async () => {
      const { service, authClientService } = buildService();
      authClientService.validateToken.mockResolvedValue({
        isValid: false,
        userId: 'user-1',
        sessionId: 'session-1',
        activeProfileId: '',
        rol: 'USER',
        errorMessage: 'expired',
      });

      await expect(
        service.requireAdmin({ headers: {} } as never, 'Bearer token-123'),
      ).rejects.toMatchObject({
        message: 'Token inválido o expirado',
      });
    });

    it('rechaza si el rol no es admin', async () => {
      const { service, authClientService } = buildService();
      authClientService.validateToken.mockResolvedValue({
        isValid: true,
        userId: 'user-1',
        sessionId: 'session-1',
        activeProfileId: '',
        rol: 'USER',
        errorMessage: '',
      });

      await expect(
        service.requireAdmin({ headers: {} } as never, 'Bearer token-123'),
      ).rejects.toMatchObject({
        message: 'Acceso denegado: se requiere rol de administrador',
      });
    });
  });

  describe('StorageService', () => {
    it('sube archivos y compone la url publica', async () => {
      process.env.STORAGE_PUBLIC_BASE_URL = 'https://cdn.example.com/';
      process.env.STORAGE_BUCKET = 'media-bucket';
      mockUploadDone.mockResolvedValue(undefined);
      mockRandomUUID.mockReturnValue('uuid-1234');

      const storageService = new StorageService();
      const url = await storageService.upload(
        {
          originalname: 'poster.jpg',
          mimetype: 'image/jpeg',
          buffer: Buffer.from('abc'),
        },
        'poster',
      );

      expect(url).toBe('https://cdn.example.com/posters/uuid-1234.jpg');
      expect(mockUploadCtor).toHaveBeenCalledTimes(1);
      expect(mockUploadDone).toHaveBeenCalledTimes(1);
    });

    it('usa la extension derivada del mime cuando no existe nombre con extension', async () => {
      process.env.STORAGE_PUBLIC_BASE_URL = 'https://cdn.example.com';
      mockRandomUUID.mockReturnValue('uuid-5678');
      mockUploadDone.mockResolvedValue(undefined);

      const storageService = new StorageService();
      const url = await storageService.upload(
        {
          originalname: 'video',
          mimetype: 'video/mp4',
          buffer: Buffer.from('abc'),
        },
        'video',
      );

      expect(url).toBe('https://cdn.example.com/videos/uuid-5678.mp4');
    });
  });

  describe('UploadController', () => {
    const buildController = () => {
      const adminAuthService = {
        requireAdmin: jest
          .fn()
          .mockResolvedValue({ sub: 'admin-1', rol: 'ADMIN' }),
      };
      const storageService = {
        upload: jest
          .fn()
          .mockResolvedValue('https://cdn.example.com/posters/file.jpg'),
      };

      return {
        controller: new UploadController(
          adminAuthService as never,
          storageService as never,
        ),
        adminAuthService,
        storageService,
      };
    };

    it('sube el archivo y devuelve la url generada', async () => {
      const { controller, adminAuthService, storageService } =
        buildController();

      await expect(
        controller.upload(
          'Bearer token-123',
          { headers: { cookie: 'qtv_session=cookie' } } as never,
          {
            originalname: 'poster.jpg',
            mimetype: 'image/jpeg',
            buffer: Buffer.from('abc'),
          } as never,
          'poster',
        ),
      ).resolves.toEqual({
        success: true,
        url: 'https://cdn.example.com/posters/file.jpg',
      });

      expect(adminAuthService.requireAdmin).toHaveBeenCalled();
      expect(storageService.upload).toHaveBeenCalledWith(
        expect.objectContaining({ originalname: 'poster.jpg' }),
        'poster',
      );
    });

    it('rechaza si falta el archivo o el kind es invalido', async () => {
      const { controller } = buildController();

      await expect(
        controller.upload(
          'Bearer token-123',
          { headers: {} } as never,
          undefined,
          'poster',
        ),
      ).rejects.toMatchObject({ message: 'No se recibió ningún archivo' });

      await expect(
        controller.upload(
          'Bearer token-123',
          { headers: {} } as never,
          {
            originalname: 'poster.jpg',
            mimetype: 'image/jpeg',
            buffer: Buffer.from('abc'),
          } as never,
          'poster-x',
        ),
      ).rejects.toMatchObject({
        message: 'kind inválido. Use: poster, backdrop, video',
      });
    });
  });
});
