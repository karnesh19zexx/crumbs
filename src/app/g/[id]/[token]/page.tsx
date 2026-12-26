import type { Metadata } from 'next';
import { GuestView } from '@/components/guest/GuestView';
import { Icon, LogoMark } from '@/components/icons';
import type { GroupView as GroupViewData } from '@/lib/types';
import { AppError } from '@/server/errors';
import { getGuestView } from '@/server/groups';

export const metadata: Metadata = {
  title: 'Settle up',
  robots: { index: false, follow: false },
};

export default async function GuestPage({ params }: { params: Promise<{ id: string; token: string }> }) {
  const { id, token } = await params;
  let view: GroupViewData | null = null;
  let errorMessage: string | null = null;
  try {
    view = await getGuestView(id, token);
  } catch (error) {
    if (error instanceof AppError) errorMessage = error.message;
    else throw error;
  }

  if (!view) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center px-5 py-16 text-center">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute top-0 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-accent/10 blur-3xl" />
        </div>
        <LogoMark size={44} />
        <span className="mt-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-paper-deep text-ink-soft">
          <Icon name="link" size={26} />
        </span>
        <h1 className="mt-5 font-display text-[clamp(2rem,6vw,2.75rem)] leading-tight">This link isn’t active</h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
          {errorMessage ?? 'This invite link is no longer valid. Ask the organiser for a new link.'}
        </p>
        <p className="mt-8 text-xs text-muted">Crumbs</p>
      </div>
    );
  }

  return <GuestView view={view} />;
}
