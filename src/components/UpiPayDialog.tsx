'use client';

import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { buildUpiUri } from '@/domain/upi';
import { formatInr } from '@/domain/money';
import { playSound } from '@/lib/sound';
import { CopyButton } from './CopyButton';
import { Crumbo } from './Crumbo';
import { Icon } from './icons';
import { Modal } from './Modal';

export function UpiPayDialog({
  open,
  onClose,
  payeeName,
  payeeUpiId,
  amountPaise,
  note,
  onConfirmPaid,
  alreadyClaimed = false,
}: {
  open: boolean;
  onClose: () => void;
  payeeName: string;
  payeeUpiId: string;
  amountPaise: number;
  note: string;
  onConfirmPaid: () => Promise<void>;
  alreadyClaimed?: boolean;
}) {
  const [qr, setQr] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const upiUri = useMemo(
    () => buildUpiUri({ upiId: payeeUpiId, payeeName, amountPaise, note }),
    [payeeUpiId, payeeName, amountPaise, note],
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setQr(null);
    setQrError(false);
    setError(null);
    setDone(false);
    import('qrcode')
      .then((mod) =>
        mod.default.toDataURL(upiUri, {
          errorCorrectionLevel: 'M',
          margin: 1,
          width: 420,
          color: { dark: '#2b1b3d', light: '#ffffff' },
        }),
      )
      .then((url) => {
        if (!cancelled) setQr(url);
      })
      .catch(() => {
        if (!cancelled) setQrError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, upiUri]);

  async function confirmPaid() {
    setBusy(true);
    setError(null);
    try {
      await onConfirmPaid();
      playSound('ivePaid');
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your payment. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={done ? 'Waiting for the thumbs up' : `Pay ${payeeName}`}
      subtitle={done ? undefined : `${formatInr(amountPaise)} · ${note}`}
      maxWidth="sm:max-w-md"
    >
      {done ? (
        <div className="flex flex-col items-center py-4 text-center">
          <Crumbo mood="waiting" size={96} />
          <h3 className="mt-3 font-display text-2xl font-semibold">Waiting for the thumbs up</h3>
          <p className="mt-2 max-w-xs text-sm leading-relaxed font-medium text-ink-soft">
            Your payment is saved as <strong className="font-extrabold text-ink">pending</strong>. {payeeName}’s balance
            changes only after the organiser confirms it with the bank.
          </p>
          <button type="button" className="btn btn-primary mt-5 w-full" onClick={onClose}>
            Back to the group
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-[16px] border-2 border-ink bg-paper px-4 py-3">
            <div className="min-w-0">
              <p className="eyebrow">Paying to</p>
              <p className="truncate font-extrabold text-ink">{payeeName}</p>
              <p className="mono mt-0.5 truncate text-ink-soft">{payeeUpiId}</p>
            </div>
            <p className="amount shrink-0 pl-3 text-2xl text-owe">{formatInr(amountPaise)}</p>
          </div>

          <div className="flex flex-col items-center rounded-[16px] border-2 border-ink bg-light-panel p-5 text-on-light">
            {qr ? (
              // The QR encodes the UPI link for this exact amount and payee.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`UPI QR code to pay ${payeeName} ${formatInr(amountPaise)}`} className="h-48 w-48 rounded-xl" />
            ) : qrError ? (
              <div className="flex h-48 w-48 flex-col items-center justify-center rounded-xl bg-paper text-center text-xs font-semibold text-ink-soft">
                <Icon name="qr" size={28} />
                <p className="mt-2 px-3">QR could not load. Use the buttons below instead.</p>
              </div>
            ) : (
              <div
                className="flex h-48 w-48 flex-col items-center justify-center rounded-xl bg-paper"
                aria-label="Loading QR code"
              >
                <div className="relative h-20 w-28" aria-hidden="true">
                  {/* The coin flies towards the phone while the QR code builds. */}
                  <motion.span
                    className="absolute top-1/2 left-0 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-coin text-xs font-extrabold text-on-light"
                    animate={{ x: [0, 58], opacity: [0, 1, 1, 0], rotate: [0, 180] }}
                    transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 0.25, ease: 'easeIn' }}
                  >
                    ₹
                  </motion.span>
                  <span className="absolute top-1/2 right-0 flex h-11 w-8 -translate-y-1/2 items-center justify-center rounded-[8px] border-2 border-ink bg-surface">
                    <span className="h-6 w-4 rounded-[3px] border-2 border-ink/60 bg-coin-soft" />
                  </span>
                </div>
                <p className="mt-2 text-xs font-extrabold text-ink-soft">Sending dough…</p>
              </div>
            )}
            <p className="mt-3 text-center text-xs font-semibold text-on-light-soft">Scan with any UPI app</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a href={upiUri} className="btn btn-primary w-full" onClick={() => playSound('openUpi')}>
              <Icon name="external" size={15} />
              Open UPI app
            </a>
            <CopyButton value={payeeUpiId} label="Copy UPI ID" copiedLabel="UPI ID copied" className="btn btn-ghost w-full" />
          </div>

          <p className="flex gap-2 rounded-[14px] border-2 border-ink/20 bg-paper px-3.5 py-2.5 text-xs leading-relaxed font-medium text-ink-soft">
            <Icon name="info" size={15} className="mt-0.5 shrink-0" />
            Some UPI apps warn about links to personal UPI IDs. If the link does not open, use the QR code or copy the
            UPI ID and pay inside your app.
          </p>

          {error ? (
            <p role="alert" className="rounded-[14px] bg-owe-soft px-3.5 py-2.5 text-sm font-semibold text-owe">
              {error}
            </p>
          ) : null}

          {alreadyClaimed ? (
            <div className="flex items-center gap-2 rounded-[14px] bg-amber-soft px-3.5 py-2.5">
              <Crumbo mood="waiting" size={34} />
              <p className="text-sm font-semibold text-amber">
                You already marked this payment as paid. The organiser has not reviewed it yet.
              </p>
            </div>
          ) : (
            <button type="button" onClick={confirmPaid} disabled={busy} className="btn btn-primary w-full">
              {busy ? 'Saving…' : 'I’ve paid in my UPI app'}
            </button>
          )}
          <p className="text-center text-xs font-semibold text-ink-soft">
            The amount counts only after the organiser confirms it.
          </p>
        </div>
      )}
    </Modal>
  );
}
