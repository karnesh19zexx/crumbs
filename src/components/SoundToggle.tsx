'use client';

import { useSyncExternalStore } from 'react';
import { isSoundMuted, playSound, setSoundMuted, subscribeSound } from '@/lib/sound';
import { Icon } from './icons';

/** Visible mute button. The choice is saved in localStorage. */
export function SoundToggle({ className = 'btn btn-ghost btn-sm' }: { className?: string }) {
  const muted = useSyncExternalStore(subscribeSound, isSoundMuted, () => false);

  function toggle() {
    const next = !muted;
    setSoundMuted(next);
    if (!next) playSound('copy');
  }

  const label = muted ? 'Unmute sounds' : 'Mute sounds';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={muted}
      aria-label={label}
      title={label}
      className={className}
    >
      <Icon name={muted ? 'volume-off' : 'volume'} size={16} />
      <span className="hidden sm:inline">{muted ? 'Sound off' : 'Sound on'}</span>
    </button>
  );
}
