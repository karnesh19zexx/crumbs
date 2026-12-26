import { eq } from 'drizzle-orm';
import { getDb, newId } from '@/db';
import { users } from '@/db/schema';
import { conflict, unauthorized, badRequest } from './errors';
import { hashPassword, verifyPassword, type SessionUser } from './session';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isUniqueError(error: unknown): boolean {
  const e = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const code = e?.code ?? e?.cause?.code;
  return code === '23505' || /duplicate key value|unique constraint/i.test(`${e?.message ?? ''} ${e?.cause?.message ?? ''}`);
}

export async function signUp(input: { name: string; email: string; password: string }): Promise<SessionUser> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (name.length < 2) throw badRequest('Enter your name.');
  if (!EMAIL_RE.test(email)) throw badRequest('Enter a valid email address.');
  if (input.password.length < 8) throw badRequest('Use at least 8 characters for your password.');

  const db = await getDb();
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) throw conflict('An account with this email already exists. Sign in instead.');

  const user = { id: newId(), name, email, passwordHash: hashPassword(input.password), createdAt: new Date() };
  try {
    await db.insert(users).values(user);
  } catch (error) {
    if (isUniqueError(error)) throw conflict('An account with this email already exists. Sign in instead.');
    throw error;
  }
  return { id: user.id, name, email };
}

export async function signIn(input: { email: string; password: string }): Promise<SessionUser> {
  const email = input.email.trim().toLowerCase();
  const db = await getDb();
  const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!row || !verifyPassword(input.password, row.passwordHash)) {
    throw unauthorized('That email and password do not match.');
  }
  return { id: row.id, name: row.name, email: row.email };
}
