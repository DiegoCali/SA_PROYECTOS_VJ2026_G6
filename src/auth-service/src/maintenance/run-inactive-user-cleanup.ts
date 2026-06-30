import { Pool, PoolClient } from 'pg';

export interface CleanupConfig {
  inactiveDays: number;
  batchSize: number;
  dryRun: boolean;
}

export interface CleanupResult {
  candidates: number;
  deleted: number;
  sessionsFound: number;
}

interface CleanupFunctionRow {
  candidates: number | string;
  deleted: number | string;
  sessions_found: number | string;
}

export function getCleanupConfig(env: NodeJS.ProcessEnv = process.env): CleanupConfig {
  return {
    inactiveDays: readPositiveInt(env.AUTH_CLEANUP_INACTIVE_DAYS, 7),
    batchSize: readPositiveInt(env.AUTH_CLEANUP_BATCH_SIZE, 100),
    dryRun: (env.AUTH_CLEANUP_DRY_RUN || 'false').toLowerCase() === 'true',
  };
}

export async function cleanupInactiveUsers(client: PoolClient, config: CleanupConfig): Promise<CleanupResult> {
  const result = await client.query<CleanupFunctionRow>(
    'SELECT * FROM purgar_usuarios_inactivos($1, $2, $3)',
    [config.inactiveDays, config.batchSize, config.dryRun],
  );
  const row = result.rows[0];

  return {
    candidates: Number(row?.candidates || 0),
    deleted: Number(row?.deleted || 0),
    sessionsFound: Number(row?.sessions_found || 0),
  };
}

async function main() {
  const config = getCleanupConfig();
  const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: readPositiveInt(process.env.DB_PORT, 5432),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'auth_service_db',
  });

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await cleanupInactiveUsers(client, config);
    await client.query('COMMIT');

    console.log(
      JSON.stringify({
        task: 'inactive-user-cleanup',
        inactiveDays: config.inactiveDays,
        batchSize: config.batchSize,
        dryRun: config.dryRun,
        ...result,
      }),
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('inactive-user-cleanup failed', error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

function readPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

if (require.main === module) {
  void main();
}
