import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../database/database.service';

jest.mock('pg', () => {
  const queryMock = jest.fn();
  const connectMock = jest.fn();
  const endMock = jest.fn().mockResolvedValue(undefined);

  const Pool = jest.fn().mockImplementation(() => ({
    query: queryMock,
    connect: connectMock,
    end: endMock,
  }));

  return { Pool };
});

const queryResult = (rows: unknown[] = [{ id: 'db-id' }]) => ({ rows });

describe('DatabaseService', () => {
  const originalEnv = { ...process.env };

  const buildConfig = (overrides: Record<string, unknown> = {}) =>
    ({
      get: jest.fn((key: string) => {
        if (key in overrides) {
          return overrides[key];
        }
        return undefined;
      }),
    }) as unknown as ConfigService;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('construye el pool con la configuracion recibida', () => {
    const config = buildConfig({
      'db.host': 'db.example.com',
      'db.port': 5433,
      'db.user': 'dbuser',
      'db.password': 'dbpass',
      'db.database': 'dbname',
    });

    new DatabaseService(config);

    const { Pool } = jest.requireMock('pg');
    expect(Pool).toHaveBeenCalledWith({
      host: 'db.example.com',
      port: 5433,
      user: 'dbuser',
      password: 'dbpass',
      database: 'dbname',
    });
  });

  it('ejecuta queries delegando al pool', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const { Pool } = jest.requireMock('pg');
    const poolInstance = Pool.mock.results[0].value;
    poolInstance.query.mockResolvedValueOnce(queryResult([{ id: 'row-1' }]));

    const result = await service.query<{ id: string }>('SELECT 1', ['a', 2]);

    expect(poolInstance.query).toHaveBeenCalledWith('SELECT 1', ['a', 2]);
    expect(result.rows[0].id).toBe('row-1');
  });

  it('usa arreglo vacio de parametros por defecto', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const { Pool } = jest.requireMock('pg');
    const poolInstance = Pool.mock.results[0].value;
    poolInstance.query.mockResolvedValueOnce(queryResult());

    await service.query('SELECT 1');

    expect(poolInstance.query).toHaveBeenCalledWith('SELECT 1', []);
  });

  it('realiza transacciones exitosas haciendo BEGIN, handler y COMMIT', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const { Pool } = jest.requireMock('pg');
    const poolInstance = Pool.mock.results[0].value;
    const clientQuery = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined);
    const release = jest.fn();
    const connectHandler = jest.fn().mockImplementation(async (cb?: (err: unknown, client: unknown) => void) => {
      if (cb) {
        return cb(null, { query: clientQuery, release });
      }
      return { query: clientQuery, release };
    });
    poolInstance.connect = jest.fn().mockResolvedValue({
      query: clientQuery,
      release,
    });

    const handler = jest.fn().mockResolvedValue('ok');

    const result = await service.transaction(handler);

    expect(result).toBe('ok');
    expect(handler).toHaveBeenCalled();
    expect(clientQuery).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(clientQuery).toHaveBeenNthCalledWith(2, 'COMMIT');
    expect(release).toHaveBeenCalled();
  });

  it('hace rollback cuando el handler falla y propaga el error', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const { Pool } = jest.requireMock('pg');
    const poolInstance = Pool.mock.results[0].value;
    const clientQuery = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined);
    const release = jest.fn();
    poolInstance.connect = jest.fn().mockResolvedValue({
      query: clientQuery,
      release,
    });

    const handler = jest.fn().mockRejectedValue(new Error('boom'));

    await expect(service.transaction(handler)).rejects.toThrow('boom');

    expect(clientQuery).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(clientQuery).toHaveBeenNthCalledWith(2, 'ROLLBACK');
    expect(release).toHaveBeenCalled();
  });

  it('libera el cliente aunque el handler lance un error', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const { Pool } = jest.requireMock('pg');
    const poolInstance = Pool.mock.results[0].value;
    const clientQuery = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined);
    const release = jest.fn();
    poolInstance.connect = jest.fn().mockResolvedValue({
      query: clientQuery,
      release,
    });

    const handler = jest.fn().mockRejectedValue(new Error('handler-error'));

    await expect(service.transaction(handler)).rejects.toThrow('handler-error');

    expect(release).toHaveBeenCalled();
  });

  it('cierra el pool al destruirse el modulo', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const { Pool } = jest.requireMock('pg');
    const poolInstance = Pool.mock.results[0].value;

    await service.onModuleDestroy();

    expect(poolInstance.end).toHaveBeenCalled();
  });
});
