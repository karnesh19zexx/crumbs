'use client';

import { formatInr } from '@/domain/money';
import type { BalanceView, MemberView, TransferView } from '@/lib/types';
import { Avatar } from '../Avatar';
import { Crumbo } from '../Crumbo';
import { Icon } from '../icons';

export function BalancesCard({
  members,
  balances,
  transfers,
}: {
  members: MemberView[];
  balances: BalanceView[];
  transfers: TransferView[];
}) {
  const byId = new Map(members.map((m) => [m.id, m]));
  const active = members.filter((m) => m.active);

  return (
    <section className="card" aria-labelledby="balances-title">
      <div className="border-b-2 border-ink px-5 py-4 sm:px-6">
        <h2 id="balances-title" className="card-title">
          Who pays whom
        </h2>
        <p className="mt-0.5 text-sm font-medium text-ink-soft">The fewest sensible payments that clear every balance.</p>
      </div>

      {transfers.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-7 text-center sm:px-6">
          <Crumbo mood="sleepy" size={72} />
          <h3 className="mt-2 font-display text-xl font-semibold">All square. Nap time.</h3>
          <p className="mt-1 text-sm font-medium text-ink-soft">Every active member has a zero balance.</p>
        </div>
      ) : (
        <ul className="divide-y-2 divide-ink/15">
          {transfers.map((t) => {
            const from = byId.get(t.fromId);
            const to = byId.get(t.toId);
            return (
              <li key={`${t.fromId}-${t.toId}`} className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={from?.name ?? '?'} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {from?.name ?? 'Former member'}
                      <span className="mx-1.5 font-semibold text-ink-soft">pays</span>
                      {to?.name ?? 'Former member'}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-ink-soft">
                      {to?.upiId ? (
                        <span className="mono">UPI · {to.upiId}</span>
                      ) : (
                        <span className="font-semibold text-amber">No UPI ID on file for {to?.name ?? 'this member'}</span>
                      )}
                    </p>
                  </div>
                </div>
                <span className="amount shrink-0 text-[0.95rem]">{formatInr(t.amountPaise)}</span>
              </li>
            );
          })}
        </ul>
      )}

      {active.length > 0 ? (
        <div className="border-t-2 border-ink px-5 py-4 sm:px-6">
          <p className="eyebrow mb-3">Member balances</p>
          <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {active.map((m) => {
              const balance = balances.find((b) => b.memberId === m.id)?.balancePaise ?? 0;
              return (
                <li key={m.id} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <Avatar name={m.name} size="sm" />
                    <span className="truncate text-sm font-bold">{m.name}</span>
                  </span>
                  {balance > 0 ? (
                    <span className="amount shrink-0 text-sm text-money">+{formatInr(balance)}</span>
                  ) : balance < 0 ? (
                    <span className="amount shrink-0 text-sm text-owe">−{formatInr(-balance)}</span>
                  ) : (
                    <span className="shrink-0 text-xs font-semibold text-ink-soft">Settled</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs font-medium text-ink-soft">Positive (green) means the group owes that person.</p>
        </div>
      ) : null}
    </section>
  );
}
