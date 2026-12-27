'use client';

import { useEffect } from 'react';
import { unlockAudio } from '@/lib/sound';

/** Wakes audio on the first tap or key press. It never plays a sound by itself. */
export function SoundProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const onGesture = () => unlockAudio();
    const options: AddEventListenerOptions = { capture: true, passive: true };
    window.addEventListener('pointerdown', onGesture, options);
    window.addEventListener('keydown', onGesture, options);
    window.addEventListener('touchstart', onGesture, options);
    return () => {
      window.removeEventListener('pointerdown', onGesture, options);
      window.removeEventListener('keydown', onGesture, options);
      window.removeEventListener('touchstart', onGesture, options);
    };
  }, []);

  return <>{children}</>;
}
