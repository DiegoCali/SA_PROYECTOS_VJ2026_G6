import { cleanupInactiveUsers, getCleanupConfig } from '../maintenance/run-inactive-user-cleanup';

describe('inactive user cleanup', () => {
  it('uses safe defaults for cleanup configuration', () => {
    const config = getCleanupConfig({});

    expect(config).toEqual({
      inactiveDays: 7,
      batchSize: 100,
      dryRun: false,
    });
  });

  it('does not delete users in dry-run mode', async () => {
    const client = mockClient([
      { rows: [{ candidates: 1, deleted: 0, sessions_found: 2 }] },
    ]);

    const result = await cleanupInactiveUsers(client as never, {
      inactiveDays: 7,
      batchSize: 100,
      dryRun: true,
    });

    expect(result).toEqual({ candidates: 1, deleted: 0, sessionsFound: 2 });
    expect(client.query).toHaveBeenCalledWith('SELECT * FROM purgar_usuarios_inactivos($1, $2, $3)', [7, 100, true]);
  });

  it('permanently deletes inactive non-admin users', async () => {
    const client = mockClient([
      { rows: [{ candidates: '1', deleted: '1', sessions_found: '1' }] },
    ]);

    const result = await cleanupInactiveUsers(client as never, {
      inactiveDays: 7,
      batchSize: 100,
      dryRun: false,
    });

    expect(result).toEqual({ candidates: 1, deleted: 1, sessionsFound: 1 });
    expect(client.query).toHaveBeenCalledWith('SELECT * FROM purgar_usuarios_inactivos($1, $2, $3)', [7, 100, false]);
  });

  it('returns zero counts when database function returns no row', async () => {
    const client = mockClient([{ rows: [] }]);

    const result = await cleanupInactiveUsers(client as never, {
      inactiveDays: 7,
      batchSize: 100,
      dryRun: false,
    });

    expect(result).toEqual({ candidates: 0, deleted: 0, sessionsFound: 0 });
  });
});

function mockClient(results: unknown[]) {
  return {
    query: jest.fn().mockImplementation(() => Promise.resolve(results.shift())),
  };
}
