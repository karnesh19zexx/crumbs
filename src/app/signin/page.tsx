import { redirect } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Icon, LogoMark } from '@/components/icons';
import { getCurrentUser } from '@/server/session';
import { AuthForm } from './AuthForm';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');
  const { mode } = await searchParams;
  const initialMode = mode === 'signup' ? 'signup' : 'signin';

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      {/* Brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-white lg:flex xl:p-14">
        <div aria-hidden="true" className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-accent/30 blur-3xl" />
        <div aria-hidden="true" className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-violet/30 blur-3xl" />
        <Link href="/" className="relative flex items-center gap-3">
          <LogoMark size={36} />
          <span className="font-display text-2xl leading-none">Crumbs</span>
        </Link>
        <div className="relative max-w-md">
          <p className="font-display text-[clamp(2.4rem,3.6vw,3.4rem)] leading-[1.04] tracking-[-0.015em]">
            Shared expenses, <span className="text-leaf-bright italic">settled fairly.</span>
          </p>
          <ul className="mt-8 space-y-3 text-[0.95rem] text-white/75">
            <li className="flex items-center gap-2.5">
              <Icon name="check" size={16} className="text-leaf-bright" />
              Friends join with one link, no sign-up
            </li>
            <li className="flex items-center gap-2.5">
              <Icon name="check" size={16} className="text-leaf-bright" />
              Split equally, by exact amount or by ratio
            </li>
            <li className="flex items-center gap-2.5">
              <Icon name="check" size={16} className="text-leaf-bright" />
              Payments settle through UPI, confirmed by you
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-white/45">Crumbs never holds money. Payments go directly through UPI.</p>
      </aside>

      {/* Form panel */}
      <main className="relative flex flex-col items-center justify-center px-5 py-12">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 bg-gradient-to-b from-accent/10 to-transparent lg:hidden" />
        <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden" aria-label="Crumbs home">
          <LogoMark size={34} />
          <span className="font-display text-2xl leading-none">Crumbs</span>
        </Link>
        <AuthForm initialMode={initialMode} />
      </main>
    </div>
  );
}
