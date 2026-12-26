'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Modal } from '@/components/Modal';
import { apiRequest } from '@/lib/api';

export function NewGroupDialog({ variant = 'card' }: { variant?: 'card' | 'empty' }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setError(null);
    setBusy(false);
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Give your group a name, like “Hostel 204” or “Goa Trip”.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ id: string }>('/api/groups', { method: 'POST', body: { name: name.trim() } });
      router.push(`/groups/${res.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the group. Please try again.');
      setBusy(false);
    }
  }

  return (
    <>
      {variant === 'empty' ? (
        <button type="button" className="btn btn-primary px-6 py-3" onClick={() => setOpen(true)}>
          <Icon name="plus" size={16} />
          Create your first group
        </button>
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
          <Icon name="plus" size={16} />
          New group
        </button>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Create a group"
        subtitle="You can add members and expenses right after."
        maxWidth="sm:max-w-md"
      >
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="group-name" className="label">
              Group name
            </label>
            <input
              id="group-name"
              ref={inputRef}
              className="input"
              placeholder="e.g. Hostel 204, Goa Trip ’26"
              value={name}
              onChange={(e) => setName(e.target.value)}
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
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Creating…' : 'Create group'}
              {!busy ? <Icon name="arrow-right" size={15} /> : null}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
