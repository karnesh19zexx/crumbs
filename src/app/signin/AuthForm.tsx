'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { apiRequest } from '@/lib/api';

export function AuthForm({ initialMode, initialError = null }: { initialMode: 'signin' | 'signup'; initialError?: string | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === 'signup' && name.trim().length < 2) {
      setError('Enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError('Use at least 8 characters for your password.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        await apiRequest('/api/auth/signup', { method: 'POST', body: { name, email, password } });
      } else {
        await apiRequest('/api/auth/signin', { method: 'POST', body: { email, password } });
      }
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="card w-full max-w-md p-6 sm:p-8">
      <div className="flex rounded-full bg-paper p-1" role="tablist" aria-label="Account mode">
        {(['signin', 'signup'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition ${
              mode === m ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            {m === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        ))}
      </div>

      <div className="mt-6">
        <h1 className="font-display text-3xl leading-tight">{mode === 'signin' ? 'Welcome back' : 'Create your organiser account'}</h1>
        <p className="mt-1.5 text-sm text-muted">
          {mode === 'signin'
            ? 'Sign in to manage your groups, expenses and payments.'
            : 'Only you sign in. Friends join with a link — no account needed.'}
        </p>
      </div>

      <div className="mt-6 space-y-4">
        <a href="/api/auth/google/start" className="btn w-full gap-2.5 border border-line bg-white py-3 font-semibold text-ink hover:bg-paper">
          <GoogleMark />
          Continue with Google
        </a>
        <p className="text-center text-xs text-muted">With Google you do not need a password.</p>
        <div className="flex items-center gap-3 text-xs font-medium text-muted">
          <span className="h-px flex-1 bg-line" />
          or use email
          <span className="h-px flex-1 bg-line" />
        </div>
      </div>

      <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
        {mode === 'signup' ? (
          <div>
            <label htmlFor="auth-name" className="label">
              Your name
            </label>
            <input
              id="auth-name"
              className="input"
              autoComplete="name"
              placeholder="e.g. Ravi Kumar"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
            />
          </div>
        ) : null}
        <div>
          <label htmlFor="auth-email" className="label">
            Email
          </label>
          <input
            id="auth-email"
            className="input"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={120}
          />
        </div>
        <div>
          <label htmlFor="auth-password" className="label">
            Password
          </label>
          <input
            id="auth-password"
            className="input"
            type="password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={100}
          />
        </div>

        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            <Icon name="info" size={16} className="mt-0.5 shrink-0" />
            {error}
          </p>
        ) : null}

        <button type="submit" disabled={busy} className="btn btn-primary w-full py-3">
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          {!busy ? <Icon name="arrow-right" size={16} /> : null}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        {mode === 'signin' ? (
          <>
            New here?{' '}
            <button type="button" className="font-semibold text-accent-dark underline-offset-2 hover:underline" onClick={() => setMode('signup')}>
              Create an account
            </button>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <button type="button" className="font-semibold text-accent-dark underline-offset-2 hover:underline" onClick={() => setMode('signin')}>
              Sign in
            </button>
          </>
        )}
      </p>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted">
        <Icon name="lock" size={13} />
        Passwords are stored as salted hashes.
      </p>
      <p className="mt-2 text-center text-xs text-muted">
        Google sign-in only uses your name, email and Google account ID.
      </p>
      <p className="mt-2 text-center text-xs text-muted">
        <Link href="/" className="hover:text-ink">
          ← Back to home
        </Link>
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.2v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4.1-3.1z" />
      <path fill="#EA4335" d="M12 4.7c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.6 11.6 0 0 0 12 0 12 12 0 0 0 1.2 6.6l4.1 3.1c.9-2.9 3.6-5 6.7-5z" />
    </svg>
  );
}
