import { eq } from 'drizzle-orm';
import { getDb, newId } from '@/db';
import { users } from '@/db/schema';
import { conflict, unauthorized, badRequest } from './errors';
import { decideGoogleAccount, type GoogleProfile } from './google-oauth';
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

  const user = {
    id: newId(),
    name,
    email,
    passwordHash: hashPassword(input.password),
    googleSub: null,
    createdAt: new Date(),
  };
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
  if (row && !row.passwordHash) {
    throw unauthorized('This account uses Google sign-in. Choose “Continue with Google”.');
  }
  if (!row || !verifyPassword(input.password, row.passwordHash!)) {
    throw unauthorized('That email and password do not match.');
  }
  return { id: row.id, name: row.name, email: row.email };
}

export type GoogleSignInResult =
  | { ok: true; user: SessionUser }
  | { ok: false; reason: 'existing_password_account' | 'email_in_use' };

/**
 * Signs in with a Google profile. Users are matched by Google's `sub` only.
 * A Google login is never linked to an existing password account with the same email.
 */
export async function signInWithGoogle(profile: GoogleProfile): Promise<GoogleSignInResult> {
  const db = await getDb();
  const [bySub] = await db.select().from(users).where(eq(users.googleSub, profile.sub)).limit(1);
  const [byEmail] = await db.select().from(users).where(eq(users.email, profile.email)).limit(1);

  const decision = decideGoogleAccount({
    bySub: bySub ? { id: bySub.id, email: bySub.email, name: bySub.name, googleSub: bySub.googleSub } : null,
    byEmail: byEmail ? { id: byEmail.id, email: byEmail.email, name: byEmail.name, googleSub: byEmail.googleSub } : null,
  });

  if (decision.type === 'signin' && bySub) {
    return { ok: true, user: { id: bySub.id, name: bySub.name, email: bySub.email } };
  }
  if (decision.type === 'existing_password_account') return { ok: false, reason: 'existing_password_account' };
  if (decision.type === 'email_in_use') return { ok: false, reason: 'email_in_use' };

  const user = {
    id: newId(),
    name: profile.name,
    email: profile.email,
    passwordHash: null,
    googleSub: profile.sub,
    createdAt: new Date(),
  };
  try {
    await db.insert(users).values(user);
  } catch (error) {
    if (isUniqueError(error)) {
      // A parallel login or signup created the row first. Only sign in if the Google `sub` matches.
      const [again] = await db.select().from(users).where(eq(users.googleSub, profile.sub)).limit(1);
      if (again) return { ok: true, user: { id: again.id, name: again.name, email: again.email } };
      return { ok: false, reason: 'email_in_use' };
    }
    throw error;
  }
  return { ok: true, user: { id: user.id, name: user.name, email: user.email } };
}
