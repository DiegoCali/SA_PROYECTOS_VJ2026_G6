import { Pool, PoolClient, QueryResult } from 'pg';
import env from '../../config/env';

class PostgresConnection {
    private static instance: PostgresConnection;
    private pool: Pool;

    private constructor() {
        this.pool = new Pool({
            host: env.DB_HOST,
            port: env.DB_PORT,
            user: env.DB_USER,
            password: env.DB_PASSWORD,
            database: env.DB_NAME,
            max: 20,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 2000,
        });
    }

    public static getInstance(): PostgresConnection {
        if (!PostgresConnection.instance) {
            PostgresConnection.instance = new PostgresConnection();
        }
        return PostgresConnection.instance;
    }

    async getConnection(): Promise<PoolClient> {
        return await this.pool.connect();
    }

    async query(text: string, params?: any[]): Promise<QueryResult> {
        const start = Date.now();
        const res = await this.pool.query(text, params);
        const duration = Date.now() - start;
        console.log('Executed query', { text, duration, rows: res.rowCount });
        return res;
    }

    async close(): Promise<void> {
        await this.pool.end();
    }
}

export default PostgresConnection.getInstance();