import postgres from 'postgres';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from './schema';

export type Db = PostgresJsDatabase<typeof schema>;

type Holder = {
  __crumbsDb?: { sql: ReturnType<typeof postgres>; db: Db; url: string };
};

const holder = globalThis as unknown as Holder;

/**
 * Returns the Drizzle client for the Supabase Postgres database.
 * The client is created lazily so builds never need a database connection.
 * `prepare: false` is required for the Supabase transaction pooler (port 6543).
 */
export async function getDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set. Add your Supabase transaction pooler connection string to the environment.');
  }
  const existing = holder.__crumbsDb;
  if (existing && existing.url === url) return existing.db;
  if (existing) {
    void existing.sql.end({ timeout: 1 }).catch(() => {});
  }
  // `max: 1` deadlocks when the dashboard runs queries in parallel (Promise.all),
  // so keep a small pool. The Supabase pooler multiplexes these connections.
  const sql = postgres(url, { prepare: false, max: 5, idle_timeout: 20, connect_timeout: 10 });
  const db = drizzle(sql, { schema });
  holder.__crumbsDb = { sql, db, url };
  return db;
}

export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  let out = '';
  for (const b of bytes) out += b.toString(36).padStart(2, '0');
  return out.slice(0, 12);
}
