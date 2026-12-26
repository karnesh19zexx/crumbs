'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatInr } from '@/domain/money';
import { apiRequest, formatDateTime, newIdempotencyKey, timeAgo } from '@/lib/api';
import type { GroupView, MemberView, SettlementView, TransferView } from '@/lib/types';
import { Avatar } from '../Avatar';
import { BalancesCard } from '../group/BalancesCard';
import { Icon, LogoMark } from '../icons';
import { UpiPayDialog } from '../UpiPayDialog';

const STATUS_LABEL: Record<SettlementView['status'], string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  rejected: 'Rejected',
};

function storageKey(groupId: string) {
  return `ss:guest:${groupId}`;
}

export function GuestView({ view }: { view: GroupView }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [payTarget, setPayTarget] = useState<TransferView | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const payKeyRef = useRef('');
  const key = storageKey(view.group.id);

  const membersById = useMemo(() => new Map(view.members.map((m) => [m.id, m])), [view.members]);
  const active = useMemo(() => view.members.filter((m) => m.active), [view.members]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved && active.some((m) => m.id === saved)) setMemberId(saved);
    } catch {
      // localStorage can be blocked; the picker still works for this visit.
    }
    setLoaded(true);
  }, [key, active]);

  // If the selected member was removed, go back to the picker.
  useEffect(() => {
    if (memberId && !active.some((m) => m.id === memberId)) {
      setMemberId(null);
      try {
        window.localStorage.removeItem(key);
      } catch {
        // ignore
      }
    }
  }, [memberId, active, key]);

  function choose(id: string) {
    setMemberId(id);
    setPayError(null);
    try {
      window.localStorage.setItem(key, id);
    } catch {
      // ignore
    }
  }

  function switchPerson() {
    setMemberId(null);
    setPayTarget(null);
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const me: MemberView | null = memberId ? (membersById.get(memberId) ?? null) : null;
  const myBalance = me ? (view.balances.find((b) => b.memberId === me.id)?.balancePaise ?? 0) : 0;
  const owed = me ? -myBalance : 0;
  const myTransfers = me ? view.transfers.filter((t) => t.fromId === me.id) : [];
  const incomingTransfers = me ? view.transfers.filter((t) => t.toId === me.id) : [];
  const myClaims = me ? view.settlements.filter((s) => s.fromId === me.id) : [];

  const pendingClaimFor = (t: TransferView) =>
    view.settlements.find(
      (s) => s.status === 'pending' && s.fromId === t.fromId && s.toId === t.toId && s.amountPaise === t.amountPaise,
    );

  function openPay(target: TransferView) {
    payKeyRef.current = newIdempotencyKey();
    setPayError(null);
    setPayTarget(target);
  }

  async function confirmPaid() {
    if (!payTarget || !me) return;
    await apiRequest(`/api/g/${view.group.id}/${view.group.token}/settlements`, {
      method: 'POST',
      body: {
        fromId: me.id,
        toId: payTarget.toId,
        amountPaise: payTarget.amountPaise,
        idempotencyKey: payKeyRef.current,
      },
    });
    router.refresh();
  }

  const totalMembers = active.length;

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem]">
        <div className="absolute -top-40 right-[-8rem] h-[28rem] w-[28rem] rounded-full bg-accent/12 blur-3xl" />
        <div className="absolute top-0 left-[-10rem] h-[24rem] w-[24rem] rounded-full bg-violet/10 blur-3xl" />
      </div>

      <header className="border-b border-line/80 bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-3 px-5">
          <span className="flex items-center gap-2.5">
            <LogoMark size={30} />
            <span className="font-display text-xl leading-none tracking-tight">Crumbs</span>
          </span>
          <span className="badge badge-neutral px-3 py-1">
            <Icon name="users" size={12} />
            Guest view
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-5 px-5 py-8 lg:py-10">
        {/* Group heading */}
        <div>
          <p className="eyebrow">You’re invited to settle up</p>
          <h1 className="mt-1.5 font-display text-[clamp(2.2rem,7vw,3.25rem)] leading-[1.02] tracking-[-0.015em] break-words">
            {view.group.name}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {totalMembers} {totalMembers === 1 ? 'member' : 'members'} · {formatInr(view.totalSpentPaise)} spent ·{' '}
            {view.expenses.length} {view.expenses.length === 1 ? 'expense' : 'expenses'}
          </p>
        </div>

        {!loaded ? (
          <div className="card h-44 animate-pulse" aria-label="Loading" />
        ) : !me ? (
          <IdentityPicker members={active} onPick={choose} />
        ) : (
          <>
            {/* Your balance */}
            <section className="overflow-hidden rounded-[1.5rem] bg-ink text-white shadow-lift">
              <div className="relative p-6 sm:p-7">
                <div aria-hidden="true" className="absolute -top-20 -right-16 h-56 w-56 rounded-full bg-accent/25 blur-3xl" />
                <div className="relative">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2.5">
                      <Avatar name={me.name} size="md" />
                      <span>
                        <span className="block text-xs text-white/55">Viewing as</span>
                        <span className="block font-semibold">{me.name}</span>
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={switchPerson}
                      className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                    >
                      Not you? Switch
                    </button>
                  </div>

                  <div className="mt-6">
                    {owed > 0 ? (
                      <>
                        <p className="text-sm text-white/65">You owe</p>
                        <p className="mt-1 font-display text-[clamp(2.8rem,10vw,4.25rem)] leading-none tracking-tight">
                          {formatInr(owed)}
                        </p>
                        <p className="mt-2 text-sm text-white/65">
                          Across {myTransfers.length} payment{myTransfers.length === 1 ? '' : 's'} · pay by UPI below.
                        </p>
                      </>
                    ) : myBalance > 0 ? (
                      <>
                        <p className="text-sm text-white/65">The group owes you</p>
                        <p className="mt-1 font-display text-[clamp(2.8rem,10vw,4.25rem)] leading-none tracking-tight text-leaf-bright">
                          {formatInr(myBalance)}
                        </p>
                        <p className="mt-2 text-sm text-white/65">
                          {incomingTransfers.length === 0
                            ? 'Waiting for the others to settle their balances.'
                            : `Incoming from ${incomingTransfers.length} payment${incomingTransfers.length === 1 ? '' : 's'}. The organiser confirms each one.`}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm text-white/65">Your balance</p>
                        <p className="mt-1 font-display text-[clamp(2.4rem,8vw,3.5rem)] leading-none tracking-tight text-leaf-bright">
                          All settled
                        </p>
                        <p className="mt-2 text-sm text-white/65">You have nothing to pay and nothing to receive.</p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Payments to make */}
            {myTransfers.length > 0 ? (
              <section className="card" aria-labelledby="pay-title">
                <div className="border-b border-line px-5 py-4 sm:px-6">
                  <h2 id="pay-title" className="card-title">
                    Pay your share
                  </h2>
                  <p className="mt-0.5 text-sm text-muted">Open your UPI app, pay the exact amount, then tap “I’ve paid”.</p>
                </div>
                <ul className="divide-y divide-line">
                  {myTransfers.map((t) => {
                    const to = membersById.get(t.toId);
                    const pending = pendingClaimFor(t);
                    return (
                      <li key={`${t.toId}-${t.amountPaise}`} className="px-5 py-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <Avatar name={to?.name ?? '?'} size="lg" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-ink">{to?.name ?? 'Former member'}</p>
                            {to?.upiId ? (
                              <p className="mono mt-0.5 truncate text-muted">{to.upiId}</p>
                            ) : (
                              <p className="mt-0.5 text-xs text-amber">No UPI ID on file. Ask the organiser to add it.</p>
                            )}
                          </div>
                          <p className="amount shrink-0 text-xl">{formatInr(t.amountPaise)}</p>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {pending ? (
                            <span className="badge badge-pending px-3 py-1.5">
                              <Icon name="clock" size={13} />
                              Marked as paid · waiting for confirmation
                            </span>
                          ) : to?.upiId ? (
                            <button type="button" className="btn btn-accent btn-sm px-4" onClick={() => openPay(t)}>
                              Pay via UPI
                              <Icon name="arrow-right" size={14} />
                            </button>
                          ) : (
                            <span className="badge badge-neutral px-3 py-1.5">Payment not possible yet</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {payError ? (
                  <p role="alert" className="mx-5 mb-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger sm:mx-6">
                    {payError}
                  </p>
                ) : null}
                <div className="border-t border-line px-5 py-3.5 sm:px-6">
                  <p className="flex gap-2 text-xs leading-relaxed text-muted">
                    <Icon name="shield" size={15} className="mt-0.5 shrink-0" />
                    Marking a payment does not move money or change balances. The organiser checks the bank and confirms
                    it first.
                  </p>
                </div>
              </section>
            ) : null}

            {/* Incoming payments */}
            {incomingTransfers.length > 0 ? (
              <section className="card" aria-labelledby="incoming-title">
                <div className="border-b border-line px-5 py-4 sm:px-6">
                  <h2 id="incoming-title" className="card-title">
                    Payments coming to you
                  </h2>
                  <p className="mt-0.5 text-sm text-muted">They will pay you by UPI. No action needed from you.</p>
                </div>
                <ul className="divide-y divide-line">
                  {incomingTransfers.map((t) => {
                    const from = membersById.get(t.fromId);
                    return (
                      <li key={`${t.fromId}-${t.amountPaise}`} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                        <Avatar name={from?.name ?? '?'} size="sm" />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{from?.name ?? 'Former member'}</span>
                        <span className="amount text-[0.95rem]">{formatInr(t.amountPaise)}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {/* My payment claims */}
            {myClaims.length > 0 ? (
              <section className="card" aria-labelledby="claims-title">
                <div className="border-b border-line px-5 py-4 sm:px-6">
                  <h2 id="claims-title" className="card-title">
                    Your payment history
                  </h2>
                  <p className="mt-0.5 text-sm text-muted">Only confirmed payments reduce what you owe.</p>
                </div>
                <ul className="divide-y divide-line">
                  {myClaims.map((s) => {
                    const to = membersById.get(s.toId);
                    return (
                      <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">To {to?.name ?? 'Former member'}</p>
                          <p className="mt-0.5 text-xs text-muted">
                            {timeAgo(s.createdAt)} · {formatDateTime(s.createdAt)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="amount text-sm">{formatInr(s.amountPaise)}</span>
                          <span className={`badge badge-${s.status}`}>{STATUS_LABEL[s.status]}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {myClaims.some((s) => s.status === 'rejected') ? (
                  <p className="border-t border-line px-5 py-3 text-xs leading-relaxed text-muted sm:px-6">
                    The organiser could not find a rejected payment in the bank. If you did pay, check the UPI reference
                    with them and mark it as paid again.
                  </p>
                ) : null}
              </section>
            ) : null}

            {/* How it works */}
            <section className="grid gap-3 sm:grid-cols-3" aria-label="How paying works">
              {[
                { n: '1', title: 'Pay in your UPI app', body: 'Tap Pay via UPI, or scan the QR, or copy the UPI ID.' },
                { n: '2', title: 'Tap “I’ve paid”', body: 'Your payment is saved as pending, not final.' },
                { n: '3', title: 'Organiser confirms', body: 'Balances update only after they check the bank.' },
              ].map((s) => (
                <div key={s.n} className="rounded-2xl border border-line bg-white/70 px-4 py-3.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
                    {s.n}
                  </span>
                  <p className="mt-2.5 text-sm font-semibold text-ink">{s.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{s.body}</p>
                </div>
              ))}
            </section>

            <BalancesCard members={view.members} balances={view.balances} transfers={view.transfers} />

            {/* All expenses */}
            <section className="card" aria-labelledby="guest-expenses-title">
              <div className="border-b border-line px-5 py-4 sm:px-6">
                <h2 id="guest-expenses-title" className="card-title">
                  All expenses
                </h2>
                <p className="mt-0.5 text-sm text-muted">The full list, newest first.</p>
              </div>
              {view.expenses.length === 0 ? (
                <p className="px-5 py-6 text-sm text-muted sm:px-6">No expenses have been added yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {view.expenses.map((e) => {
                    const payer = membersById.get(e.payerId);
                    const myShare = me ? e.shares.find((s) => s.memberId === me.id) : undefined;
                    return (
                      <li key={e.id} className="flex items-start gap-3 px-5 py-3.5 sm:px-6">
                        <Avatar name={payer?.name ?? '?'} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{e.note}</p>
                          <p className="mt-0.5 text-xs text-muted">
                            {payer?.name ?? 'Someone'} paid · {formatDateTime(e.createdAt)}
                            {myShare !== undefined && myShare.amountPaise > 0
                              ? ` · your share ${formatInr(myShare.amountPaise)}`
                              : ''}
                          </p>
                        </div>
                        <span className="amount shrink-0 text-sm">{formatInr(e.amountPaise)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <div className="rounded-2xl border border-line bg-white/60 px-5 py-4 text-xs leading-relaxed text-muted">
              <p className="flex gap-2">
                <Icon name="info" size={15} className="mt-0.5 shrink-0" />
                Anyone with this link can view this group, including UPI IDs, and pick any name. Payments count only
                after the organiser confirms them. Need a fresh link? Ask the organiser to reset it.
              </p>
            </div>

            <p className="pt-2 text-center text-xs text-muted">
              Crumbs never holds money. Payments go directly between members through UPI.
            </p>
          </>
        )}
      </main>

      {payTarget && me ? (
        <UpiPayDialog
          open
          onClose={() => {
            setPayTarget(null);
            router.refresh();
          }}
          payeeName={membersById.get(payTarget.toId)?.name ?? 'Member'}
          payeeUpiId={membersById.get(payTarget.toId)?.upiId ?? ''}
          amountPaise={payTarget.amountPaise}
          note={`Crumbs · ${view.group.name}`}
          alreadyClaimed={Boolean(pendingClaimFor(payTarget))}
          onConfirmPaid={confirmPaid}
        />
      ) : null}
    </div>
  );
}

function IdentityPicker({ members, onPick }: { members: MemberView[]; onPick: (id: string) => void }) {
  return (
    <section className="card p-6 sm:p-8" aria-labelledby="who-title">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent-dark">
        <Icon name="users" size={22} />
      </span>
      <h2 id="who-title" className="mt-4 font-display text-3xl leading-tight">
        Who are you?
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">
        Pick your name to see what you owe or are owed. No account or password needed.
      </p>
      {members.length === 0 ? (
        <p className="mt-5 rounded-xl bg-paper px-4 py-3 text-sm text-ink-soft">
          The organiser has not added any members yet. Check back soon.
        </p>
      ) : (
        <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
          {members.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onPick(m.id)}
                className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-card active:translate-y-0"
              >
                <Avatar name={m.name} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{m.name}</span>
                  {m.upiId ? <span className="mono block truncate text-muted">{m.upiId}</span> : null}
                </span>
                <Icon name="arrow-right" size={16} className="shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-5 flex gap-2 text-xs leading-relaxed text-muted">
        <Icon name="info" size={15} className="mt-0.5 shrink-0" />
        Anyone with this link can pick any name. A payment you mark as paid stays pending until the organiser checks it.
      </p>
    </section>
  );
}
