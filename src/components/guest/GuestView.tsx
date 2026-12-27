'use client';

import { motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatInr } from '@/domain/money';
import { apiRequest, formatDateTime, newIdempotencyKey, timeAgo } from '@/lib/api';
import { playSound } from '@/lib/sound';
import type { GroupView, MemberView, SettlementView, TransferView } from '@/lib/types';
import { Avatar } from '../Avatar';
import { Crumbo } from '../Crumbo';
import { BalancesCard } from '../group/BalancesCard';
import { Icon, LogoMark } from '../icons';
import { Modal } from '../Modal';
import { SoundToggle } from '../SoundToggle';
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
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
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
  const myLeaveRequests = me ? view.leaveRequests.filter((r) => r.memberId === me.id) : [];
  const leavePending = myLeaveRequests.some((r) => r.status === 'pending');
  const hasPendingPayment = me
    ? view.settlements.some((s) => s.status === 'pending' && (s.fromId === me.id || s.toId === me.id))
    : false;
  const canAskLeave = Boolean(me) && myBalance === 0 && !hasPendingPayment && !leavePending;

  function openLeave() {
    setLeaveError(null);
    setLeaveBusy(false);
    setLeaveOpen(true);
  }

  async function askToLeave() {
    if (!me) return;
    setLeaveBusy(true);
    setLeaveError(null);
    try {
      await apiRequest(`/api/g/${view.group.id}/${view.group.token}/leave-requests`, {
        method: 'POST',
        body: { memberId: me.id },
      });
      setLeaveOpen(false);
      router.refresh();
    } catch (err) {
      setLeaveError(err instanceof Error ? err.message : 'Could not send your request.');
      setLeaveBusy(false);
    }
  }

  const pendingClaimFor = (t: TransferView) =>
    view.settlements.find(
      (s) => s.status === 'pending' && s.fromId === t.fromId && s.toId === t.toId && s.amountPaise === t.amountPaise,
    );

  function openPay(target: TransferView) {
    payKeyRef.current = newIdempotencyKey();
    setPayError(null);
    playSound('openUpi');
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
    <div className="relative min-h-dvh overflow-x-hidden bg-paper">
      {/* Soft bakery dots in the background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-coin/30 blur-3xl" />
        <div className="absolute top-40 -right-28 h-80 w-80 rounded-full bg-accent/15 blur-3xl" />
        <div className="absolute top-24 left-[8%] hidden h-3 w-3 rounded-full bg-coin/70 lg:block" />
        <div className="absolute top-72 right-[10%] hidden h-4 w-4 rounded-full bg-accent/40 lg:block" />
      </div>

      <header className="sticky top-0 z-30 border-b-2 border-ink bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-5">
          <span className="flex items-center gap-2.5">
            <LogoMark size={34} />
            <span className="font-display text-2xl leading-none font-semibold tracking-tight">Crumbs</span>
          </span>
          <span className="flex items-center gap-2">
            <SoundToggle className="inline-flex items-center gap-1.5 rounded-[12px] border-2 border-ink bg-surface px-2.5 py-1 text-xs font-extrabold text-ink shadow-chip transition hover:bg-coin-soft" />
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-coin px-3 py-1 text-xs font-extrabold text-on-light shadow-chip">
              <Icon name="users" size={12} />
              Guest view
            </span>
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-5 sm:py-8 lg:py-10">
        {/* Group heading */}
        <div className="mb-6 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">You’re invited to settle up</p>
            <h1 className="mt-1 font-display text-[clamp(2.2rem,7vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.015em] break-words">
              {view.group.name}
            </h1>
            <p className="mt-2 text-sm font-semibold text-ink-soft">
              {totalMembers} {totalMembers === 1 ? 'member' : 'members'} · {formatInr(view.totalSpentPaise)} spent ·{' '}
              {view.expenses.length} {view.expenses.length === 1 ? 'expense' : 'expenses'}
            </p>
          </div>
          <Crumbo mood="happy" size={72} className="hidden shrink-0 sm:inline-block" />
        </div>

        {!loaded ? (
          <div className="card flex min-h-52 flex-col items-center justify-center gap-2 p-8 text-center">
            <Crumbo mood="waiting" size={84} />
            <p className="font-display text-xl font-semibold">Counting crumbs…</p>
          </div>
        ) : !me ? (
          <IdentityPicker members={active} onPick={choose} />
        ) : (
          <>
            <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
              {/* Left column: what you owe and how to pay */}
              <div className="min-w-0 space-y-5">
                {/* Your balance */}
                <section className="card animate-rise relative overflow-hidden p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={me.name} size="md" />
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-ink-soft">Viewing as</span>
                        <span className="block truncate font-extrabold">{me.name}</span>
                      </span>
                    </span>
                    <button type="button" onClick={switchPerson} className="btn btn-ghost btn-sm shrink-0">
                      Not you? Switch
                    </button>
                  </div>

                  <div className="mt-5 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      {owed > 0 ? (
                        <>
                          <p className="text-sm font-bold text-ink-soft">You owe</p>
                          <p className="amount mt-1 font-display text-[clamp(2.6rem,11vw,4.25rem)] leading-none font-semibold tracking-tight text-owe">
                            {formatInr(owed)}
                          </p>
                          <p className="mt-2 text-sm font-semibold text-ink-soft">
                            Across {myTransfers.length} payment{myTransfers.length === 1 ? '' : 's'} · pay by UPI below.
                          </p>
                        </>
                      ) : myBalance > 0 ? (
                        <>
                          <p className="text-sm font-bold text-ink-soft">The group owes you</p>
                          <p className="amount mt-1 font-display text-[clamp(2.6rem,11vw,4.25rem)] leading-none font-semibold tracking-tight text-money">
                            {formatInr(myBalance)}
                          </p>
                          <p className="mt-2 text-sm font-semibold text-ink-soft">
                            {incomingTransfers.length === 0
                              ? 'Waiting for the others to settle their balances.'
                              : `Incoming from ${incomingTransfers.length} payment${incomingTransfers.length === 1 ? '' : 's'}. The organiser confirms each one.`}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-bold text-ink-soft">Your balance</p>
                          <p className="mt-1 font-display text-[clamp(2.2rem,8vw,3.4rem)] leading-none font-semibold tracking-tight text-money">
                            All square.
                          </p>
                          <p className="mt-2 text-sm font-semibold text-ink-soft">
                            You have nothing to pay and nothing to receive. Nap time.
                          </p>
                        </>
                      )}
                    </div>
                    <Crumbo
                      mood={owed > 0 ? 'happy' : myBalance > 0 ? 'celebrating' : 'sleepy'}
                      size={82}
                      className="hidden shrink-0 sm:inline-block"
                    />
                  </div>
                </section>

                {/* Ask to leave */}
                <section className="card animate-rise [animation-delay:30ms] p-5 sm:p-6" aria-labelledby="leave-title">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 id="leave-title" className="font-display text-lg leading-tight font-semibold">
                        Leaving the group?
                      </h2>
                      <p className="mt-0.5 text-sm font-medium text-ink-soft">
                        {leavePending
                          ? 'Your request is waiting for the organiser to review it.'
                          : myBalance !== 0
                            ? 'You can ask to leave when your balance is zero.'
                            : hasPendingPayment
                              ? 'You can ask to leave after the organiser reviews your pending payments.'
                              : 'You can ask the organiser to remove you. Your past expenses stay on record.'}
                      </p>
                    </div>
                    {leavePending ? (
                      <span className="badge badge-pending px-3 py-1.5">
                        <Icon name="clock" size={13} />
                        Request pending
                      </span>
                    ) : canAskLeave ? (
                      <button type="button" className="btn btn-danger btn-sm shrink-0" onClick={openLeave}>
                        Ask to leave
                      </button>
                    ) : null}
                  </div>
                </section>

                {/* Payments to make */}
                {myTransfers.length > 0 ? (
                  <section className="card animate-rise [animation-delay:60ms]" aria-labelledby="pay-title">
                    <div className="border-b-2 border-ink px-5 py-4 sm:px-6">
                      <h2 id="pay-title" className="card-title">
                        Pay your share
                      </h2>
                      <p className="mt-0.5 text-sm font-medium text-ink-soft">
                        Open your UPI app, pay the exact amount, then tap “I’ve paid”.
                      </p>
                    </div>
                    <ul className="divide-y-2 divide-ink/15">
                      {myTransfers.map((t) => {
                        const to = membersById.get(t.toId);
                        const pending = pendingClaimFor(t);
                        return (
                          <li key={`${t.toId}-${t.amountPaise}`} className="px-5 py-4 sm:px-6">
                            <div className="flex items-center gap-3">
                              <Avatar name={to?.name ?? '?'} size="lg" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-extrabold text-ink">{to?.name ?? 'Former member'}</p>
                                {to?.upiId ? (
                                  <p className="mono mt-0.5 truncate text-ink-soft">{to.upiId}</p>
                                ) : (
                                  <p className="mt-0.5 text-xs font-bold text-amber">
                                    No UPI ID on file. Ask the organiser to add it.
                                  </p>
                                )}
                              </div>
                              <p className="amount shrink-0 text-xl text-owe">{formatInr(t.amountPaise)}</p>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {pending ? (
                                <span className="inline-flex items-center gap-2">
                                  <Crumbo mood="waiting" size={34} />
                                  <span className="badge badge-pending px-3 py-1.5">
                                    <Icon name="clock" size={13} />
                                    Marked as paid · waiting for confirmation
                                  </span>
                                </span>
                              ) : to?.upiId ? (
                                <button type="button" className="btn btn-primary btn-sm px-4 py-2" onClick={() => openPay(t)}>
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
                      <p role="alert" className="mx-5 mb-4 rounded-[14px] bg-owe-soft px-3.5 py-2.5 text-sm font-semibold text-owe sm:mx-6">
                        {payError}
                      </p>
                    ) : null}
                    <div className="border-t-2 border-ink px-5 py-3.5 sm:px-6">
                      <p className="flex gap-2 text-xs leading-relaxed font-medium text-ink-soft">
                        <Icon name="shield" size={15} className="mt-0.5 shrink-0" />
                        Marking a payment does not move money or change balances. The organiser checks the bank and
                        confirms it first.
                      </p>
                    </div>
                  </section>
                ) : null}

                {/* Incoming payments */}
                {incomingTransfers.length > 0 ? (
                  <section className="card animate-rise [animation-delay:120ms]" aria-labelledby="incoming-title">
                    <div className="border-b-2 border-ink px-5 py-4 sm:px-6">
                      <h2 id="incoming-title" className="card-title">
                        Payments coming to you
                      </h2>
                      <p className="mt-0.5 text-sm font-medium text-ink-soft">
                        They will pay you by UPI. No action needed from you.
                      </p>
                    </div>
                    <ul className="divide-y-2 divide-ink/15">
                      {incomingTransfers.map((t) => {
                        const from = membersById.get(t.fromId);
                        return (
                          <li key={`${t.fromId}-${t.amountPaise}`} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                            <Avatar name={from?.name ?? '?'} size="sm" />
                            <span className="min-w-0 flex-1 truncate text-sm font-extrabold">
                              {from?.name ?? 'Former member'}
                            </span>
                            <span className="amount text-[0.95rem] text-money">+{formatInr(t.amountPaise)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ) : null}
              </div>

              {/* Right column: history, balances and expenses */}
              <div className="min-w-0 space-y-5">
                {/* My payment claims */}
                {myClaims.length > 0 ? (
                  <section className="card animate-rise [animation-delay:90ms]" aria-labelledby="claims-title">
                    <div className="border-b-2 border-ink px-5 py-4 sm:px-6">
                      <h2 id="claims-title" className="card-title">
                        Your payment history
                      </h2>
                      <p className="mt-0.5 text-sm font-medium text-ink-soft">
                        Only confirmed payments reduce what you owe.
                      </p>
                    </div>
                    <ul className="divide-y-2 divide-ink/15">
                      {myClaims.map((s) => {
                        const to = membersById.get(s.toId);
                        return (
                          <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-extrabold text-ink">
                                To {to?.name ?? 'Former member'}
                              </p>
                              <p className="mt-0.5 text-xs font-medium text-ink-soft">
                                {timeAgo(s.createdAt)} · {formatDateTime(s.createdAt)}
                              </p>
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-1.5">
                              <span className="amount text-sm">{formatInr(s.amountPaise)}</span>
                              {s.status === 'confirmed' ? (
                                <PaidStamp />
                              ) : (
                                <span className={`badge badge-${s.status}`}>{STATUS_LABEL[s.status]}</span>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    {myClaims.some((s) => s.status === 'rejected') ? (
                      <div className="flex items-center gap-3 border-t-2 border-ink px-5 py-3.5 sm:px-6">
                        <Crumbo mood="shocked" size={58} className="shrink-0" />
                        <div className="min-w-0 flex-1 text-left">
                          <p className="font-display text-base font-semibold">Hmm, that didn’t land.</p>
                          <p className="mt-0.5 text-xs leading-relaxed font-medium text-ink-soft">
                            The organiser could not find a rejected payment in the bank. If you did pay, check the UPI
                            reference with them and mark it as paid again.
                          </p>
                        </div>
                      </div>
                    ) : null}
                  </section>
                ) : null}

                <div className="animate-rise [animation-delay:150ms]">
                  <BalancesCard members={view.members} balances={view.balances} transfers={view.transfers} />
                </div>

                {/* All expenses */}
                <section className="card animate-rise [animation-delay:180ms]" aria-labelledby="guest-expenses-title">
                  <div className="border-b-2 border-ink px-5 py-4 sm:px-6">
                    <h2 id="guest-expenses-title" className="card-title">
                      All expenses
                    </h2>
                    <p className="mt-0.5 text-sm font-medium text-ink-soft">The full list, newest first.</p>
                  </div>
                  {view.expenses.length === 0 ? (
                    <div className="flex flex-col items-center px-5 py-7 text-center sm:px-6">
                      <Crumbo mood="sleepy" size={64} />
                      <p className="mt-2 font-display text-lg font-semibold">No crumbs yet.</p>
                      <p className="mt-0.5 text-sm font-medium text-ink-soft">
                        No expenses have been added yet. Check back after the organiser adds one.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y-2 divide-ink/15">
                      {view.expenses.map((e) => {
                        const payer = membersById.get(e.payerId);
                        const myShare = me ? e.shares.find((s) => s.memberId === me.id) : undefined;
                        return (
                          <li key={e.id} className="flex items-start gap-3 px-5 py-3.5 sm:px-6">
                            <Avatar name={payer?.name ?? '?'} size="sm" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-extrabold text-ink">{e.note}</p>
                              <p className="mt-0.5 text-xs font-medium text-ink-soft">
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
              </div>
            </div>

            {/* How it works */}
            <section className="mt-5 grid gap-3 sm:grid-cols-3" aria-label="How paying works">
              {[
                { n: '1', title: 'Pay in your UPI app', body: 'Tap Pay via UPI, or scan the QR, or copy the UPI ID.' },
                { n: '2', title: 'Tap “I’ve paid”', body: 'Your payment is saved as pending, not final.' },
                { n: '3', title: 'Organiser confirms', body: 'Balances update only after they check the bank.' },
              ].map((s) => (
                <div
                  key={s.n}
                  className="rounded-[20px] border-2 border-ink bg-surface px-4 py-3.5 shadow-chip"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-coin text-xs font-extrabold text-on-light">
                    {s.n}
                  </span>
                  <p className="mt-2.5 font-display text-base font-semibold text-ink">{s.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed font-medium text-ink-soft">{s.body}</p>
                </div>
              ))}
            </section>

            <div className="mt-5 rounded-[16px] border-2 border-ink/20 bg-surface/80 px-5 py-4 text-xs leading-relaxed font-medium text-ink-soft">
              <p className="flex gap-2">
                <Icon name="info" size={15} className="mt-0.5 shrink-0" />
                Anyone with this link can view this group, including UPI IDs, and pick any name. Payments count only
                after the organiser confirms them. Need a fresh link? Ask the organiser to reset it.
              </p>
            </div>

            <p className="pt-5 pb-2 text-center text-xs font-semibold text-ink-soft">
              Crumbs never holds money. Payments go directly between members through UPI.
            </p>
          </>
        )}
      </main>

      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Ask to leave this group?"
        subtitle="The organiser approves or rejects your request. You keep your history."
        maxWidth="sm:max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed font-medium text-ink-soft">
            Send a request to leave “{view.group.name}”. Your balance is zero and you have no pending payments.
          </p>
          {leaveError ? (
            <p role="alert" className="rounded-xl bg-owe-soft px-3.5 py-2.5 text-sm font-semibold text-owe">
              {leaveError}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 border-t-2 border-ink pt-4 sm:flex-row sm:justify-end">
            <button type="button" className="btn btn-ghost" onClick={() => setLeaveOpen(false)} disabled={leaveBusy}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={askToLeave} disabled={leaveBusy}>
              {leaveBusy ? 'Sending…' : 'Ask to leave'}
            </button>
          </div>
        </div>
      </Modal>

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
    <section className="card mx-auto max-w-xl p-6 sm:p-8" aria-labelledby="who-title">
      <div className="flex flex-col items-center text-center">
        <Crumbo mood="happy" size={104} />
        <h2 id="who-title" className="mt-2 font-display text-3xl leading-tight font-semibold">
          Who are you?
        </h2>
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed font-medium text-ink-soft">
          Pick your name to see what you owe or are owed. No account or password needed.
        </p>
      </div>
      {members.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-[16px] border-2 border-ink/20 bg-paper px-4 py-6 text-center">
          <Crumbo mood="sleepy" size={64} />
          <p className="mt-2 text-sm font-semibold text-ink">
            The organiser has not added any members yet. Check back soon.
          </p>
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {members.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onPick(m.id)}
                className="flex w-full items-center gap-3 rounded-[16px] border-2 border-ink bg-surface px-4 py-3 text-left shadow-chip transition duration-150 hover:-translate-y-0.5 hover:bg-coin-soft active:translate-y-[3px] active:shadow-none"
              >
                <Avatar name={m.name} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold text-ink">{m.name}</span>
                  {m.upiId ? <span className="mono block truncate text-ink-soft">{m.upiId}</span> : null}
                </span>
                <Icon name="arrow-right" size={16} className="shrink-0 text-ink" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-5 flex gap-2 text-xs leading-relaxed font-medium text-ink-soft">
        <Icon name="info" size={15} className="mt-0.5 shrink-0" />
        Anyone with this link can pick any name. A payment you mark as paid stays pending until the organiser checks it.
      </p>
    </section>
  );
}

const CONFETTI = [
  { dx: -26, dy: -30, color: 'var(--c-coin)', rotate: -90, round: true },
  { dx: 24, dy: -34, color: 'var(--c-primary)', rotate: 120, round: false },
  { dx: -34, dy: 4, color: 'var(--c-money)', rotate: 70, round: false },
  { dx: 34, dy: -6, color: 'var(--c-coin)', rotate: -140, round: true },
  { dx: -14, dy: 26, color: 'var(--c-owe)', rotate: 40, round: false },
  { dx: 18, dy: 28, color: 'var(--c-violet)', rotate: -60, round: false },
  { dx: 0, dy: -40, color: 'var(--c-coin)', rotate: 160, round: true },
  { dx: -42, dy: -18, color: 'var(--c-primary)', rotate: 200, round: false },
];

/** Big PAID stamp with coin and crumb confetti. Only shown for confirmed payments. */
function PaidStamp() {
  return (
    <span className="relative inline-flex items-center justify-center">
      <motion.span
        className="relative z-10 inline-flex -rotate-6 items-center rounded-[8px] border-[3px] border-money px-2 py-0.5 font-display text-sm leading-none font-semibold tracking-[0.16em] text-money uppercase"
        initial={{ opacity: 0, scale: 1.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.32, ease: 'backOut' }}
        aria-label="Paid"
      >
        PAID
      </motion.span>
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 z-0">
        {CONFETTI.map((c, i) => (
          <motion.span
            key={i}
            className="absolute block"
            style={{
              width: c.round ? 7 : 6,
              height: c.round ? 7 : 10,
              borderRadius: c.round ? '999px' : '2px',
              background: c.color,
              border: '1.5px solid var(--c-ink)',
            }}
            initial={{ opacity: 0, x: 0, y: 0, rotate: 0 }}
            animate={{ opacity: [0, 1, 0], x: c.dx, y: c.dy, rotate: c.rotate }}
            transition={{ duration: 1.25, delay: 0.1 + i * 0.015, ease: 'easeOut' }}
          />
        ))}
      </span>
    </span>
  );
}
