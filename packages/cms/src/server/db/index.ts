import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { instrumentPg } from './instrumentation';

// Instrument pg before any client or pool is created so the application pool
// and the separate pg-boss pool both emit database spans.
instrumentPg();

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Force UTC session timezone on every connection so defaultNow() and all
// timestamp handling are independent of the database server's configured
// timezone. Timestamps are stored as UTC everywhere; conversion to the
// configured site timezone happens only at the presentation edge.
pool.on('connect', (client) => {
  void client.query("SET TIME ZONE 'UTC'");
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

export const db = drizzle(pool, { schema });

export * from './schema';

export async function closePool() {
  await pool.end();
}

export async function testConnection() {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
    return true;
  } finally {
    client.release();
  }
}