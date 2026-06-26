import { ConfigService } from '@nestjs/config';
import { ClientGrpc } from '@nestjs/microservices';
import { of, throwError } from 'rxjs';
import { AuthClientService } from '../notification/services/auth-client.service';

describe('AuthClientService', () => {
  let service: AuthClientService;
  let client: jest.Mocked<ClientGrpc>;
  let configService: jest.Mocked<ConfigService>;

  const buildConfig = (overrides: Record<string, unknown> = {}) =>
    ({
      get: jest.fn((key: string) => overrides[key]),
    }) as unknown as jest.Mocked<ConfigService>;

  const buildClient = (getUserImpl: jest.Mock) =>
    ({
      getService: jest.fn().mockReturnValue({ getUser: getUserImpl }),
    }) as unknown as jest.Mocked<ClientGrpc>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna null cuando auth-service esta deshabilitado', async () => {
    const getUser = jest.fn();
    client = buildClient(getUser);
    configService = buildConfig({
      'authService.enabled': false,
    });

    service = new AuthClientService(client, configService);
    service.onModuleInit();

    const result = await service.getUser('user-1');

    expect(result).toBeNull();
    expect(getUser).not.toHaveBeenCalled();
  });

  it('retorna null cuando el cliente gRPC no esta inicializado', async () => {
    const getUser = jest.fn();
    client = buildClient(getUser);
    configService = buildConfig({
      'authService.enabled': true,
    });

    service = new AuthClientService(client, configService);
    // no llamamos onModuleInit

    const result = await service.getUser('user-1');

    expect(result).toBeNull();
    expect(getUser).not.toHaveBeenCalled();
  });

  it('obtiene datos del usuario desde auth-service', async () => {
    const getUser = jest.fn().mockReturnValue(of({
      userId: 'user-1',
      name: 'Ana',
      email: 'ana@example.com',
      errorMessage: '',
    }));
    client = buildClient(getUser);
    configService = buildConfig({
      'authService.enabled': true,
    });

    service = new AuthClientService(client, configService);
    service.onModuleInit();

    const result = await service.getUser('user-1');

    expect(result).toEqual({ name: 'Ana', email: 'ana@example.com' });
    expect(client.getService).toHaveBeenCalledWith('AuthService');
    expect(getUser).toHaveBeenCalledWith({ userId: 'user-1' });
  });

  it('retorna null cuando el servicio reporta errorMessage', async () => {
    const getUser = jest.fn().mockReturnValue(of({
      userId: 'user-1',
      name: 'Ana',
      email: 'ana@example.com',
      errorMessage: 'user not found',
    }));
    client = buildClient(getUser);
    configService = buildConfig({ 'authService.enabled': true });

    service = new AuthClientService(client, configService);
    service.onModuleInit();

    const result = await service.getUser('user-1');

    expect(result).toBeNull();
  });

  it('retorna null cuando la respuesta no tiene nombre', async () => {
    const getUser = jest.fn().mockReturnValue(of({
      userId: 'user-1',
      name: '',
      email: 'ana@example.com',
      errorMessage: '',
    }));
    client = buildClient(getUser);
    configService = buildConfig({ 'authService.enabled': true });

    service = new AuthClientService(client, configService);
    service.onModuleInit();

    const result = await service.getUser('user-1');

    expect(result).toBeNull();
  });

  it('retorna null cuando la respuesta no tiene email', async () => {
    const getUser = jest.fn().mockReturnValue(of({
      userId: 'user-1',
      name: 'Ana',
      email: '',
      errorMessage: '',
    }));
    client = buildClient(getUser);
    configService = buildConfig({ 'authService.enabled': true });

    service = new AuthClientService(client, configService);
    service.onModuleInit();

    const result = await service.getUser('user-1');

    expect(result).toBeNull();
  });

  it('retorna null cuando la llamada gRPC lanza error', async () => {
    const getUser = jest.fn().mockReturnValue(throwError(() => new Error('grpc unavailable')));
    client = buildClient(getUser);
    configService = buildConfig({ 'authService.enabled': true });

    service = new AuthClientService(client, configService);
    service.onModuleInit();

    const result = await service.getUser('user-1');

    expect(result).toBeNull();
  });
});
