'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { SessionUserView } from '@/lib/types';
import { Icon, LogoMark } from './icons';
import { SoundToggle } from './SoundToggle';

export function AppHeader({ user, backHref }: { user: SessionUserView; backHref?: { href: string; label: string } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await apiRequest('/api/auth/signout', { method: 'POST' });
    } catch {
      // The session cookie may already be gone; go home either way.
    }
    router.push('/');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2.5" aria-label="Crumbs home">
            <LogoMark size={32} />
            <span className="hidden font-display text-xl leading-none tracking-tight sm:inline">Crumbs</span>
          </Link>
          {backHref ? (
            <>
              <span className="text-line-strong sm:ml-1" aria-hidden="true">
                /
              </span>
              <Link
                href={backHref.href}
                className="inline-flex min-w-0 items-center gap-1.5 truncate rounded-full px-2 py-1 text-sm font-medium text-ink-soft transition hover:bg-surface hover:text-ink"
              >
                <Icon name="arrow-left" size={15} />
                <span className="truncate">{backHref.label}</span>
              </Link>
            </>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden max-w-[14rem] truncate text-sm text-muted md:inline" title={user.email}>
            {user.name}
          </span>
          <SoundToggle />
          <button type="button" onClick={signOut} disabled={busy} className="btn btn-ghost btn-sm">
            <Icon name="logout" size={14} />
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
    </header>
  );
}
