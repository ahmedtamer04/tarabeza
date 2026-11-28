import { createClient } from '@libsql/client';
import fs from 'node:fs';
import { SCHEMA } from './schema.js';

// One client + one init promise per server process (survives Next.js hot reload).
const g = globalThis;
const state = (g.__tarabezaDb ||= { client: null, ready: null });

function makeClient() {
  const url = process.env.TURSO_DATABASE_URL;
  if (url) {
    return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });
  }
  if (process.env.VERCEL) {
    // Vercel's filesystem is read-only except /tmp, and /tmp is wiped often.
    // This only keeps a demo alive; use Turso (TURSO_DATABASE_URL) for real data.
    console.warn('[tarabeza] TURSO_DATABASE_URL is not set - using an ephemeral demo database in /tmp.');
    return createClient({ url: 'file:/tmp/tarabeza.db' });
  }
  fs.mkdirSync('data', { recursive: true });
  return createClient({ url: 'file:data/tarabeza.db' });
}

export function client() {
  if (!state.client) state.client = makeClient();
  return state.client;
}

function toObjects(rs) {
  const cols = rs.columns;
  return rs.rows.map((r) => {
    const o = {};
    for (let i = 0; i < cols.length; i++) o[cols[i]] = r[i];
    return o;
  });
}

export async function q(sql, args = []) {
  const rs = await client().execute({ sql, args });
  return toObjects(rs);
}

export async function one(sql, args = []) {
  const rows = await q(sql, args);
  return rows[0] || null;
}

export async function run(sql, args = []) {
  const rs = await client().execute({ sql, args });
  return { id: rs.lastInsertRowid != null ? Number(rs.lastInsertRowid) : null, changes: rs.rowsAffected };
}

/** Run many statements atomically. stmts: [{ sql, args }] */
export async function tx(stmts) {
  if (!stmts.length) return [];
  return client().batch(stmts, 'write');
}

export const S = (sql, args = []) => ({ sql, args });

async function init() {
  // Every statement in SCHEMA is IF NOT EXISTS, so running it on each cold start is safe
  // and means new tables added in later versions appear automatically.
  await client().executeMultiple(SCHEMA);
  const { seedIfEmpty } = await import('./seed.js');
  await seedIfEmpty();
}

/** Makes sure the schema exists and the database is seeded. Cheap after the first call. */
export function ready() {
  if (!state.ready) {
    state.ready = init().catch((e) => {
      state.ready = null;
      throw e;
    });
  }
  return state.ready;
}

export async function resetDatabase() {
  const c = client();
  const tables = await q("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  for (const t of tables) await c.execute(`DROP TABLE IF EXISTS "${t.name}"`);
  state.ready = null;
}
