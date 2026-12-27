'use client';

import { useEffect } from 'react';
import { Icon } from './icons';

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'sm:max-w-lg',
  labelledBy,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
  labelledBy?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Close dialog"
        className="animate-fade absolute inset-0 cursor-default bg-[#2b1b3d]/55 backdrop-blur-[3px]"
        onClick={onClose}
        tabIndex={-1}
      />
      <div
        className={`animate-pop relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[20px] border-2 border-ink bg-surface shadow-lift sm:rounded-[20px] ${maxWidth}`}
        aria-labelledby={labelledBy}
      >
        <div className="flex items-start justify-between gap-4 border-b-2 border-ink px-5 py-4 sm:px-6">
          <div>
            <h2 id={labelledBy} className="font-display text-2xl leading-tight font-semibold text-ink">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-sm font-medium text-ink-soft">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-surface text-ink transition hover:bg-coin-soft"
            aria-label="Close"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  );
}
