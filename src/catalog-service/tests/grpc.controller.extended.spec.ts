import { handlers, startGrpcServer } from '../src/controllers/grpc.controller';
import * as grpc from '@grpc/grpc-js';

jest.mock('../src/services/catalog.service', () => ({
  getGenres: jest.fn(),
  getFilters: jest.fn(),
  searchContent: jest.fn(),
  getContentDetail: jest.fn(),
  createContent: jest.fn(),
  updateContent: jest.fn(),
  deleteContentAsAdmin: jest.fn(),
  scheduleContent: jest.fn(),
  listAllContent: jest.fn(),
  getAuditLog: jest.fn(),
  publishScheduledContent: jest.fn(),
  saveSeriesContent: jest.fn(),
}));

jest.mock('@grpc/grpc-js', () => {
  const actual = jest.requireActual('@grpc/grpc-js');
  const mockServer = {
    addService: jest.fn(),
    bindAsync: jest.fn(),
  };
  return {
    ...actual,
    Server: jest.fn(() => mockServer),
    loadPackageDefinition: actual.loadPackageDefinition,
    ServerCredentials: {
      createInsecure: jest.fn(() => ({})),
    },
  };
});

import * as catalogService from '../src/services/catalog.service';

describe('GrpcController - extended', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('startGrpcServer', () => {
    it('resuelve cuando bindAsync tiene éxito', async () => {
      const mockServer = (grpc.Server as unknown as jest.Mock).mock.results[0]
        ? (grpc.Server as unknown as jest.Mock).mock.results[0].value
        : null;

      // Accedemos a la última instancia mockeada
      const ServerMock = grpc.Server as unknown as jest.Mock;
      // Resetear el mock para esta prueba
      ServerMock.mockClear();

      const serverInstance = {
        addService: jest.fn(),
        bindAsync: jest.fn((_addr: string, _creds: any, cb: any) => {
          cb(null, 50053);
        }),
      };
      ServerMock.mockImplementation(() => serverInstance);

      await expect(startGrpcServer(50053, '0.0.0.0')).resolves.toBeUndefined();
      expect(serverInstance.addService).toHaveBeenCalled();
      expect(serverInstance.bindAsync).toHaveBeenCalled();
    });

    it('rechaza cuando bindAsync tiene error', async () => {
      const ServerMock = grpc.Server as unknown as jest.Mock;
      ServerMock.mockClear();

      const serverInstance = {
        addService: jest.fn(),
        bindAsync: jest.fn((_addr: string, _creds: any, cb: any) => {
          cb(new Error('bind fail'), 0);
        }),
      };
      ServerMock.mockImplementation(() => serverInstance);

      await expect(startGrpcServer(50053, '0.0.0.0')).rejects.toThrow('bind fail');
    });
  });
});
