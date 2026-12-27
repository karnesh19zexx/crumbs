'use client';

import { useState } from 'react';
import { formatInr } from '@/domain/money';
import { apiRequest } from '@/lib/api';
import { playSound } from '@/lib/sound';
import type { BalanceView, LeaveRequestView, MemberView } from '@/lib/types';
import { Avatar } from '../Avatar';
import { Icon } from '../icons';

export function MembersCard({
  groupId,
  members,
  balances,
  leaveRequests,
  onRefresh,
}: {
  groupId: string;
  members: MemberView[];
  balances: BalanceView[];
  leaveRequests: LeaveRequestView[];
  onRefresh: () => void;
}) {
  const [name, setName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUpi, setEditUpi] = useState('');
  const [showRemoved, setShowRemoved] = useState(false);

  const active = members.filter((m) => m.active);
  const removed = members.filter((m) => !m.active);
  const pendingLeave = leaveRequests.filter((r) => r.status === 'pending');

  async function reviewLeave(r: LeaveRequestView, status: 'approved' | 'rejected') {
    setRowBusy(r.memberId);
    setError(null);
    try {
      await apiRequest(`/api/leave-requests/${r.id}`, { method: 'PATCH', body: { status } });
      if (status === 'approved') playSound('removePerson');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not review the leave request.');
    } finally {
      setRowBusy(null);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter the member’s name.');
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/api/groups/${groupId}/members`, {
        method: 'POST',
        body: { name: name.trim(), upiId: upiId.trim() || null },
      });
      setName('');
      setUpiId('');
      playSound('addPerson');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the member.');
    } finally {
      setBusy(false);
    }
  }

  function startEdit(m: MemberView) {
    setEditId(m.id);
    setEditName(m.name);
    setEditUpi(m.upiId ?? '');
    setError(null);
  }

  async function saveEdit(m: MemberView) {
    setRowBusy(m.id);
    setError(null);
    try {
      await apiRequest(`/api/members/${m.id}`, {
        method: 'PATCH',
        body: { name: editName.trim(), upiId: editUpi.trim() || null },
      });
      setEditId(null);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the member.');
    } finally {
      setRowBusy(null);
    }
  }

  async function remove(m: MemberView) {
    const ok = window.confirm(
      `Remove ${m.name} from the group? Their past expenses stay on record, and this only works when their balance is zero.`,
    );
    if (!ok) return;
    setRowBusy(m.id);
    setError(null);
    try {
      await apiRequest(`/api/members/${m.id}`, { method: 'DELETE' });
      playSound('removePerson');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the member.');
    } finally {
      setRowBusy(null);
    }
  }

  async function restore(m: MemberView) {
    setRowBusy(m.id);
    setError(null);
    try {
      await apiRequest(`/api/members/${m.id}`, { method: 'PATCH', body: { active: true } });
      playSound('addPerson');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the member back.');
    } finally {
      setRowBusy(null);
    }
  }

  return (
    <section className="card" aria-labelledby="members-title">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <h2 id="members-title" className="card-title">
            Members
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {active.length} {active.length === 1 ? 'person' : 'people'} in this group
          </p>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mx-5 mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger sm:mx-6">
          {error}
        </p>
      ) : null}

      {pendingLeave.length > 0 ? (
        <div className="border-b border-line px-5 py-3.5 sm:px-6" aria-label="Leave requests">
          <p className="eyebrow mb-2">Leave requests</p>
          <ul className="space-y-2.5">
            {pendingLeave.map((r) => {
              const m = members.find((x) => x.id === r.memberId);
              const busy = rowBusy === r.memberId;
              return (
                <li key={r.id} className={`flex flex-wrap items-center gap-2 ${busy ? 'opacity-60' : ''}`}>
                  <Avatar name={m?.name ?? '?'} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    <span className="font-semibold text-ink">{m?.name ?? 'Former member'}</span>{' '}
                    <span className="text-muted">asked to leave</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={() => reviewLeave(r, 'approved')}
                    disabled={busy}
                  >
                    <Icon name="check" size={13} />
                    Approve
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => reviewLeave(r, 'rejected')}
                    disabled={busy}
                  >
                    <Icon name="close" size={13} />
                    Reject
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {active.length === 0 ? (
        <p className="px-5 pt-4 text-sm leading-relaxed text-muted sm:px-6">
          Add the people who share the costs. Add a UPI ID for anyone who receives money, so friends can pay them in one
          tap.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {active.map((m) => {
            const editing = editId === m.id;
            const rowBusyNow = rowBusy === m.id;
            const balance = balances.find((b) => b.memberId === m.id)?.balancePaise ?? 0;
            if (editing) {
              return (
                <li key={m.id} className="space-y-2 px-5 py-3.5 sm:px-6">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={editName || m.name} size="sm" />
                    <input
                      className="input py-1.5"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Name"
                      aria-label="Member name"
                      maxLength={40}
                    />
                  </div>
                  <input
                    className="input py-1.5"
                    value={editUpi}
                    onChange={(e) => setEditUpi(e.target.value)}
                    placeholder="UPI ID (optional), e.g. name@okaxis"
                    aria-label="UPI ID"
                    maxLength={80}
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditId(null)} disabled={rowBusyNow}>
                      Cancel
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => saveEdit(m)} disabled={rowBusyNow}>
                      {rowBusyNow ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </li>
              );
            }
            return (
              <li key={m.id} className={`flex items-center gap-2.5 px-5 py-3 sm:px-6 ${rowBusyNow ? 'opacity-60' : ''}`}>
                <Avatar name={m.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{m.name}</p>
                  {m.upiId ? (
                    <p className="mono truncate text-muted">{m.upiId}</p>
                  ) : (
                    <p className="text-xs text-amber">No UPI ID yet — can’t receive payments</p>
                  )}
                </div>
                {balance !== 0 ? (
                  <span className={`amount hidden text-xs sm:inline ${balance > 0 ? 'text-leaf-dark' : 'text-danger'}`}>
                    {balance > 0 ? '+' : '−'}
                    {formatInr(Math.abs(balance))}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => startEdit(m)}
                  disabled={rowBusyNow}
                  aria-label={`Edit ${m.name}`}
                  title="Edit name or UPI ID"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-paper hover:text-ink"
                >
                  <Icon name="pencil" size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => remove(m)}
                  disabled={rowBusyNow}
                  aria-label={`Remove ${m.name}`}
                  title="Remove from group"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-danger-soft hover:text-danger"
                >
                  <Icon name="trash" size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={add} className="space-y-2.5 border-t border-line px-5 py-4 sm:px-6">
        <p className="eyebrow">Add a member</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            className="input py-2"
            placeholder="Name"
            aria-label="New member name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
          />
          <input
            className="input py-2"
            placeholder="UPI ID (optional)"
            aria-label="New member UPI ID"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            maxLength={80}
            autoCapitalize="off"
            spellCheck={false}
          />
        </div>
        <button type="submit" className="btn btn-ghost btn-sm w-full" disabled={busy}>
          <Icon name="plus" size={14} />
          {busy ? 'Adding…' : 'Add member'}
        </button>
      </form>

      {removed.length > 0 ? (
        <div className="border-t border-line px-5 py-3 sm:px-6">
          <button
            type="button"
            className="flex w-full items-center justify-between text-xs font-semibold text-muted transition hover:text-ink"
            onClick={() => setShowRemoved((v) => !v)}
            aria-expanded={showRemoved}
          >
            <span>
              Removed members ({removed.length})
            </span>
            <Icon name="arrow-right" size={13} className={`transition ${showRemoved ? 'rotate-90' : ''}`} />
          </button>
          {showRemoved ? (
            <ul className="mt-2.5 space-y-2">
              {removed.map((m) => (
                <li key={m.id} className="flex items-center gap-2.5 text-sm">
                  <Avatar name={m.name} size="sm" dimmed />
                  <span className="min-w-0 flex-1 truncate text-muted">{m.name}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => restore(m)}
                    disabled={rowBusy === m.id}
                  >
                    {rowBusy === m.id ? '…' : 'Add back'}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
