'use client';

import { useId } from 'react';
import { motion, type TargetAndTransition, type Transition } from 'motion/react';

export type CrumboMood = 'happy' | 'waiting' | 'shocked' | 'celebrating' | 'sleepy';

const MOTION: Record<CrumboMood, { animate: TargetAndTransition; transition: Transition }> = {
  happy: {
    animate: { rotate: [0, -2.5, 2.5, 0] },
    transition: { duration: 0.6, repeat: Infinity, repeatDelay: 3.2, ease: 'easeInOut' },
  },
  waiting: {
    animate: { rotate: [0, -1.5, 0, 1.5, 0] },
    transition: { duration: 1.2, repeat: Infinity, ease: 'easeInOut' },
  },
  shocked: {
    animate: { x: [0, -4, 4, -4, 4, 0], rotate: [0, -3, 3, -3, 3, 0] },
    transition: { duration: 0.45, ease: 'easeInOut' },
  },
  celebrating: {
    animate: { y: [0, -9, 0, -4, 0], rotate: [0, -3, 3, 0] },
    transition: { duration: 0.8, repeat: Infinity, repeatDelay: 1.1, ease: 'easeInOut' },
  },
  sleepy: {
    animate: { scale: [1, 1.035, 1], y: [0, 1.5, 0] },
    transition: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
  },
};

const COOKIE = '#D98E3F';
const COOKIE_LIGHT = '#E9A95D';
const CHOCO = '#3B2214';
const COIN = '#FFC93C';
const TONGUE = '#FF7A8A';

/**
 * Crumbo, the winking cookie with rupee coin chips.
 * Inline SVG with moods: happy, waiting, shocked, celebrating, sleepy.
 */
