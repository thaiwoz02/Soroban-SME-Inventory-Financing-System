import { Pool, PoolConfig } from 'pg';

const config: PoolConfig = {
  connectionString: process.env['DATABASE_URL'],
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 2_000,
  ssl:
    process.env['NODE_ENV'] === 'production'
      ? { rejectUnauthorized: true }
      : false,
};

export const pool = new Pool(config);

pool.on('error', (err) => {
  console.error('[db] Unexpected pool error:', err);
});

/** Run a query against the pool. */
export async function query<T extends object = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const result = await pool.query<T>(text, params);
  return result.rows;
}

/** Get a dedicated client for transactions. */
export async function getClient() {
  return pool.connect();
}
