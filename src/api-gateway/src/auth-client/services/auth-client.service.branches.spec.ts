import { of } from 'rxjs';
import { AuthClientService } from './auth-client.service';

describe('AuthClientService — branches', () => {
  it('updateProfile sin avatarUrl/maturityLevel usa defaults', async () => {
    const authServiceGrpc = {
      updateProfile: jest.fn().mockReturnValue(of({ success: true })),
    };
    const client = { getService: jest.fn().mockReturnValue(authServiceGrpc) };
    const service = new AuthClientService(client as never);
    service.onModuleInit();

    await service.updateProfile('t', 'p1', 'Display');
    expect(authServiceGrpc.updateProfile).toHaveBeenCalledWith({
      token: 't',
      profileId: 'p1',
      displayName: 'Display',
      avatarUrl: '',
      maturityLevel: 'GENERAL',
    });
  });

  it('createProfile sin avatarUrl/maturityLevel usa defaults', async () => {
    const authServiceGrpc = {
      createProfile: jest.fn().mockReturnValue(of({ success: true })),
    };
    const client = { getService: jest.fn().mockReturnValue(authServiceGrpc) };
    const service = new AuthClientService(client as never);
    service.onModuleInit();

    await service.createProfile('t', 'Display');
    expect(authServiceGrpc.createProfile).toHaveBeenCalledWith({
      token: 't',
      displayName: 'Display',
      avatarUrl: '',
      maturityLevel: 'GENERAL',
    });
  });

  it('constructor admite client undefined sin lanzar', () => {
    const service = new AuthClientService(undefined as never);
    expect(service).toBeDefined();
  });
});
