'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { formatInr, paiseFromInput } from '@/domain/money';
import { splitByRatio, splitEqual } from '@/domain/split';
import type { ExpenseView, MemberView, SplitInput, SplitMode } from '@/lib/types';
import { apiRequest, newIdempotencyKey } from '@/lib/api';
import { playSound } from '@/lib/sound';
import { Avatar } from '../Avatar';
import { Icon } from '../icons';
import { Modal } from '../Modal';

function toRupeeInput(paise: number): string {
  return (paise / 100).toFixed(2).replace(/\.00$/, '');
}

/** Parse a non-negative rupee input (zero allowed) into paise. */
function parseShareInput(raw: string): number | null {
  const s = raw.trim().replace(/,/g, '');
  if (s === '') return null;
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  return parseInt(whole, 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
}

function looksEqual(expense: ExpenseView): boolean {
  if (expense.shares.length === 0) return false;
  const values = expense.shares.map((s) => s.amountPaise);
  return Math.max(...values) - Math.min(...values) <= 1;
}

const MODES: { id: SplitMode; label: string; hint: string }[] = [
  { id: 'equal', label: 'Equally', hint: 'Leftover paise go one each to the first people in the group order.' },
  { id: 'exact', label: 'Exact amounts', hint: 'Type each person’s share. The shares must add up to the expense amount.' },
  { id: 'ratio', label: 'By ratio', hint: 'Use weights like 2 : 1 : 1. A weight of 0 leaves that person out.' },
];

export function ExpenseDialog({
  open,
  onClose,
  groupId,
  members,
  expense,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  groupId: string;
  members: MemberView[];
  expense: ExpenseView | null;
  onSaved: () => void;
}) {
  const [note, setNote] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [payerId, setPayerId] = useState('');
  const [mode, setMode] = useState<SplitMode>('equal');
  const [equalIds, setEqualIds] = useState<string[]>([]);
  const [exact, setExact] = useState<Record<string, string>>({});
  const [ratio, setRatio] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const keyRef = useRef('');
  const noteRef = useRef<HTMLInputElement>(null);

  const activeMembers = useMemo(() => members.filter((m) => m.active), [members]);

  // Members who take part in this expense: all active members, plus anyone
  // who is inactive now but already has a share or is the payer on it.
  const participants = useMemo(() => {
    if (!expense) return activeMembers;
    const referenced = new Set<string>([expense.payerId, ...expense.shares.map((s) => s.memberId)]);
    return members.filter((m) => m.active || referenced.has(m.id));
  }, [members, activeMembers, expense]);

  useEffect(() => {
    if (!open) return;
    keyRef.current = newIdempotencyKey();
    setError(null);
    setBusy(false);
    if (expense) {
      setNote(expense.note);
      setAmountInput(toRupeeInput(expense.amountPaise));
      setPayerId(expense.payerId);
      const equal = looksEqual(expense);
      setMode(equal ? 'equal' : 'exact');
      setEqualIds(expense.shares.map((s) => s.memberId));
      setExact(Object.fromEntries(expense.shares.map((s) => [s.memberId, toRupeeInput(s.amountPaise)])));
      setRatio({});
    } else {
      setNote('');
      setAmountInput('');
      setPayerId(activeMembers[0]?.id ?? '');
      setMode('equal');
      setEqualIds(activeMembers.map((m) => m.id));
      setExact({});
      setRatio({});
    }
    const t = setTimeout(() => noteRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open, expense, activeMembers]);

  const amountPaise = paiseFromInput(amountInput);

  type Preview =
    | { kind: 'shares'; shares: { memberId: string; amountPaise: number }[] }
    | { kind: 'exact'; total: number; complete: boolean };

  const preview = useMemo<Preview | null>(() => {
    if (!amountPaise) return null;
    if (mode === 'equal') {
      const ids = participants.filter((m) => equalIds.includes(m.id)).map((m) => m.id);
      if (ids.length === 0) return null;
      try {
        return { kind: 'shares', shares: splitEqual(amountPaise, ids) };
      } catch {
        return null;
      }
    }
    if (mode === 'ratio') {
      const entries = participants
        .map((m) => ({ memberId: m.id, weight: ratio[m.id] === undefined ? 1 : Number(ratio[m.id]) }))
        .filter((e) => ratio[e.memberId] !== undefined);
      if (entries.length === 0 || entries.some((e) => !Number.isFinite(e.weight) || e.weight < 0)) return null;
      if (entries.every((e) => e.weight === 0)) return null;
      try {
        return { kind: 'shares', shares: splitByRatio(amountPaise, entries) };
      } catch {
        return null;
      }
    }
    // exact: show what has been typed so far and how much is left
    let total = 0;
    let complete = true;
    for (const m of participants) {
      const raw = exact[m.id];
      if (raw === undefined || raw.trim() === '') continue;
      const parsed = parseShareInput(raw);
      if (parsed === null) {
        complete = false;
      } else {
        total += parsed;
      }
    }
    return { kind: 'exact', total, complete };
  }, [amountPaise, mode, participants, equalIds, ratio, exact]);

  // Play a crisp snap when a user action changes the split preview.
  const previewRef = useRef<Preview | null>(null);
  previewRef.current = preview;
  const [snapTick, setSnapTick] = useState(0);
  const snapPreview = () => setSnapTick((n) => n + 1);
  useEffect(() => {
    if (snapTick === 0) return;
    if (previewRef.current) playSound('splitPreview');
  }, [snapTick]);

  const exactPreview = preview?.kind === 'exact' ? preview : null;
  const exactRemaining = amountPaise && exactPreview ? amountPaise - exactPreview.total : 0;
  const exactReady = Boolean(amountPaise && exactPreview && exactPreview.complete && exactPreview.total === amountPaise);

  const sharePreview = useMemo(() => {
    if (preview?.kind !== 'shares') return new Map<string, number>();
    return new Map(preview.shares.map((s) => [s.memberId, s.amountPaise]));
  }, [preview]);

  function toggleEqual(id: string) {
    setEqualIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    snapPreview();
  }

  function setRatioDefault(id: string) {
    setRatio((prev) => (prev[id] === undefined ? { ...prev, [id]: '1' } : prev));
  }

  function buildSplit(): SplitInput | string {
    if (mode === 'equal') {
      const ids = participants.filter((m) => equalIds.includes(m.id)).map((m) => m.id);
      if (ids.length === 0) return 'Pick at least one person to split with.';
      return { mode: 'equal', memberIds: ids };
    }
    if (mode === 'ratio') {
      const entries: { memberId: string; weight: number }[] = [];
      for (const m of participants) {
        const raw = ratio[m.id];
        if (raw === undefined || raw.trim() === '') continue;
        const weight = Number(raw);
        if (!Number.isFinite(weight) || weight < 0 || weight > 1_000_000) {
          return `Enter a valid ratio for ${m.name}.`;
        }
        entries.push({ memberId: m.id, weight });
      }
      if (entries.length === 0) return 'Pick at least one person to split with.';
      if (entries.every((e) => e.weight === 0)) return 'At least one ratio must be above zero.';
      return { mode: 'ratio', entries };
    }
    const shares: { memberId: string; amountPaise: number }[] = [];
    for (const m of participants) {
      const raw = exact[m.id];
      if (raw === undefined || raw.trim() === '') continue;
      const parsed = parseShareInput(raw);
      if (parsed === null) return `Enter a valid amount for ${m.name}.`;
      shares.push({ memberId: m.id, amountPaise: parsed });
    }
    if (shares.length === 0) return 'Pick at least one person to split with.';
    const total = shares.reduce((sum, s) => sum + s.amountPaise, 0);
    if (total !== amountPaise) {
      return `Shares add up to ${formatInr(total)}, but the expense is ${formatInr(amountPaise ?? 0)}.`;
    }
    return { mode: 'exact', shares };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (note.trim().length === 0) return setError('Add a short note for this expense.');
    if (!amountPaise) return setError('Enter an amount above zero, like 250 or 99.50.');
    if (!payerId) return setError('Pick who paid.');
    const split = buildSplit();
    if (typeof split === 'string') return setError(split);

    setBusy(true);
    try {
      const body = { payerId, amountPaise, note: note.trim(), split, idempotencyKey: keyRef.current };
      if (expense) {
        await apiRequest(`/api/expenses/${expense.id}`, { method: 'PATCH', body });
      } else {
        await apiRequest(`/api/groups/${groupId}/expenses`, { method: 'POST', body });
        playSound('addExpense');
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the expense. Please try again.');
      setBusy(false);
    }
  }

  const noMembers = activeMembers.length === 0 && !expense;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={expense ? 'Edit expense' : 'Add an expense'}
      subtitle={expense ? 'Changes recalculate every balance.' : 'Log what was paid and how it should be shared.'}
      maxWidth="sm:max-w-xl"
    >
      {noMembers ? (
        <div className="py-6 text-center">
          <p className="text-sm text-ink-soft">Add at least one member to the group before logging an expense.</p>
          <button type="button" className="btn btn-primary mt-4" onClick={onClose}>
            Got it
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
            <div>
              <label htmlFor="exp-note" className="label">
                What was it for?
              </label>
              <input
                id="exp-note"
                ref={noteRef}
                className="input"
                placeholder="e.g. Groceries, Wi-Fi bill, Cab to airport"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={80}
              />
            </div>
            <div>
              <label htmlFor="exp-amount" className="label">
                Amount
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-muted">₹</span>
                <input
                  id="exp-amount"
                  className="input pl-7 text-right font-semibold tabular-nums"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  onBlur={snapPreview}
                  autoComplete="off"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="exp-payer" className="label">
              Who paid?
            </label>
            <select id="exp-payer" className="input" value={payerId} onChange={(e) => setPayerId(e.target.value)}>
              {participants.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.active ? '' : ' (removed)'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="label">How should it be split?</span>
            <div className="grid grid-cols-3 gap-1 rounded-full bg-paper p-1" role="tablist" aria-label="Split method">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === m.id}
                  onClick={() => {
                    setMode(m.id);
                    if (m.id === 'ratio') {
                      setRatio((prev) => {
                        const next = { ...prev };
                        for (const p of participants) if (next[p.id] === undefined) next[p.id] = '1';
                        return next;
                      });
                    }
                    snapPreview();
                  }}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    mode === m.id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">{MODES.find((m) => m.id === mode)?.hint}</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line">
            <div className="flex items-center justify-between bg-paper/70 px-3.5 py-2 text-[11px] font-semibold tracking-wider text-muted uppercase">
              <span>People</span>
              <span>Share</span>
            </div>
            <ul className="divide-y divide-line">
              {participants.map((m) => {
                const share = sharePreview.get(m.id);
                return (
                  <li key={m.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {mode === 'equal' ? (
                        <input
                          type="checkbox"
                          className="h-4 w-4 shrink-0 accent-[var(--color-accent)]"
                          checked={equalIds.includes(m.id)}
                          onChange={() => toggleEqual(m.id)}
                          aria-label={`Split with ${m.name}`}
                        />
                      ) : null}
                      <Avatar name={m.name} size="sm" />
                      <span className="truncate text-sm font-medium">
                        {m.name}
                        {m.active ? '' : <span className="ml-1 text-xs font-normal text-muted">(removed)</span>}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {mode === 'equal' ? (
                        equalIds.includes(m.id) ? (
                          <span className="amount text-sm text-ink-soft">{share !== undefined ? formatInr(share) : '—'}</span>
                        ) : (
                          <span className="text-xs text-muted">Not included</span>
                        )
                      ) : null}
                      {mode === 'exact' ? (
                        <div className="relative w-28">
                          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted">₹</span>
                          <input
                            className="input py-1.5 pr-2.5 pl-6 text-right text-sm tabular-nums"
                            inputMode="decimal"
                            placeholder="0"
                            value={exact[m.id] ?? ''}
                            onChange={(e) => setExact((prev) => ({ ...prev, [m.id]: e.target.value }))}
                            onBlur={snapPreview}
                            aria-label={`${m.name}’s share in rupees`}
                          />
                        </div>
                      ) : null}
                      {mode === 'ratio' ? (
                        <>
                          <input
                            className="input w-20 py-1.5 text-right text-sm tabular-nums"
                            inputMode="decimal"
                            placeholder="0"
                            value={ratio[m.id] ?? '1'}
                            onChange={(e) => setRatio((prev) => ({ ...prev, [m.id]: e.target.value }))}
                            onFocus={() => setRatioDefault(m.id)}
                            onBlur={snapPreview}
                            aria-label={`${m.name}’s ratio`}
                          />
                          <span className="w-16 text-right text-sm text-ink-soft tabular-nums">
                            {share !== undefined && Number(ratio[m.id] ?? 1) > 0 ? formatInr(share) : ratio[m.id] === '0' ? '—' : ''}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {amountPaise && mode === 'exact' && exactPreview ? (
            <p
              className={`rounded-xl px-3.5 py-2.5 text-sm ${
                exactReady ? 'bg-leaf-soft text-leaf-dark' : exactRemaining > 0 ? 'bg-amber-soft text-amber' : 'bg-danger-soft text-danger'
              }`}
            >
              {exactReady
                ? `Shares add up to ${formatInr(amountPaise)}. All set.`
                : exactRemaining > 0
                  ? `Remaining to assign: ${formatInr(exactRemaining)}`
                  : `Over by ${formatInr(-exactRemaining)}`}
            </p>
          ) : null}

          {error ? (
            <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              <Icon name="info" size={16} className="mt-0.5 shrink-0" />
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || (amountPaise !== null && mode === 'exact' && !exactReady)}>
              {busy ? 'Saving…' : expense ? 'Save changes' : 'Add expense'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
