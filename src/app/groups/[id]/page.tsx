import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AppHeader } from '@/components/AppHeader';
import { GroupView } from '@/components/group/GroupView';
import { Icon } from '@/components/icons';
import type { GroupView as GroupViewData } from '@/lib/types';
import { AppError } from '@/server/errors';
import { getOwnerView } from '@/server/groups';
import { getCurrentUser } from '@/server/session';

export const metadata: Metadata = { title: 'Group' };

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentUser();
  if (!session) redirect('/signin');
  const { id } = await params;
  const user = { id: session.id, name: session.name, email: session.email };

  let view: GroupViewData | null = null;
  let errorMessage: string | null = null;
  try {
    view = await getOwnerView(user, id);
  } catch (error) {
    if (error instanceof AppError) errorMessage = error.message;
    else throw error;
  }

  if (!view) {
    return (
      <>
        <AppHeader user={user} backHref={{ href: '/dashboard', label: 'All groups' }} />
        <main className="mx-auto flex w-full max-w-md flex-col items-center px-5 py-24 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-paper-deep text-ink-soft">
            <Icon name="lock" size={26} />
          </span>
          <h1 className="mt-5 font-display text-3xl">Can’t open this group</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{errorMessage ?? 'This group is not available.'}</p>
          <Link href="/dashboard" className="btn btn-primary mt-6">
            Back to your groups
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      <AppHeader user={user} backHref={{ href: '/dashboard', label: 'All groups' }} />
      <GroupView view={view} appUrl={process.env.APP_URL ?? null} />
    </>
  );
}
