import { timingSafeEqual } from 'node:crypto';
import { Google, generateCodeVerifier, generateState } from 'arctic';

/** Only these three scopes are requested from Google. */
export const GOOGLE_SCOPES = ['openid', 'email', 'profile'] as const;

export const OAUTH_STATE_COOKIE = 'crumbs_oauth_state';
export const OAUTH_VERIFIER_COOKIE = 'crumbs_oauth_verifier';
export const OAUTH_COOKIE_MAX_AGE = 10 * 60;

export function oauthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: OAUTH_COOKIE_MAX_AGE,
  };
}

export type GoogleOAuthConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  appUrl: string;
};

/** Reads the Google OAuth settings from the environment. Returns null when Google login is not set up. */
export function getGoogleConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const appUrl = (process.env.APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
  return {
    clientId,
    clientSecret,
    appUrl,
    redirectUri: `${appUrl}/api/auth/google/callback`,
  };
}

export function newOAuthState(): string {
  return generateState();
}

export function newCodeVerifier(): string {
  return generateCodeVerifier();
}

/** Builds Google's authorization URL with state and a PKCE S256 challenge. */
export function buildGoogleAuthorizationUrl(config: GoogleOAuthConfig, state: string, codeVerifier: string): URL {
  const google = new Google(config.clientId, config.clientSecret, config.redirectUri);
  return google.createAuthorizationURL(state, codeVerifier, [...GOOGLE_SCOPES]);
}

/** Compares the state from the callback with the state stored in the cookie. */
export function stateMatches(expected: string | null | undefined, actual: string | null | undefined): boolean {
  if (!expected || !actual) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type GoogleProfile = {
  sub: string;
  email: string;
  name: string;
};

/** Validates the Google userinfo response and returns the fields we store. */
export function normalizeGoogleProfile(payload: unknown): GoogleProfile | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = payload as Record<string, unknown>;
  const sub = typeof data.sub === 'string' ? data.sub.trim() : '';
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  if (!sub) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  if (data.email_verified !== true && data.email_verified !== 'true') return null;
  const rawName = typeof data.name === 'string' ? data.name.trim() : '';
  const name = (rawName || email.split('@')[0] || 'Friend').slice(0, 60);
  return { sub, email, name };
}

/** Exchanges the authorization code (with the PKCE verifier) for an access token. */
export async function exchangeGoogleCode(config: GoogleOAuthConfig, code: string, codeVerifier: string): Promise<string> {
  const google = new Google(config.clientId, config.clientSecret, config.redirectUri);
  const tokens = await google.validateAuthorizationCode(code, codeVerifier);
  return tokens.accessToken();
}

/** Reads the Google profile for an access token from the OpenID Connect userinfo endpoint. */
export async function fetchGoogleProfile(accessToken: string): Promise<GoogleProfile> {
  const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Google profile request failed.');
  const profile = normalizeGoogleProfile(await res.json());
  if (!profile) throw new Error('Google returned an incomplete profile.');
  return profile;
}

export type GoogleAccountRow = {
  id: string;
  email: string;
  name: string;
  googleSub: string | null;
} | null;

export type GoogleAccountDecision =
  | { type: 'signin'; userId: string }
  | { type: 'create' }
  | { type: 'existing_password_account' }
  | { type: 'email_in_use' };

/**
 * Decides what a Google login may do.
 * Users are matched by Google's `sub`. A Google login is never linked to an
 * existing password account with the same email, because we do not verify those emails.
 */
export function decideGoogleAccount(input: { bySub: GoogleAccountRow; byEmail: GoogleAccountRow }): GoogleAccountDecision {
  if (input.bySub) return { type: 'signin', userId: input.bySub.id };
  if (input.byEmail) {
    return input.byEmail.googleSub ? { type: 'email_in_use' } : { type: 'existing_password_account' };
  }
  return { type: 'create' };
}
