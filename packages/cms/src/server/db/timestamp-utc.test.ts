import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import pg from 'pg';

// Gated on DB reachability, not on DATABASE_URL:
// vitest.setup.ts stubs DATABASE_URL unconditionally and CI has no Postgres,
// so an env-var check would never skip. Probe the connection instead.
const { Client } = pg;

let dbUp = false;
let client: pg.Client;

beforeAll(async () => {
  client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    dbUp = true;
  } catch {
    dbUp = false;
  }
});

afterAll(async () => {
  if (dbUp) {
    await client.query("delete from options where option_key like 'test.tz.utc%'");
    await client.end();
  }
});

describe('timestamp storage', () => {
  it('round-trips a JS Date as the same UTC instant', async () => {
    if (!dbUp) return;
    const known = new Date('2026-06-15T12:00:00.000Z');
    const r = await client.query(
      "insert into options (option_key, option_value, created_at, updated_at) values ($1, $2::jsonb, $3, $3) returning created_at",
      ['test.tz.utc.roundtrip', '{}', known]
    );
    const readback = r.rows[0].created_at;
    expect(readback.getTime()).toBe(known.getTime());
  });

  it('defaultNow() returns a UTC instant', async () => {
    if (!dbUp) return;
    const r = await client.query(
      "insert into options (option_key, option_value) values ($1, $2::jsonb) returning created_at",
      ['test.tz.utc.defaultnow', '{}']
    );
    const readback = r.rows[0].created_at;
    const now = Date.now();
    expect(Math.abs(readback.getTime() - now)).toBeLessThan(10_000);
    // toISOString ends with 'Z' (UTC offset), never with a local offset like '+02:00'
    expect(readback.toISOString().endsWith('Z')).toBe(true);
  });
});
