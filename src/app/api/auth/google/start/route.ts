import { NextResponse } from 'next/server';
import {
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  buildGoogleAuthorizationUrl,
  getGoogleConfig,
  newCodeVerifier,
  newOAuthState,
  oauthCookieOptions,
} from '@/server/google-oauth';

export async function GET(req: Request) {
  const config = getGoogleConfig();
  if (!config) {
    return NextResponse.redirect(new URL('/signin?error=google_unavailable', new URL(req.url).origin));
  }

  const state = newOAuthState();
  const codeVerifier = newCodeVerifier();
  const url = buildGoogleAuthorizationUrl(config, state, codeVerifier);

  const res = NextResponse.redirect(url);
  const options = oauthCookieOptions();
  res.cookies.set(OAUTH_STATE_COOKIE, state, options);
  res.cookies.set(OAUTH_VERIFIER_COOKIE, codeVerifier, options);
  return res;
}
