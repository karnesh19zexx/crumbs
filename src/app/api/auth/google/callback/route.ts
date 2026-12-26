import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { signInWithGoogle } from '@/server/auth';
import {
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  exchangeGoogleCode,
  fetchGoogleProfile,
  getGoogleConfig,
  stateMatches,
} from '@/server/google-oauth';
import { startSession } from '@/server/session';

function clearOAuthCookies(res: NextResponse) {
  const options = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  };
  res.cookies.set(OAUTH_STATE_COOKIE, '', options);
  res.cookies.set(OAUTH_VERIFIER_COOKIE, '', options);
  return res;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const config = getGoogleConfig();
  const base = config?.appUrl ?? url.origin;

  const fail = (code: string) => {
    const res = NextResponse.redirect(new URL(`/signin?error=${code}`, base));
    return clearOAuthCookies(res);
  };

  const googleError = url.searchParams.get('error');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const store = await cookies();
  const savedState = store.get(OAUTH_STATE_COOKIE)?.value;
  const verifier = store.get(OAUTH_VERIFIER_COOKIE)?.value;

  if (googleError) return fail('google_cancelled');
  if (!config) return fail('google_unavailable');
  if (!code || !stateMatches(savedState, state)) return fail('google_state');
  if (!verifier) return fail('google_state');

  let profile;
  try {
    const accessToken = await exchangeGoogleCode(config, code, verifier);
    profile = await fetchGoogleProfile(accessToken);
  } catch {
    return fail('google_failed');
  }

  try {
    const result = await signInWithGoogle(profile);
    if (!result.ok) {
      return fail(result.reason === 'existing_password_account' ? 'google_exists' : 'google_in_use');
    }
    await startSession(result.user.id);
    const res = NextResponse.redirect(new URL('/dashboard', base));
    return clearOAuthCookies(res);
  } catch (error) {
    console.error(error);
    return fail('google_failed');
  }
}
