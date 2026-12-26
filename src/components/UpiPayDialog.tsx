'use client';

import { useEffect, useMemo, useState } from 'react';
import { buildUpiUri } from '@/domain/upi';
import { formatInr } from '@/domain/money';
import { CopyButton } from './CopyButton';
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
          color: { dark: '#2b1d14', light: '#ffffff' },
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
      title={done ? 'Payment marked as paid' : `Pay ${payeeName}`}
      subtitle={done ? undefined : `${formatInr(amountPaise)} · ${note}`}
      maxWidth="sm:max-w-md"
    >
      {done ? (
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-soft text-amber">
            <Icon name="clock" size={26} />
          </span>
          <h3 className="mt-4 font-display text-2xl">Waiting for confirmation</h3>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
            Your payment is saved as <strong className="font-semibold text-ink">pending</strong>. {payeeName}’s balance
            changes only after the organiser confirms it with the bank.
          </p>
          <button type="button" className="btn btn-primary mt-5 w-full" onClick={onClose}>
            Back to the group
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-line bg-paper/60 px-4 py-3">
            <div className="min-w-0">
              <p className="eyebrow">Paying to</p>
              <p className="truncate font-semibold text-ink">{payeeName}</p>
              <p className="mono mt-0.5 truncate text-muted">{payeeUpiId}</p>
            </div>
            <p className="amount shrink-0 pl-3 text-2xl">{formatInr(amountPaise)}</p>
          </div>

          <div className="flex flex-col items-center rounded-2xl border border-line bg-white p-5">
            {qr ? (
              // The QR encodes the UPI link for this exact amount and payee.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`UPI QR code to pay ${payeeName} ${formatInr(amountPaise)}`} className="h-48 w-48 rounded-xl" />
            ) : qrError ? (
              <div className="flex h-48 w-48 flex-col items-center justify-center rounded-xl bg-paper text-center text-xs text-muted">
                <Icon name="qr" size={28} />
                <p className="mt-2 px-3">QR could not load. Use the buttons below instead.</p>
              </div>
            ) : (
              <div className="h-48 w-48 animate-pulse rounded-xl bg-paper-deep" aria-label="Loading QR code" />
            )}
            <p className="mt-3 text-center text-xs text-muted">Scan with any UPI app</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a href={upiUri} className="btn btn-accent w-full">
              <Icon name="external" size={15} />
              Open UPI app
            </a>
            <CopyButton value={payeeUpiId} label="Copy UPI ID" copiedLabel="UPI ID copied" className="btn btn-ghost w-full" />
          </div>

          <p className="flex gap-2 rounded-xl bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-muted">
            <Icon name="info" size={15} className="mt-0.5 shrink-0" />
            Some UPI apps warn about links to personal UPI IDs. If the link does not open, use the QR code or copy the
            UPI ID and pay inside your app.
          </p>

          {error ? (
            <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {error}
            </p>
          ) : null}

          {alreadyClaimed ? (
            <p className="rounded-xl bg-amber-soft px-3.5 py-2.5 text-center text-sm text-amber">
              You already marked this payment as paid. The organiser has not reviewed it yet.
            </p>
          ) : (
            <button type="button" onClick={confirmPaid} disabled={busy} className="btn btn-primary w-full">
              {busy ? 'Saving…' : 'I’ve paid in my UPI app'}
            </button>
          )}
          <p className="text-center text-xs text-muted">
            The amount counts only after the organiser confirms it.
          </p>
        </div>
      )}
    </Modal>
  );
}
