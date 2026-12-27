'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { formatInr } from '@/domain/money';
import { apiRequest } from '@/lib/api';
import type { BalanceView, MemberView, SettlementView } from '@/lib/types';
import { Icon } from '../icons';
import { Modal } from '../Modal';

export function DeleteGroupDialog({
  groupId,
  groupName,
  members,
  balances,
  settlements,
}: {
  groupId: string;
  groupName: string;
  members: MemberView[];
  balances: BalanceView[];
  settlements: SettlementView[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTyped('');
    setError(null);
    setBusy(false);
  }, [open]);

  const byId = new Map(members.map((m) => [m.id, m]));
  const outstanding = balances.filter((b) => b.balancePaise !== 0);
  const pending = settlements.filter((s) => s.status === 'pending');
  const matches = typed.trim() === groupName;

  async function remove(e: React.FormEvent) {
    e.preventDefault();
    if (!matches) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/groups/${groupId}`, { method: 'DELETE', body: { confirmName: typed.trim() } });
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the group.');
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-danger btn-sm" onClick={() => setOpen(true)}>
        <Icon name="trash" size={14} />
        Delete group
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Delete this group?"
        subtitle="The group and its share link stop working for everyone. History is kept, but nobody can open it."
        maxWidth="sm:max-w-lg"
      >
        <form onSubmit={remove} className="space-y-4" noValidate>
          <div>
            <p className="eyebrow mb-2">Outstanding balances</p>
            {outstanding.length === 0 ? (
              <p className="rounded-xl bg-paper px-3.5 py-2.5 text-sm text-ink-soft">No outstanding balances.</p>
            ) : (
              <ul className="space-y-1.5 rounded-xl bg-paper px-3.5 py-2.5 text-sm">
                {outstanding.map((b) => {
                  const name = byId.get(b.memberId)?.name ?? 'Former member';
                  return (
                    <li key={b.memberId} className="flex items-center justify-between gap-3">
                      <span className="text-ink">{name}</span>
                      <span className={`amount text-sm ${b.balancePaise > 0 ? 'text-money' : 'text-owe'}`}>
                        {b.balancePaise > 0
                          ? `is owed ${formatInr(b.balancePaise)}`
                          : `owes ${formatInr(-b.balancePaise)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <p className="eyebrow mb-2">Pending payments</p>
            {pending.length === 0 ? (
              <p className="rounded-xl bg-paper px-3.5 py-2.5 text-sm text-ink-soft">No pending payments.</p>
            ) : (
              <ul className="space-y-1.5 rounded-xl bg-paper px-3.5 py-2.5 text-sm">
                {pending.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3">
                    <span className="text-ink">
                      {byId.get(s.fromId)?.name ?? 'Former member'} → {byId.get(s.toId)?.name ?? 'Former member'}
                    </span>
                    <span className="amount text-sm">{formatInr(s.amountPaise)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label htmlFor="delete-group-confirm" className="label">
              Type the group name to confirm: <span className="font-semibold text-ink">{groupName}</span>
            </label>
            <input
              id="delete-group-confirm"
              className="input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              maxLength={60}
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={busy || !matches}>
              <Icon name="trash" size={15} />
              {busy ? 'Deleting…' : 'Delete group'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
