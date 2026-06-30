import { DatabaseService } from './database.service';
import { ConfigService } from '@nestjs/config';

jest.mock('pg', () => {
  const Pool = jest.fn().mockImplementation(() => ({
    query: jest.fn().mockResolvedValue({ rows: [] }),
    connect: jest.fn(),
    end: jest.fn().mockResolvedValue(undefined),
  }));
  return { Pool };
});

import { Pool } from 'pg';

const mockedPool = Pool as unknown as jest.Mock;

const buildConfig = (overrides: Record<string, unknown> = {}) =>
  ({
    get: jest.fn((key: string) => {
      const map: Record<string, unknown> = {
        'db.host': 'localhost',
        'db.port': 5432,
        'db.user': 'user',
        'db.password': 'pwd',
        'db.database': 'db',
        ...overrides,
      };
      return map[key];
    }),
  }) as unknown as ConfigService;

describe('DatabaseService', () => {
  beforeEach(() => {
    mockedPool.mockClear();
  });

  it('crea un Pool de pg en el constructor con la configuración', () => {
    const config = buildConfig();
    new DatabaseService(config);

    expect(mockedPool).toHaveBeenCalledTimes(1);
    expect(mockedPool).toHaveBeenCalledWith({
      host: 'localhost',
      port: 5432,
      user: 'user',
      password: 'pwd',
      database: 'db',
    });
  });

  it('query delega en pool.query con texto y parámetros', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const instance = mockedPool.mock.results[0].value as {
      query: jest.Mock;
    };
    instance.query.mockResolvedValueOnce({ rows: [{ id: 1 }], rowCount: 1 });

    const result = await service.query<{ id: number }>('SELECT 1', ['x']);

    expect(instance.query).toHaveBeenCalledWith('SELECT 1', ['x']);
    expect(result).toEqual({ rows: [{ id: 1 }], rowCount: 1 });
  });

  it('query usa arreglo vacío de parámetros por defecto', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const instance = mockedPool.mock.results[0].value as {
      query: jest.Mock;
    };
    instance.query.mockResolvedValueOnce({ rows: [] });

    await service.query('SELECT 2');

    expect(instance.query).toHaveBeenCalledWith('SELECT 2', []);
  });

  it('transaction ejecuta BEGIN, work y COMMIT cuando todo sale bien', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const instance = mockedPool.mock.results[0].value as {
      query: jest.Mock;
      connect: jest.Mock;
    };
    const release = jest.fn();
    const fakeClient = { query: jest.fn(), release };
    instance.connect.mockResolvedValueOnce(fakeClient);
    const work = jest.fn().mockResolvedValueOnce('work-result');

    const result = await service.transaction(work);

    expect(instance.connect).toHaveBeenCalled();
    expect(fakeClient.query).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(work).toHaveBeenCalledWith(fakeClient);
    expect(fakeClient.query).toHaveBeenNthCalledWith(2, 'COMMIT');
    expect(fakeClient.query).not.toHaveBeenCalledWith('ROLLBACK');
    expect(result).toBe('work-result');
  });

  it('transaction ejecuta ROLLBACK y re-lanza el error cuando work falla', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const instance = mockedPool.mock.results[0].value as {
      query: jest.Mock;
      connect: jest.Mock;
    };
    const release = jest.fn();
    const fakeClient = { query: jest.fn(), release };
    instance.connect.mockResolvedValueOnce(fakeClient);
    const work = jest.fn().mockRejectedValueOnce(new Error('boom'));

    await expect(service.transaction(work)).rejects.toThrow('boom');

    expect(fakeClient.query).toHaveBeenCalledWith('BEGIN');
    expect(fakeClient.query).toHaveBeenCalledWith('ROLLBACK');
    expect(fakeClient.query).not.toHaveBeenCalledWith('COMMIT');
  });

  it('transaction libera el cliente cuando work lanza', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const instance = mockedPool.mock.results[0].value as {
      query: jest.Mock;
      connect: jest.Mock;
    };
    const release = jest.fn();
    const fakeClient = { query: jest.fn(), release };
    instance.connect.mockResolvedValueOnce(fakeClient);
    const work = jest.fn().mockRejectedValueOnce(new Error('fail'));

    await expect(service.transaction(work)).rejects.toThrow('fail');
    expect(release).toHaveBeenCalled();
  });

  it('transaction libera el cliente cuando todo sale bien', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const instance = mockedPool.mock.results[0].value as {
      query: jest.Mock;
      connect: jest.Mock;
    };
    const release = jest.fn();
    const fakeClient = { query: jest.fn(), release };
    instance.connect.mockResolvedValueOnce(fakeClient);

    await expect(
      service.transaction(async () => 'ok'),
    ).resolves.toBe('ok');
    expect(release).toHaveBeenCalled();
  });

  it('onModuleDestroy cierra el pool', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config);

    const instance = mockedPool.mock.results[0].value as { end: jest.Mock };
    await service.onModuleDestroy();

    expect(instance.end).toHaveBeenCalled();
  });
});
