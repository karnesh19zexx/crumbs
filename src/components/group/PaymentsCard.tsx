'use client';

import { useState } from 'react';
import { formatInr } from '@/domain/money';
import { apiRequest, formatDateTime, timeAgo } from '@/lib/api';
import { playSound } from '@/lib/sound';
import type { BalanceView, MemberView, SettlementView } from '@/lib/types';
import { Avatar } from '../Avatar';
import { Icon } from '../icons';

const STATUS_LABEL: Record<SettlementView['status'], string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  rejected: 'Rejected',
};

export function PaymentsCard({
  settlements,
  members,
  balances,
  onRefresh,
}: {
  settlements: SettlementView[];
  members: MemberView[];
  balances: BalanceView[];
  onRefresh: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const byId = new Map(members.map((m) => [m.id, m]));
  const pending = settlements.filter((s) => s.status === 'pending');
  const reviewed = settlements.filter((s) => s.status !== 'pending').slice(0, 6);

  async function review(settlement: SettlementView, status: 'confirmed' | 'rejected') {
    setBusyId(settlement.id);
    setError(null);
    try {
      await apiRequest(`/api/settlements/${settlement.id}`, { method: 'PATCH', body: { status } });
      if (status === 'confirmed') {
        playSound('confirmed');
        const next = new Map(balances.map((b) => [b.memberId, b.balancePaise]));
        next.set(settlement.fromId, (next.get(settlement.fromId) ?? 0) + settlement.amountPaise);
        next.set(settlement.toId, (next.get(settlement.toId) ?? 0) - settlement.amountPaise);
        const active = members.filter((m) => m.active);
        const allSettled = active.length > 0 && active.every((m) => (next.get(m.id) ?? 0) === 0);
        if (allSettled) window.setTimeout(() => playSound('allSettled'), 1150);
      } else {
        playSound('rejected');
      }
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this payment.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card" aria-labelledby="payments-title">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <h2 id="payments-title" className="card-title">
            Payments
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {pending.length === 0 ? 'Nothing waiting for you' : `${pending.length} waiting for your review`}
          </p>
        </div>
        {pending.length > 0 ? (
          <span className="badge badge-pending">
            <Icon name="clock" size={12} />
            {pending.length} pending
          </span>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mx-5 mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger sm:mx-6">
          {error}
        </p>
      ) : null}

      {settlements.length === 0 ? (
        <p className="px-5 py-6 text-sm leading-relaxed text-muted sm:px-6">
          No payments yet. When a friend marks a payment as paid from the shared link, it appears here for you to check
          against your bank app.
        </p>
      ) : (
        <>
          {pending.length > 0 ? (
            <ul className="divide-y divide-line">
              {pending.map((s) => {
                const from = byId.get(s.fromId);
                const to = byId.get(s.toId);
                const busy = busyId === s.id;
                return (
                  <li key={s.id} className={`px-5 py-4 sm:px-6 ${busy ? 'opacity-60' : ''}`}>
                    <div className="flex items-start gap-3">
                      <Avatar name={from?.name ?? '?'} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink">
                          {from?.name ?? 'Former member'}{' '}
                          <span className="font-normal text-muted">says they paid</span> {to?.name ?? 'Former member'}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {timeAgo(s.createdAt)} · {formatDateTime(s.createdAt)}
                        </p>
                      </div>
                      <span className="amount shrink-0 text-[0.95rem]">{formatInr(s.amountPaise)}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 pl-12">
                      <button type="button" className="btn btn-accent btn-sm" disabled={busy} onClick={() => review(s, 'confirmed')}>
                        <Icon name="check" size={14} />
                        Confirm received
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => review(s, 'rejected')}>
                        <Icon name="close" size={14} />
                        Reject
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {reviewed.length > 0 ? (
            <div className="border-t border-line px-5 py-4 sm:px-6">
              <p className="eyebrow mb-3">Recent decisions</p>
              <ul className="space-y-2.5">
                {reviewed.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate text-ink-soft">
                      {byId.get(s.fromId)?.name ?? 'Former member'} → {byId.get(s.toId)?.name ?? 'Former member'}
                      <span className="text-muted"> · {timeAgo(s.createdAt)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="amount text-ink">{formatInr(s.amountPaise)}</span>
                      <span className={`badge badge-${s.status}`}>{STATUS_LABEL[s.status]}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
      <p className="border-t border-line px-5 py-3 text-xs leading-relaxed text-muted sm:px-6">
        Check your bank app or ask the receiver before you confirm. Only confirmed payments change balances.
      </p>
    </section>
  );
}
