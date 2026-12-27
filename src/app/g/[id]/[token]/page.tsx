import type { Metadata } from 'next';
import { Crumbo } from '@/components/Crumbo';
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
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute top-0 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-coin/30 blur-3xl" />
        </div>
        <span className="flex items-center gap-2.5">
          <LogoMark size={38} />
          <span className="font-display text-2xl leading-none font-semibold">Crumbs</span>
        </span>
        <div className="card mt-7 flex w-full max-w-md flex-col items-center p-7 sm:p-8">
          <Crumbo mood="shocked" size={104} />
          <p className="mt-2 font-display text-lg font-semibold text-owe">Sad crumbs.</p>
          <span className="mt-3 flex h-12 w-12 items-center justify-center rounded-[16px] border-2 border-ink bg-paper-deep text-ink">
            <Icon name="link" size={24} />
          </span>
          <h1 className="mt-4 font-display text-[clamp(2rem,6vw,2.6rem)] leading-tight font-semibold">
            This link isn’t active
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed font-medium text-ink-soft">
            {errorMessage ?? 'This invite link is no longer valid. Ask the organiser for a new link.'}
          </p>
        </div>
        <p className="mt-6 text-xs font-semibold text-ink-soft">Crumbs</p>
      </div>
    );
  }

  return <GuestView view={view} />;
}
