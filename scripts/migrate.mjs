// Runs the SQL migrations in ./drizzle against the database in MIGRATION_URL.
// Use the Supabase session pooler string (port 5432) for migrations.
import path from 'node:path';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';

try {
  process.loadEnvFile('.env.local');
} catch {
  // No local env file; rely on the shell environment.
}

const url = process.env.MIGRATION_URL || process.env.DATABASE_URL;
if (!url) {
  console.error('Set MIGRATION_URL to your Supabase session pooler connection string (port 5432).');
  process.exit(1);
}

const client = postgres(url, { max: 1, onnotice: () => {} });
const db = drizzle(client);

console.log('Running Crumbs migrations…');
await migrate(db, { migrationsFolder: path.resolve('drizzle') });
await client.end();
console.log('Migrations are up to date.');