export function Crumbo({
  mood = 'happy',
  size = 64,
  className,
}: {
  mood?: CrumboMood;
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const clipId = `crumbo-mouth-${uid}`;
  const shineId = `crumbo-shine-${uid}`;
  const moodMotion = MOTION[mood];

  return (
    <motion.span
      className={`inline-block shrink-0 ${className ?? ''}`}
      style={{ width: size, height: size }}
      animate={moodMotion.animate}
      transition={moodMotion.transition}
      aria-hidden="true"
    >
      <svg viewBox="0 0 132 128" width={size} height={size} fill="none">
        <defs>
          <clipPath id={clipId}>
            <path d="M 45 77 Q 61 88 77 75 Q 74 96 60 96 Q 48 92 45 77 Z" />
          </clipPath>
          <radialGradient id={shineId} cx="38%" cy="30%" r="75%">
            <stop offset="0%" stopColor={COOKIE_LIGHT} />
            <stop offset="100%" stopColor={COOKIE} />
          </radialGradient>
        </defs>

        <g transform="translate(7 4)">
          {/* Cookie body with a bite out of the top right */}
          <path
            d="M 54 20 A 40 40 0 0 1 84 33 C 72 31 70 44 78 49 C 70 55 74 68 92 67 A 40 40 0 1 1 54 20 Z"
            fill={`url(#${shineId})`}
            stroke={CHOCO}
            strokeWidth="5.5"
            strokeLinejoin="round"
          />

          {/* Rupee coin chips */}
          <g>
            <circle cx="31" cy="42" r="10.5" fill={COIN} stroke={CHOCO} strokeWidth="4" />
            <text x="31" y="47" textAnchor="middle" fontSize="14" fontWeight="800" fill={CHOCO} fontFamily="Fredoka, sans-serif">
              ₹
            </text>
          </g>
          <g>
            <circle cx="72" cy="79" r="9.5" fill={COIN} stroke={CHOCO} strokeWidth="4" />
            <text x="72" y="83.5" textAnchor="middle" fontSize="12.5" fontWeight="800" fill={CHOCO} fontFamily="Fredoka, sans-serif">
              ₹
            </text>
          </g>

          {/* Face */}
          {mood === 'happy' ? (
            <>
              <circle cx="43" cy="60" r="5" fill={CHOCO} />
              <circle cx="44.6" cy="58.2" r="1.6" fill="#fff" />
              <path d="M 59 55 Q 67 47 75 55" stroke={CHOCO} strokeWidth="5" strokeLinecap="round" />
              <path d="M 38 73 Q 54 84 70 71 Q 67 92 53 92 Q 41 88 38 73 Z" fill={CHOCO} />
              <ellipse cx="52" cy="90" rx="8" ry="4.5" fill={TONGUE} clipPath={`url(#${clipId})`} />
            </>
          ) : null}

          {mood === 'waiting' ? (
            <>
              <circle cx="43" cy="60" r="5" fill={CHOCO} />
              <circle cx="44.6" cy="58.2" r="1.6" fill="#fff" />
              <circle cx="68" cy="58" r="5" fill={CHOCO} />
              <circle cx="69.6" cy="56.2" r="1.6" fill="#fff" />
              <path d="M 47 82 Q 56 85 65 82" stroke={CHOCO} strokeWidth="4.5" strokeLinecap="round" />
            </>
          ) : null}

          {mood === 'shocked' ? (
            <>
              <circle cx="43" cy="60" r="6.5" fill="#fff" stroke={CHOCO} strokeWidth="4" />
              <circle cx="44" cy="60" r="2.2" fill={CHOCO} />
              <circle cx="68" cy="58" r="6.5" fill="#fff" stroke={CHOCO} strokeWidth="4" />
              <circle cx="69" cy="58" r="2.2" fill={CHOCO} />
              <ellipse cx="55" cy="83" rx="4.5" ry="5.5" fill={CHOCO} />
            </>
          ) : null}

          {mood === 'celebrating' ? (
            <>
              <path d="M 38 60 Q 43 53 48 60" stroke={CHOCO} strokeWidth="5" strokeLinecap="round" />
              <path d="M 62 57 Q 68 50 74 57" stroke={CHOCO} strokeWidth="5" strokeLinecap="round" />
              <path d="M 38 73 Q 54 84 70 71 Q 67 92 53 92 Q 41 88 38 73 Z" fill={CHOCO} />
              <ellipse cx="52" cy="90" rx="8" ry="4.5" fill={TONGUE} clipPath={`url(#${clipId})`} />
            </>
          ) : null}

          {mood === 'sleepy' ? (
            <>
              <path d="M 38 60 Q 43 65 48 60" stroke={CHOCO} strokeWidth="5" strokeLinecap="round" />
              <path d="M 63 58 Q 69 63 75 58" stroke={CHOCO} strokeWidth="5" strokeLinecap="round" />
              <ellipse cx="55" cy="83" rx="4" ry="3" fill={CHOCO} />
            </>
          ) : null}
        </g>

        {/* Mood extras */}
        {mood === 'waiting' ? (
          <>
            {/* Hourglass beside the cookie */}
            <g stroke={CHOCO} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M 105 92 H 123 M 105 116 H 123" />
              <path d="M 107 92 C 107 101 113 103 114 104 C 113 105 107 107 107 116 H 121 C 121 107 115 105 114 104 C 115 103 121 101 121 92 Z" fill="#fff4d6" />
              <path d="M 110 110 H 118 L 114 105 Z" fill={COIN} />
            </g>
          </>
        ) : null}

        {mood === 'shocked' ? (
          <path
            d="M 102 26 C 102 26 94 38 94 43 A 8 8 0 0 0 110 43 C 110 38 102 26 102 26 Z"
            fill="#8AD8FF"
            stroke={CHOCO}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        ) : null}

        {mood === 'celebrating' ? (
          <>
            <circle cx="101" cy="30" r="5" fill={COIN} stroke={CHOCO} strokeWidth="2.5" />
            <rect x="112" y="46" width="7" height="7" rx="2" fill="#FF6B4A" stroke={CHOCO} strokeWidth="2.5" transform="rotate(18 112 46)" />
            <rect x="96" y="14" width="6" height="10" rx="2" fill="#4ADE9B" stroke={CHOCO} strokeWidth="2.5" transform="rotate(-24 96 14)" />
            <circle cx="120" cy="70" r="4" fill="#FF8FA3" stroke={CHOCO} strokeWidth="2.5" />
            <circle cx="14" cy="26" r="4.5" fill={COIN} stroke={CHOCO} strokeWidth="2.5" />
            <rect x="8" y="92" width="6" height="9" rx="2" fill="#C98A3A" stroke={CHOCO} strokeWidth="2.5" transform="rotate(22 8 92)" />
          </>
        ) : null}

        {mood === 'sleepy' ? (
          <>
            {/* Coin pile */}
            <g stroke={CHOCO} strokeWidth="3.5">
              <ellipse cx="102" cy="115" rx="16" ry="6" fill={COIN} />
              <ellipse cx="102" cy="107" rx="16" ry="6" fill={COIN} />
              <ellipse cx="102" cy="99" rx="16" ry="6" fill={COIN} />
            </g>
            <text x="98" y="30" fontSize="20" fontWeight="800" fill={COIN} stroke={CHOCO} strokeWidth="2.5" fontFamily="Fredoka, sans-serif">
              z
            </text>
            <text x="112" y="18" fontSize="13" fontWeight="800" fill={COIN} stroke={CHOCO} strokeWidth="2" fontFamily="Fredoka, sans-serif">
              z
            </text>
          </>
        ) : null}
      </svg>
    </motion.span>
  );
}
