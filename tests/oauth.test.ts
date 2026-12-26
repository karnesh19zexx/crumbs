import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  GOOGLE_SCOPES,
  buildGoogleAuthorizationUrl,
  decideGoogleAccount,
  newCodeVerifier,
  newOAuthState,
  normalizeGoogleProfile,
  stateMatches,
  type GoogleOAuthConfig,
} from '@/server/google-oauth';

const config: GoogleOAuthConfig = {
  clientId: 'client-id.apps.googleusercontent.com',
  clientSecret: 'client-secret',
  redirectUri: 'https://crumbs.example.com/api/auth/google/callback',
  appUrl: 'https://crumbs.example.com',
};

describe('Google OAuth authorization URL', () => {
  it('uses PKCE S256, the state, and only openid email profile scopes', () => {
    const state = newOAuthState();
    const verifier = newCodeVerifier();
    const url = buildGoogleAuthorizationUrl(config, state, verifier);

    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    const params = url.searchParams;
    expect(params.get('response_type')).toBe('code');
    expect(params.get('client_id')).toBe(config.clientId);
    expect(params.get('redirect_uri')).toBe(config.redirectUri);
    expect(params.get('state')).toBe(state);
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(params.get('scope')?.split(' ').sort()).toEqual(['email', 'openid', 'profile']);
    expect(GOOGLE_SCOPES).toEqual(['openid', 'email', 'profile']);

    const expectedChallenge = createHash('sha256').update(verifier).digest('base64url');
    expect(params.get('code_challenge')).toBe(expectedChallenge);
  });

  it('generates a different state and verifier on every start', () => {
    expect(newOAuthState()).not.toBe(newOAuthState());
    expect(newCodeVerifier()).not.toBe(newCodeVerifier());
  });
});

describe('OAuth state check', () => {
  it('accepts only the matching state', () => {
    const state = newOAuthState();
    expect(stateMatches(state, state)).toBe(true);
    expect(stateMatches(state, newOAuthState())).toBe(false);
    expect(stateMatches(state, state + 'x')).toBe(false);
    expect(stateMatches(undefined, state)).toBe(false);
    expect(stateMatches(state, undefined)).toBe(false);
    expect(stateMatches('', '')).toBe(false);
  });
});

describe('normalizeGoogleProfile', () => {
  it('keeps sub, verified email and name', () => {
    const profile = normalizeGoogleProfile({
      sub: '1098765432',
      email: 'Ravi@Example.com',
      email_verified: true,
      name: 'Ravi Kumar',
    });
    expect(profile).toEqual({ sub: '1098765432', email: 'ravi@example.com', name: 'Ravi Kumar' });
  });

  it('falls back to the email name and rejects bad or unverified profiles', () => {
    expect(normalizeGoogleProfile({ sub: '1', email: 'ravi@example.com', email_verified: true })?.name).toBe('ravi');
    expect(normalizeGoogleProfile({ sub: '1', email: 'ravi@example.com', email_verified: false })).toBeNull();
    expect(normalizeGoogleProfile({ sub: '1', email: 'not-an-email', email_verified: true })).toBeNull();
    expect(normalizeGoogleProfile({ email: 'ravi@example.com', email_verified: true })).toBeNull();
    expect(normalizeGoogleProfile(null)).toBeNull();
  });
});

describe('decideGoogleAccount', () => {
  const passwordAccount = { id: 'u1', email: 'ravi@example.com', name: 'Ravi', googleSub: null };
  const googleAccount = { id: 'u2', email: 'ravi@example.com', name: 'Ravi', googleSub: 'sub-2' };

  it('signs in an existing Google account by sub', () => {
    const bySub = { id: 'u2', email: 'old@example.com', name: 'Ravi', googleSub: 'sub-2' };
    expect(decideGoogleAccount({ bySub, byEmail: null })).toEqual({ type: 'signin', userId: 'u2' });
  });

  it('does not auto-link a Google login to a password account with the same email', () => {
    expect(decideGoogleAccount({ bySub: null, byEmail: passwordAccount })).toEqual({
      type: 'existing_password_account',
    });
  });

  it('rejects an email already linked to another Google sub', () => {
    expect(decideGoogleAccount({ bySub: null, byEmail: googleAccount })).toEqual({ type: 'email_in_use' });
  });

  it('creates a new account when neither sub nor email exists', () => {
    expect(decideGoogleAccount({ bySub: null, byEmail: null })).toEqual({ type: 'create' });
  });

  it('signs in by sub even if the Google email changed', () => {
    const bySub = { id: 'u2', email: 'new@example.com', name: 'Ravi', googleSub: 'sub-2' };
    const byEmail = { id: 'u1', email: 'new@example.com', name: 'Other', googleSub: null };
    expect(decideGoogleAccount({ bySub, byEmail })).toEqual({ type: 'signin', userId: 'u2' });
  });
});
