'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { CopyButton } from '../CopyButton';
import { Icon } from '../icons';
import { Modal } from '../Modal';

export function ShareCard({
  group,
  appUrl,
  onRefresh,
}: {
  group: { id: string; token: string; linkVersion: number };
  appUrl?: string | null;
  onRefresh: () => void;
}) {
  const [origin, setOrigin] = useState(appUrl ?? '');
  const [token, setToken] = useState(group.token);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrData, setQrData] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!appUrl) setOrigin(window.location.origin);
  }, [appUrl]);

  useEffect(() => {
    setToken(group.token);
  }, [group.token]);

  const link = `${origin}/g/${group.id}/${token}`;

  useEffect(() => {
    if (!qrOpen || !origin) return;
    let cancelled = false;
    setQrData(null);
    import('qrcode')
      .then((mod) => mod.default.toDataURL(link, { margin: 1, width: 480, color: { dark: '#2b1b3d', light: '#ffffff' } }))
      .then((url) => {
        if (!cancelled) setQrData(url);
      })
      .catch(() => {
        if (!cancelled) setError('Could not draw the QR code. Copy the link instead.');
      });
    return () => {
      cancelled = true;
    };
  }, [qrOpen, origin, link]);

  async function reset() {
    const ok = window.confirm(
      'Reset the invite link? The current link stops working at once, and anyone using it will need the new one.',
    );
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ token: string }>(`/api/groups/${group.id}/reset-link`, { method: 'POST' });
      setToken(res.token);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset the link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" aria-labelledby="share-title">
      <div className="border-b border-line px-5 py-4 sm:px-6">
        <h2 id="share-title" className="card-title">
          Share link
        </h2>
        <p className="mt-0.5 text-sm text-muted">Friends open this to see balances and pay by UPI.</p>
      </div>

      <div className="space-y-3 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2 rounded-xl border border-line bg-paper/70 px-3 py-2">
          <Icon name="link" size={15} className="shrink-0 text-muted" />
          <input
            readOnly
            aria-label="Invite link"
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className="mono min-w-0 flex-1 bg-transparent text-ink-soft outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <CopyButton value={link} label="Copy link" copiedLabel="Link copied" className="btn btn-primary btn-sm w-full" />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQrOpen(true)}>
            <Icon name="qr" size={14} />
            Show QR
          </button>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <p className="flex gap-2 rounded-xl bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-muted">
          <Icon name="info" size={15} className="mt-0.5 shrink-0" />
          Anyone with this link can view the group, including UPI IDs, and can claim any name to mark a payment. A claim
          stays pending until you confirm it.
        </p>

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-muted">Link version {group.linkVersion}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset} disabled={busy}>
            <Icon name="refresh" size={14} />
            {busy ? 'Resetting…' : 'Reset link'}
          </button>
        </div>
      </div>

      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="Scan to open the group" subtitle="Anyone who scans can view and claim a name." maxWidth="sm:max-w-sm">
        <div className="flex flex-col items-center">
          {qrData ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrData} alt="QR code for the group invite link" className="h-56 w-56 rounded-2xl border border-line" />
          ) : (
            <div className="h-56 w-56 animate-pulse rounded-2xl bg-paper-deep" aria-label="Loading QR code" />
          )}
          <div className="mt-4 flex w-full items-center gap-2">
            <CopyButton value={link} label="Copy link" copiedLabel="Link copied" className="btn btn-primary btn-sm flex-1" />
            <button type="button" className="btn btn-ghost btn-sm flex-1" onClick={() => setQrOpen(false)}>
              Close
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
