'use client';

import { formatInr } from '@/domain/money';
import type { BalanceView, MemberView, TransferView } from '@/lib/types';
import { Avatar } from '../Avatar';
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
      <div className="border-b border-line px-5 py-4 sm:px-6">
        <h2 id="balances-title" className="card-title">
          Who pays whom
        </h2>
        <p className="mt-0.5 text-sm text-muted">The fewest sensible payments that clear every balance.</p>
      </div>

      {transfers.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-8 text-center sm:px-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-leaf-soft text-leaf-dark">
            <Icon name="check" size={24} />
          </span>
          <h3 className="mt-3 font-display text-xl">All settled up</h3>
          <p className="mt-1 text-sm text-muted">Every active member has a zero balance.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {transfers.map((t) => {
            const from = byId.get(t.fromId);
            const to = byId.get(t.toId);
            return (
              <li key={`${t.fromId}-${t.toId}`} className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={from?.name ?? '?'} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {from?.name ?? 'Former member'}
                      <span className="mx-1.5 font-normal text-muted">pays</span>
                      {to?.name ?? 'Former member'}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {to?.upiId ? (
                        <span className="mono">UPI · {to.upiId}</span>
                      ) : (
                        <span className="text-amber">No UPI ID on file for {to?.name ?? 'this member'}</span>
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
        <div className="border-t border-line px-5 py-4 sm:px-6">
          <p className="eyebrow mb-3">Member balances</p>
          <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {active.map((m) => {
              const balance = balances.find((b) => b.memberId === m.id)?.balancePaise ?? 0;
              return (
                <li key={m.id} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <Avatar name={m.name} size="sm" />
                    <span className="truncate text-sm font-medium">{m.name}</span>
                  </span>
                  {balance > 0 ? (
                    <span className="amount shrink-0 text-sm text-leaf-dark">+{formatInr(balance)}</span>
                  ) : balance < 0 ? (
                    <span className="amount shrink-0 text-sm text-danger">−{formatInr(-balance)}</span>
                  ) : (
                    <span className="shrink-0 text-xs text-muted">Settled</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">Positive (green) means the group owes that person.</p>
        </div>
      ) : null}
    </section>
  );
}
