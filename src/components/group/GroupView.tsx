'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatInr } from '@/domain/money';
import { formatDateTime } from '@/lib/api';
import type { ExpenseView, GroupView as GroupViewData } from '@/lib/types';
import { Icon } from '../icons';
import { ActivityCard } from './ActivityCard';
import { BalancesCard } from './BalancesCard';
import { DeleteGroupDialog } from './DeleteGroupDialog';
import { ExpenseDialog } from './ExpenseDialog';
import { ExpensesCard } from './ExpensesCard';
import { MembersCard } from './MembersCard';
import { PaymentsCard } from './PaymentsCard';
import { ShareCard } from './ShareCard';

export function GroupView({ view, appUrl }: { view: GroupViewData; appUrl?: string | null }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<{ open: boolean; expense: ExpenseView | null }>({ open: false, expense: null });

  const refresh = () => router.refresh();
  const pendingCount = view.settlements.filter((s) => s.status === 'pending').length;
  const activeCount = view.members.filter((m) => m.active).length;

  return (
    <>
      <main className="mx-auto w-full max-w-6xl px-5 py-8 lg:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">Group</p>
            <h1 className="mt-1.5 font-display text-[clamp(2.2rem,5vw,3.25rem)] leading-[1.02] tracking-[-0.015em] break-words">
              {view.group.name}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span>{activeCount} {activeCount === 1 ? 'member' : 'members'}</span>
              <span aria-hidden="true">·</span>
              <span>{formatInr(view.totalSpentPaise)} spent</span>
              <span aria-hidden="true">·</span>
              <span>Created {formatDateTime(view.group.createdAt).split(',')[0]}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {pendingCount > 0 ? (
              <a href="#payments" className="badge badge-pending px-3 py-1.5">
                <Icon name="clock" size={13} />
                {pendingCount} payment{pendingCount === 1 ? '' : 's'} to review
              </a>
            ) : null}
            <button type="button" className="btn btn-primary" onClick={() => setDialog({ open: true, expense: null })}>
              <Icon name="plus" size={16} />
              Add expense
            </button>
          </div>
        </div>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.55fr_1fr]">
          <div className="min-w-0 space-y-6">
            <BalancesCard members={view.members} balances={view.balances} transfers={view.transfers} />
            <div id="payments" className="scroll-mt-24">
              <PaymentsCard
                settlements={view.settlements}
                members={view.members}
                balances={view.balances}
                onRefresh={refresh}
              />
            </div>
            <ExpensesCard
              expenses={view.expenses}
              members={view.members}
              onAdd={() => setDialog({ open: true, expense: null })}
              onEdit={(expense) => setDialog({ open: true, expense })}
              onRefresh={refresh}
            />
          </div>

          <div className="min-w-0 space-y-6">
            <ShareCard group={view.group} appUrl={appUrl} onRefresh={refresh} />
            <MembersCard
              groupId={view.group.id}
              members={view.members}
              balances={view.balances}
              leaveRequests={view.leaveRequests}
              onRefresh={refresh}
            />
            <ActivityCard activity={view.activity} />
          </div>
        </div>

        <p className="mt-10 text-center text-xs text-muted">
          Crumbs never holds money. Payments go directly between members through UPI.
        </p>
        <div className="mt-6 flex justify-center">
          <DeleteGroupDialog
            groupId={view.group.id}
            groupName={view.group.name}
            members={view.members}
            balances={view.balances}
            settlements={view.settlements}
          />
        </div>
      </main>

      <ExpenseDialog
        open={dialog.open}
        expense={dialog.expense}
        groupId={view.group.id}
        members={view.members}
        onClose={() => setDialog((d) => ({ ...d, open: false }))}
        onSaved={() => {
          setDialog({ open: false, expense: null });
          refresh();
        }}
      />
    </>
  );
}
