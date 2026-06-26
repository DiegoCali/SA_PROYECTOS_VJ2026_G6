import { DatabaseService } from '../auth/services/database.service';
import { ConfigService } from '@nestjs/config';

describe('DatabaseService', () => {
  const buildConfig = (overrides: Record<string, unknown> = {}) => ({
    get: jest.fn((key: string) => {
      const values: Record<string, unknown> = {
        'db.host': 'localhost',
        'db.port': 5432,
        'db.user': 'user',
        'db.password': 'pwd',
        'db.database': 'db',
        ...overrides,
      };
      return values[key];
    }),
  });

  it('forwards query text and params to underlying pool', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config as never);
    const querySpy = jest
      .spyOn((service as unknown as { pool: { query: jest.Mock } }).pool, 'query')
      .mockResolvedValueOnce({ rows: [] });
    const result = await service.query<{ id: string }>('SELECT $1::text AS id', ['x']);
    expect(querySpy).toHaveBeenCalledWith('SELECT $1::text AS id', ['x']);
    expect(result).toEqual({ rows: [] });
  });

  it('uses empty params array when none provided', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config as never);
    const querySpy = jest
      .spyOn((service as unknown as { pool: { query: jest.Mock } }).pool, 'query')
      .mockResolvedValueOnce({ rows: [] });
    await service.query('SELECT 1');
    expect(querySpy).toHaveBeenCalledWith('SELECT 1', []);
  });

  it('transaction commits when work succeeds', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config as never);
    const client = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql === 'BEGIN' || sql === 'COMMIT') return Promise.resolve({ rows: [] });
        return Promise.resolve({ rows: [{ ok: 1 }] });
      }),
      release: jest.fn(),
    };
    jest
      .spyOn((service as unknown as { pool: { connect: jest.Mock } }).pool, 'connect')
      .mockResolvedValueOnce(client);

    const result = await service.transaction(async (c) => {
      const r = await c.query('SELECT 1');
      return r.rows[0];
    });

    expect(result).toEqual({ ok: 1 });
    expect(client.query).toHaveBeenCalledWith('BEGIN');
    expect(client.query).toHaveBeenCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalled();
  });

  it('transaction rolls back and rethrows when work fails', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config as never);
    const client = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql === 'BEGIN' || sql === 'ROLLBACK') return Promise.resolve({ rows: [] });
        return Promise.resolve({ rows: [] });
      }),
      release: jest.fn(),
    };
    jest
      .spyOn((service as unknown as { pool: { connect: jest.Mock } }).pool, 'connect')
      .mockResolvedValueOnce(client);

    await expect(
      service.transaction(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });

  it('releases client even when work throws', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config as never);
    const client = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql === 'BEGIN' || sql === 'ROLLBACK') return Promise.resolve({ rows: [] });
        return Promise.resolve({ rows: [] });
      }),
      release: jest.fn(),
    };
    jest
      .spyOn((service as unknown as { pool: { connect: jest.Mock } }).pool, 'connect')
      .mockResolvedValueOnce(client);
    await expect(service.transaction(async () => { throw new Error('x'); })).rejects.toThrow();
    expect(client.release).toHaveBeenCalled();
  });

  it('onModuleDestroy ends the pool', async () => {
    const config = buildConfig();
    const service = new DatabaseService(config as never);
    const end = jest
      .spyOn((service as unknown as { pool: { end: jest.Mock } }).pool, 'end')
      .mockResolvedValueOnce(undefined);
    await service.onModuleDestroy();
    expect(end).toHaveBeenCalled();
  });

  it('reads db config keys from ConfigService', () => {
    const config = buildConfig({
      'db.host': 'remote-host',
      'db.port': 6543,
      'db.user': 'admin',
      'db.password': 'secret',
      'db.database': 'app',
    });
    new DatabaseService(config as unknown as ConfigService);
    expect(config.get).toHaveBeenCalledWith('db.host');
    expect(config.get).toHaveBeenCalledWith('db.port');
    expect(config.get).toHaveBeenCalledWith('db.user');
    expect(config.get).toHaveBeenCalledWith('db.password');
    expect(config.get).toHaveBeenCalledWith('db.database');
  });
});
