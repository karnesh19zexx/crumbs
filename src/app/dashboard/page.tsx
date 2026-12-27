import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AppHeader } from '@/components/AppHeader';
import { Icon } from '@/components/icons';
import { formatInr } from '@/domain/money';
import { formatDateTime } from '@/lib/api';
import { listGroups } from '@/server/groups';
import { getCurrentUser } from '@/server/session';
import { NewGroupDialog } from './NewGroupDialog';

export const metadata: Metadata = { title: 'Your groups' };

export default async function DashboardPage() {
  const session = await getCurrentUser();
  if (!session) redirect('/signin');
  const user = { id: session.id, name: session.name, email: session.email };
  const groups = await listGroups(user);

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-6xl px-5 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Dashboard</p>
            <h1 className="mt-1.5 font-display text-[clamp(2.2rem,5vw,3.25rem)] leading-[1.02] tracking-[-0.015em]">
              Your groups
            </h1>
            <p className="mt-2 text-sm text-muted">
              {groups.length === 0
                ? 'No groups yet. Create one for your room, flat or next trip.'
                : `${groups.length} ${groups.length === 1 ? 'group' : 'groups'} · signed in as ${user.email}`}
            </p>
          </div>
          {groups.length > 0 ? <NewGroupDialog /> : null}
        </div>

        {groups.length === 0 ? (
          <div className="card mt-8 flex flex-col items-center px-6 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-dark">
              <Icon name="users" size={26} />
            </span>
            <h2 className="mt-4 font-display text-2xl">Start with a group</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
              A group holds your members, shared expenses and payments. Add the first expense, then share one link with
              everyone.
            </p>
            <div className="mt-6">
              <NewGroupDialog variant="empty" />
            </div>
            <ol className="mx-auto mt-10 grid max-w-2xl gap-4 text-left text-sm text-ink-soft sm:grid-cols-3">
              <li className="rounded-2xl border border-line bg-paper/60 p-4">
                <span className="font-mono text-xs font-semibold text-accent-dark">01</span>
                <p className="mt-1.5 font-semibold text-ink">Create the group</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">Name it and add members with their UPI IDs.</p>
              </li>
              <li className="rounded-2xl border border-line bg-paper/60 p-4">
                <span className="font-mono text-xs font-semibold text-accent-dark">02</span>
                <p className="mt-1.5 font-semibold text-ink">Log expenses</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">Equally, exact amounts or by ratio.</p>
              </li>
              <li className="rounded-2xl border border-line bg-paper/60 p-4">
                <span className="font-mono text-xs font-semibold text-accent-dark">03</span>
                <p className="mt-1.5 font-semibold text-ink">Share the link</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">Friends pay by UPI and you confirm.</p>
              </li>
            </ol>
          </div>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/groups/${g.id}`}
                  className="card group flex h-full flex-col p-5 transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-paper text-ink-soft">
                      <Icon name="users" size={19} />
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition group-hover:bg-ink group-hover:text-on-ink">
                      <Icon name="arrow-right" size={16} />
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-2xl leading-tight break-words">{g.name}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {g.memberCount} {g.memberCount === 1 ? 'member' : 'members'} · {g.expenseCount}{' '}
                    {g.expenseCount === 1 ? 'expense' : 'expenses'}
                  </p>
                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
                    <div>
                      <p className="eyebrow">Total spent</p>
                      <p className="amount mt-0.5 text-lg text-ink">{formatInr(g.totalSpentPaise)}</p>
                    </div>
                    <p className="text-xs text-muted">Created {formatDateTime(g.createdAt).split(',')[0]}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
