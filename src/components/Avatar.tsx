const PALETTES = [
  'bg-[#e1f3eb] text-[#0b6b50]',
  'bg-[#f7e7cc] text-[#8a4b00]',
  'bg-[#fdeade] text-[#a2541b]',
  'bg-[#e3eefb] text-[#21558c]',
  'bg-[#fce8ef] text-[#a0325a]',
  'bg-[#f3efd9] text-[#77621a]',
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function paletteFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTES[hash % PALETTES.length];
}

export function Avatar({
  name,
  size = 'md',
  dimmed = false,
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  dimmed?: boolean;
}) {
  const sizes = {
    sm: 'h-7 w-7 text-[10px]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-11 w-11 text-sm',
  } as const;
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-wide select-none ${sizes[size]} ${paletteFor(name)} ${dimmed ? 'opacity-45' : ''}`}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
