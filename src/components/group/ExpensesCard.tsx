'use client';

import { useState } from 'react';
import { formatInr } from '@/domain/money';
import { apiRequest, formatDateTime } from '@/lib/api';
import type { ExpenseView, MemberView } from '@/lib/types';
import { Avatar } from '../Avatar';
import { Icon } from '../icons';

export function ExpensesCard({
  expenses,
  members,
  onAdd,
  onEdit,
  onRefresh,
}: {
  expenses: ExpenseView[];
  members: MemberView[];
  onAdd: () => void;
  onEdit: (expense: ExpenseView) => void;
  onRefresh: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const byId = new Map(members.map((m) => [m.id, m]));

  async function remove(expense: ExpenseView) {
    const ok = window.confirm(`Delete “${expense.note}” (${formatInr(expense.amountPaise)})? Every balance will be recalculated.`);
    if (!ok) return;
    setBusyId(expense.id);
    setError(null);
    try {
      await apiRequest(`/api/expenses/${expense.id}`, { method: 'DELETE' });
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the expense.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card" aria-labelledby="expenses-title">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <h2 id="expenses-title" className="card-title">
            Expenses
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {expenses.length === 0 ? 'Nothing logged yet' : `${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'}`}
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onAdd}>
          <Icon name="plus" size={15} />
          Add expense
        </button>
      </div>

      {error ? (
        <p role="alert" className="mx-5 mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger sm:mx-6">
          {error}
        </p>
      ) : null}

      {expenses.length === 0 ? (
        <div className="px-5 py-10 text-center sm:px-6">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-muted">
            <Icon name="receipt" size={22} />
          </span>
          <h3 className="mt-3 font-display text-xl">No expenses yet</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-muted">
            Add the first bill — rent, groceries or a trip — and balances will appear here right away.
          </p>
          <button type="button" className="btn btn-ghost btn-sm mt-4" onClick={onAdd}>
            <Icon name="plus" size={14} />
            Add the first expense
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {expenses.map((expense) => {
            const payer = byId.get(expense.payerId);
            const expanded = expandedId === expense.id;
            const busy = busyId === expense.id;
            return (
              <li key={expense.id} className={`px-5 py-4 transition sm:px-6 ${busy ? 'opacity-60' : ''}`}>
                <div className="flex items-start gap-3">
                  <Avatar name={payer?.name ?? '?'} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{expense.note}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      {payer?.name ?? 'Someone'} paid · {formatDateTime(expense.createdAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="amount text-[0.95rem]">{formatInr(expense.amountPaise)}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {expense.shares.length === 1 ? '1 share' : `${expense.shares.length} shares`}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pl-12">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : expense.id)}
                    aria-expanded={expanded}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-ink-soft transition hover:bg-paper hover:text-ink"
                  >
                    {expanded ? 'Hide split' : 'View split'}
                    <Icon name="arrow-right" size={12} className={`transition ${expanded ? 'rotate-90' : ''}`} />
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-paper hover:text-ink"
                      onClick={() => onEdit(expense)}
                      aria-label={`Edit ${expense.note}`}
                      disabled={busy}
                    >
                      <Icon name="pencil" size={15} />
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-danger-soft hover:text-danger"
                      onClick={() => remove(expense)}
                      aria-label={`Delete ${expense.note}`}
                      disabled={busy}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                </div>

                {expanded ? (
                  <ul className="mt-2 ml-12 space-y-1.5 rounded-xl bg-paper/70 px-3.5 py-3 text-sm">
                    {expense.shares.map((s) => (
                      <li key={s.memberId} className="flex items-center justify-between gap-3">
                        <span className="text-ink-soft">{byId.get(s.memberId)?.name ?? 'Former member'}</span>
                        <span className="amount text-ink">{formatInr(s.amountPaise)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
