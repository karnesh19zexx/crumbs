import { lt, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { rateLimits } from '@/db/schema';

/** Fixed-window rate limiter stored in Postgres (`rate_limits`), safe across serverless instances. */

const DAY_MS = 24 * 60 * 60 * 1000;

export async function checkRateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const db = await getDb();
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);

  const [row] = await db
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.windowStart} = excluded.window_start THEN ${rateLimits.count} + 1 ELSE 1 END`,
        windowStart,
      },
    })
    .returning({ count: rateLimits.count });

  // Drop stale buckets now and then so the table stays small.
  if (Math.random() < 0.01) {
    await db
      .delete(rateLimits)
      .where(lt(rateLimits.windowStart, new Date(now - DAY_MS)))
      .catch(() => {});
  }

  return (row?.count ?? 1) <= limit;
}

export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'local';
}
