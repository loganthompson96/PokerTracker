import pg from 'pg';
import { databaseConfig } from './config.js';

// Keep DATE columns as 'YYYY-MM-DD'. The default turns them into local-time
// Date objects, which can shift the day.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

export function createPool(config = databaseConfig()) {
  const pool = new pg.Pool({ ...config, max: 5, connectionTimeoutMillis: 10_000 });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', (error) => console.error('Idle database connection failed:', error.message));
  return pool;
}

export async function withTransaction(pool, work) {
  const client = await pool.connect();
  let broken;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch((rollbackError) => {
      broken = rollbackError;
    });
    throw error;
  } finally {
    client.release(broken);
  }
}
