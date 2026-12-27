'use client';

import { timeAgo } from '@/lib/api';
import type { ActivityView } from '@/lib/types';
import { Icon } from '../icons';

export function ActivityCard({ activity }: { activity: ActivityView[] }) {
  return (
    <section className="card" aria-labelledby="activity-title">
      <div className="border-b border-line px-5 py-4 sm:px-6">
        <h2 id="activity-title" className="card-title">
          Activity
        </h2>
        <p className="mt-0.5 text-sm text-muted">Every change, in order.</p>
      </div>
      {activity.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted sm:px-6">Nothing here yet.</p>
      ) : (
        <ol className="max-h-[26rem] overflow-y-auto px-5 py-4 sm:px-6">
          {activity.map((a, i) => (
            <li key={a.id} className="relative flex gap-3 pb-4 last:pb-0">
              {i < activity.length - 1 ? (
                <span aria-hidden="true" className="absolute top-4 left-[5px] h-full w-px bg-line" />
              ) : null}
              <span aria-hidden="true" className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-surface bg-line-strong" />
              <div className="min-w-0">
                <p className="text-sm leading-snug text-ink-soft">{a.detail}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                  <Icon name="clock" size={11} />
                  {a.actor} · {timeAgo(a.createdAt)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
