import type { Config } from 'drizzle-kit';

try {
  process.loadEnvFile('.env.local');
} catch {
  // No local env file; rely on the shell environment.
}

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.MIGRATION_URL || process.env.DATABASE_URL || '',
  },
} satisfies Config;
