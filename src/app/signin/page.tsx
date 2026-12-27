import { redirect } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Icon, LogoMark } from '@/components/icons';
import { SoundToggle } from '@/components/SoundToggle';
import { getCurrentUser } from '@/server/session';
import { AuthForm } from './AuthForm';

export const metadata: Metadata = { title: 'Sign in' };

const OAUTH_ERRORS: Record<string, string> = {
  google_exists:
    'An account with this email already exists. Sign in with your email and password. We do not link Google sign-in to a password account automatically.',
  google_in_use: 'This email is already linked to a different Google account. Use the Google account you signed up with.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_state: 'Google sign-in expired. Please try again.',
  google_failed: 'Google sign-in did not work. Please try again.',
  google_unavailable: 'Google sign-in is not set up yet.',
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');
  const { mode, error } = await searchParams;
  const initialMode = mode === 'signup' ? 'signup' : 'signin';
  const initialError = error ? (OAUTH_ERRORS[error] ?? null) : null;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      {/* Brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-on-ink lg:flex xl:p-14">
        <div aria-hidden="true" className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-accent/30 blur-3xl" />
        <div aria-hidden="true" className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-caramel/30 blur-3xl" />
        <Link href="/" className="relative flex items-center gap-3">
          <LogoMark size={36} />
          <span className="font-display text-2xl leading-none">Crumbs</span>
        </Link>
        <div className="relative max-w-md">
          <p className="font-display text-[clamp(2.4rem,3.6vw,3.4rem)] leading-[1.04] tracking-[-0.015em]">
            Shared expenses, <span className="text-green-on-ink italic">settled fairly.</span>
          </p>
          <ul className="mt-8 space-y-3 text-[0.95rem] text-on-ink-soft">
            <li className="flex items-center gap-2.5">
              <Icon name="check" size={16} className="text-green-on-ink" />
              Friends join with one link, no sign-up
            </li>
            <li className="flex items-center gap-2.5">
              <Icon name="check" size={16} className="text-green-on-ink" />
              Split equally, by exact amount or by ratio
            </li>
            <li className="flex items-center gap-2.5">
              <Icon name="check" size={16} className="text-green-on-ink" />
              Payments settle through UPI, confirmed by you
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-on-ink-muted">Crumbs never holds money. Payments go directly through UPI.</p>
      </aside>

      {/* Form panel */}
      <main className="relative flex flex-col items-center justify-center px-5 py-12">
        <SoundToggle className="btn btn-ghost btn-sm absolute top-4 right-4" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 bg-gradient-to-b from-accent/10 to-transparent lg:hidden" />
        <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden" aria-label="Crumbs home">
          <LogoMark size={34} />
          <span className="font-display text-2xl leading-none">Crumbs</span>
        </Link>
        <AuthForm initialMode={initialMode} initialError={initialError} />
      </main>
    </div>
  );
}
