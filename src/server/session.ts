import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual, randomBytes, scryptSync } from 'node:crypto';

const COOKIE_NAME = 'crumbs_session';
const SESSION_DAYS = 30;

export type SessionUser = { id: string; email: string; name: string };

/** Reads a required secret from the environment. Dev uses a fixed local fallback. */
export function requireSecret(name: 'SESSION_SECRET' | 'INVITE_SECRET', devFallback: string): string {
  const secret = process.env[name];
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`${name} must be set in production.`);
    }
    return devFallback;
  }
  return secret;
}

export function sessionSecret(): string {
  return requireSecret('SESSION_SECRET', 'crumbs-dev-session-secret');
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const actual = scryptSync(password, salt, 32);
  const wanted = Buffer.from(expected, 'hex');
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

function sign(value: string): string {
  return createHmac('sha256', sessionSecret()).update(value).digest('base64url');
}

export function createSessionToken(userId: string, now = Date.now()): string {
  const exp = now + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const payload = `${userId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string, now = Date.now()): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, expRaw, sig] = parts;
  const exp = Number(expRaw);
  if (!userId || !Number.isFinite(exp) || exp < now) return null;
  const expected = Buffer.from(sign(`${userId}.${expRaw}`));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return userId;
}

export async function startSession(userId: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, createSessionToken(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const store = await cookies();
    const token = store.get(COOKIE_NAME)?.value;
    if (!token) return null;
    const userId = verifySessionToken(token);
    if (!userId) return null;
    const { getDb } = await import('@/db');
    const { users } = await import('@/db/schema');
    const { eq } = await import('drizzle-orm');
    const db = await getDb();
    const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!row) return null;
    return { id: row.id, email: row.email, name: row.name };
  } catch {
    return null;
  }
}
