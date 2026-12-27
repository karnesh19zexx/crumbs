'use client';

/**
 * Small Web Audio sound engine. Every sound is synthesised in code; there are no audio files.
 * Sounds play only after a user action or a server-confirmed result. Mute choice is saved in localStorage.
 */

export type SoundName =
  | 'addPerson'
  | 'removePerson'
  | 'addExpense'
  | 'splitPreview'
  | 'openUpi'
  | 'ivePaid'
  | 'confirmed'
  | 'rejected'
  | 'allSettled'
  | 'copy';

const STORAGE_KEY = 'crumbs:sound-muted';
const listeners = new Set<() => void>();
let mutedCache: boolean | null = null;
let storageBound = false;

function readMuted(): boolean {
  if (mutedCache !== null) return mutedCache;
  if (typeof window === 'undefined') return false;
  try {
    mutedCache = window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    mutedCache = false;
  }
  return mutedCache;
}

function emit() {
  for (const listener of listeners) listener();
}

export function isSoundMuted(): boolean {
  return readMuted();
}

export function setSoundMuted(muted: boolean): void {
  mutedCache = muted;
  if (typeof window !== 'undefined') {
    try {
      if (muted) window.localStorage.setItem(STORAGE_KEY, '1');
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be blocked; the choice still applies for this visit.
    }
  }
  emit();
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  if (!storageBound && typeof window !== 'undefined') {
    storageBound = true;
    window.addEventListener('storage', (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      mutedCache = e.newValue === '1';
      emit();
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    const created = new Ctor();
    const out = created.createGain();
    out.gain.value = 0.9;
    out.connect(created.destination);
    ctx = created;
    master = out;
  } catch {
    ctx = null;
    master = null;
  }
  return ctx;
}

/** Call from a user gesture so the browser lets audio start. Never plays a sound. */
export function unlockAudio(): void {
  const c = getContext();
  if (c && c.state === 'suspended') {
    c.resume().catch(() => {});
  }
}

function getNoise(c: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(c.sampleRate * 2);
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

function envelope(c: AudioContext, dest: AudioNode, start: number, peak: number, attack: number, duration: number) {
  const gain = c.createGain();
  const safePeak = Math.max(peak, 0.0002);
  const end = start + Math.max(duration, attack + 0.01);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(safePeak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  gain.connect(dest);
  return gain;
}

type ToneOptions = {
  freq: number;
  start: number;
  dur: number;
  type?: OscillatorType;
  peak?: number;
  attack?: number;
  endFreq?: number;
};

function tone(c: AudioContext, dest: AudioNode, o: ToneOptions, extraGain = 1) {
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, o.start);
  if (o.endFreq) osc.frequency.exponentialRampToValueAtTime(o.endFreq, o.start + o.dur);
  const gain = envelope(c, dest, o.start, (o.peak ?? 0.12) * extraGain, o.attack ?? 0.006, o.dur);
  osc.connect(gain);
  osc.start(o.start);
  osc.stop(o.start + o.dur + 0.03);
}

type NoiseOptions = {
  start: number;
  dur: number;
  peak?: number;
  attack?: number;
  type?: BiquadFilterType;
  freq?: number;
  endFreq?: number;
  q?: number;
};

function noise(c: AudioContext, dest: AudioNode, o: NoiseOptions, extraGain = 1) {
  const src = c.createBufferSource();
  src.buffer = getNoise(c);
  const filter = c.createBiquadFilter();
  filter.type = o.type ?? 'bandpass';
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(o.freq ?? 2000, o.start);
  if (o.endFreq) filter.frequency.exponentialRampToValueAtTime(o.endFreq, o.start + o.dur);
  const gain = envelope(c, dest, o.start, (o.peak ?? 0.1) * extraGain, o.attack ?? 0.004, o.dur);
  src.connect(filter);
  filter.connect(gain);
  src.start(o.start, Math.random() * 0.4);
  src.stop(o.start + o.dur + 0.03);
}

function playAddPerson(c: AudioContext, t: number, out: AudioNode) {
  // Bubbly pop.
  tone(c, out, { freq: 360, endFreq: 720, start: t, dur: 0.11, peak: 0.18, attack: 0.008 });
  tone(c, out, { freq: 720, endFreq: 1080, start: t + 0.085, dur: 0.09, peak: 0.12, attack: 0.006 });
}

function playRemovePerson(c: AudioContext, t: number, out: AudioNode) {
  // Dry cookie crumble.
  tone(c, out, { freq: 150, endFreq: 90, start: t, dur: 0.08, peak: 0.06 });
  for (let i = 0; i < 6; i += 1) {
    noise(c, out, {
      start: t + i * 0.042 + Math.random() * 0.012,
      dur: 0.05,
      peak: 0.085 - i * 0.008,
      type: 'bandpass',
      freq: 1500 + i * 320 + Math.random() * 400,
      q: 1.4,
    });
  }
}

function playAddExpense(c: AudioContext, t: number, out: AudioNode) {
  // Cash register "cha-ching".
  noise(c, out, { start: t, dur: 0.03, peak: 0.07, type: 'highpass', freq: 2500 });
  tone(c, out, { freq: 1568, start: t + 0.05, dur: 0.2, type: 'triangle', peak: 0.13 });
  tone(c, out, { freq: 2349, start: t + 0.055, dur: 0.16, peak: 0.06 });
  tone(c, out, { freq: 2093, start: t + 0.16, dur: 0.28, type: 'triangle', peak: 0.15 });
  tone(c, out, { freq: 3136, start: t + 0.165, dur: 0.22, peak: 0.07 });
  noise(c, out, { start: t + 0.02, dur: 0.05, peak: 0.04, type: 'lowpass', freq: 500 });
}

function playSplitPreview(c: AudioContext, t: number, out: AudioNode) {
  // Crisp cookie snap.
  tone(c, out, { freq: 950, endFreq: 480, start: t, dur: 0.04, type: 'triangle', peak: 0.06 });
  noise(c, out, { start: t, dur: 0.045, peak: 0.13, type: 'bandpass', freq: 3200, q: 1.2 });
  noise(c, out, { start: t + 0.032, dur: 0.06, peak: 0.07, type: 'highpass', freq: 2000 });
}

function playOpenUpi(c: AudioContext, t: number, out: AudioNode) {
  // Coin flick and whoosh.
  tone(c, out, { freq: 2480, start: t, dur: 0.16, peak: 0.11 });
  tone(c, out, { freq: 3720, start: t + 0.005, dur: 0.12, peak: 0.045 });
  noise(c, out, { start: t + 0.08, dur: 0.25, peak: 0.1, type: 'bandpass', freq: 450, endFreq: 2600, q: 0.8 });
}

function playIvePaid(c: AudioContext, t: number, out: AudioNode) {
  // Coin dropping into a jar.
  tone(c, out, { freq: 1975, start: t, dur: 0.14, peak: 0.09 });
  tone(c, out, { freq: 2637, start: t + 0.005, dur: 0.1, peak: 0.045 });
  tone(c, out, { freq: 1400, endFreq: 700, start: t + 0.12, dur: 0.14, type: 'triangle', peak: 0.08 });
  tone(c, out, { freq: 2850, start: t + 0.25, dur: 0.1, peak: 0.1 });
  tone(c, out, { freq: 1900, start: t + 0.25, dur: 0.12, type: 'triangle', peak: 0.065 });
  noise(c, out, { start: t + 0.25, dur: 0.09, peak: 0.06, type: 'lowpass', freq: 700 });
}

function playConfirmed(c: AudioContext, t: number, out: AudioNode) {
  // Signature sound: rising coin jingle (C6 E6 G6 C7) and a stamp thud. Louder than the rest.
  const boost = 1.9;
  const notes = [1046.5, 1318.5, 1568, 2093];
  notes.forEach((freq, i) => {
    const start = t + i * 0.085;
    tone(c, out, { freq, start, dur: 0.42, type: 'triangle', peak: 0.14, attack: 0.006 }, boost);
    tone(c, out, { freq: freq * 2.01, start, dur: 0.2, peak: 0.05, attack: 0.004 }, boost);
  });
  tone(c, out, { freq: 4186, start: t + 0.27, dur: 0.55, peak: 0.035 }, boost);
  // Stamp thud.
  tone(c, out, { freq: 120, endFreq: 52, start: t + 0.38, dur: 0.18, peak: 0.16, attack: 0.004 }, boost);
  noise(c, out, { start: t + 0.38, dur: 0.12, peak: 0.09, type: 'lowpass', freq: 400 }, boost);
  // Tiny tail chime.
  tone(c, out, { freq: 1568, start: t + 0.46, dur: 0.5, peak: 0.035 }, boost);
}

function playRejected(c: AudioContext, t: number, out: AudioNode) {
  // Gentle two-note "uh-oh".
  tone(c, out, { freq: 440, start: t, dur: 0.16, type: 'triangle', peak: 0.13, attack: 0.01 });
  tone(c, out, { freq: 330, start: t + 0.17, dur: 0.24, type: 'triangle', peak: 0.12, attack: 0.01 });
}

function playAllSettled(c: AudioContext, t: number, out: AudioNode) {
  // Tiny victory tune, then a sleepy sigh.
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const start = t + i * 0.075;
    tone(c, out, { freq, start, dur: 0.22, type: 'triangle', peak: 0.13 });
    tone(c, out, { freq: freq * 2, start, dur: 0.12, peak: 0.035 });
  });
  noise(c, out, { start: t + 0.5, dur: 0.5, peak: 0.055, attack: 0.12, type: 'bandpass', freq: 900, endFreq: 280, q: 0.7 });
  tone(c, out, { freq: 240, endFreq: 160, start: t + 0.55, dur: 0.45, peak: 0.045, attack: 0.1 });
}

function playCopy(c: AudioContext, t: number, out: AudioNode) {
  // Light tick.
  tone(c, out, { freq: 1568, start: t, dur: 0.035, peak: 0.08, attack: 0.002 });
  noise(c, out, { start: t, dur: 0.02, peak: 0.035, type: 'highpass', freq: 3000 });
}

function schedule(name: SoundName, c: AudioContext, out: AudioNode) {
  const t = c.currentTime + 0.01;
  switch (name) {
    case 'addPerson':
      playAddPerson(c, t, out);
      break;
    case 'removePerson':
      playRemovePerson(c, t, out);
      break;
    case 'addExpense':
      playAddExpense(c, t, out);
      break;
    case 'splitPreview':
      playSplitPreview(c, t, out);
      break;
    case 'openUpi':
      playOpenUpi(c, t, out);
      break;
    case 'ivePaid':
      playIvePaid(c, t, out);
      break;
    case 'confirmed':
      playConfirmed(c, t, out);
      break;
    case 'rejected':
      playRejected(c, t, out);
      break;
    case 'allSettled':
      playAllSettled(c, t, out);
      break;
    case 'copy':
      playCopy(c, t, out);
      break;
  }
}

/** Play one sound. Does nothing when muted or when the browser blocks audio. */
export function playSound(name: SoundName): void {
  if (typeof window === 'undefined' || readMuted()) return;
  const c = getContext();
  if (!c || !master) return;
  if (c.state === 'running') {
    try {
      schedule(name, c, master);
    } catch {
      // Sound is a nice-to-have; never break an action.
    }
    return;
  }
  // A newly opened tab may still need a tap before the browser allows audio.
  const askedAt = performance.now();
  c.resume()
    .then(() => {
      if (c.state === 'running' && performance.now() - askedAt < 400) schedule(name, c, master as GainNode);
    })
    .catch(() => {});
}
