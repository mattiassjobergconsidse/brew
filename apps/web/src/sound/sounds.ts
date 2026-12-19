/**
 * The sound set (STYLE_GUIDE §7), generated in code with the Web Audio API:
 * no recorded files, so nothing to license (docs/design/CREDITS.md). Each
 * sound is a short recipe of oscillators and filtered noise.
 *
 * Sounds start only after a user gesture (browsers require it) and are kept
 * quiet; Phase 12 adds the volume setting and hooks them to game events.
 */

export const SOUND_NAMES = ["plop", "cork", "explode", "coin", "gem", "die", "fanfare"] as const;
export type SoundName = (typeof SOUND_NAMES)[number];

/** The part of the Web Audio API the recipes use (so tests can pass a fake). */
export interface AudioLike {
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: AudioNode;
  createOscillator(): OscillatorNode;
  createGain(): GainNode;
  createBiquadFilter(): BiquadFilterNode;
  createBuffer(channels: number, length: number, rate: number): AudioBuffer;
  createBufferSource(): AudioBufferSourceNode;
}

/** A gain envelope: quick attack, exponential decay to silence. */
function envelope(
  ctx: AudioLike,
  at: number,
  peak: number,
  decay: number,
  attack = 0.005,
): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  g.connect(ctx.destination);
  return g;
}

function tone(
  ctx: AudioLike,
  opts: {
    at: number;
    type: OscillatorType;
    from: number;
    to?: number;
    peak: number;
    decay: number;
  },
) {
  const o = ctx.createOscillator();
  o.type = opts.type;
  o.frequency.setValueAtTime(opts.from, opts.at);
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, opts.at + opts.decay);
  o.connect(envelope(ctx, opts.at, opts.peak, opts.decay));
  o.start(opts.at);
  o.stop(opts.at + opts.decay + 0.05);
}

function noise(
  ctx: AudioLike,
  opts: {
    at: number;
    seconds: number;
    peak: number;
    filter: BiquadFilterType;
    freq: number;
    q?: number;
  },
) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * opts.seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // A fixed pseudo-random sequence: every play sounds the same.
  let seed = 7;
  for (let i = 0; i < length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const f = ctx.createBiquadFilter();
  f.type = opts.filter;
  f.frequency.setValueAtTime(opts.freq, opts.at);
  f.Q.setValueAtTime(opts.q ?? 1, opts.at);
  src.connect(f);
  f.connect(envelope(ctx, opts.at, opts.peak, opts.seconds));
  src.start(opts.at);
  src.stop(opts.at + opts.seconds + 0.05);
}

export const RECIPES: Readonly<Record<SoundName, (ctx: AudioLike, at: number) => void>> = {
  /** A chip lands in the broth: a falling sine blip. */
  plop: (ctx, at) => tone(ctx, { at, type: "sine", from: 520, to: 140, peak: 0.35, decay: 0.14 }),
  /** The flask's cork: a bright click and a short hollow pop. */
  cork: (ctx, at) => {
    noise(ctx, { at, seconds: 0.03, peak: 0.3, filter: "highpass", freq: 3000 });
    tone(ctx, { at: at + 0.01, type: "triangle", from: 900, to: 300, peak: 0.25, decay: 0.09 });
  },
  /** The pot explodes: a comic low "fwump" with a rumble. */
  explode: (ctx, at) => {
    noise(ctx, { at, seconds: 0.5, peak: 0.45, filter: "lowpass", freq: 600 });
    tone(ctx, { at, type: "sawtooth", from: 160, to: 40, peak: 0.25, decay: 0.45 });
  },
  /** A coin: two quick metallic pings. */
  coin: (ctx, at) => {
    tone(ctx, { at, type: "square", from: 1975, peak: 0.08, decay: 0.08 });
    tone(ctx, { at: at + 0.07, type: "square", from: 2637, peak: 0.08, decay: 0.2 });
  },
  /** A ruby: a soft bell chord. */
  gem: (ctx, at) => {
    for (const [i, f] of [1568, 2093, 2637].entries())
      tone(ctx, { at: at + i * 0.04, type: "sine", from: f, peak: 0.12, decay: 0.6 });
  },
  /** The bonus die: a few wooden clicks. */
  die: (ctx, at) => {
    for (const [i, gap] of [0, 0.07, 0.15, 0.22, 0.32].entries())
      noise(ctx, {
        at: at + gap,
        seconds: 0.025,
        peak: 0.25 - i * 0.03,
        filter: "bandpass",
        freq: 1800 + i * 150,
        q: 4,
      });
  },
  /** The winner: a rising four-note fanfare. */
  fanfare: (ctx, at) => {
    for (const [i, f] of [523, 659, 784, 1047].entries())
      tone(ctx, {
        at: at + i * 0.13,
        type: "triangle",
        from: f,
        peak: 0.18,
        decay: i === 3 ? 0.7 : 0.18,
      });
  },
};

/** A low bubbling loop for the cauldron: random soft blips until stopped. */
export function startBubbling(
  ctx: AudioLike,
  schedule: (fn: () => void, ms: number) => unknown,
  cancel: (h: unknown) => void,
): () => void {
  let handle: unknown = null;
  let n = 0;
  const next = () => {
    n += 1;
    const pitch = 180 + ((n * 97) % 160);
    tone(ctx, {
      at: ctx.currentTime,
      type: "sine",
      from: pitch,
      to: pitch * 1.6,
      peak: 0.04,
      decay: 0.08,
    });
    handle = schedule(next, 180 + ((n * 53) % 420));
  };
  next();
  return () => cancel(handle);
}

let shared: AudioLike | null = null;

/** Play a sound now (creates the audio context on first use, after a user gesture). */
export function playSound(name: SoundName): void {
  const Ctor = (globalThis as { AudioContext?: new () => AudioLike }).AudioContext;
  if (!Ctor) return;
  shared ??= new Ctor();
  RECIPES[name](shared, shared.currentTime + 0.01);
}

/** Start the bubbling loop; returns a stop function. */
export function playBubbling(): () => void {
  const Ctor = (globalThis as { AudioContext?: new () => AudioLike }).AudioContext;
  if (!Ctor) return () => {};
  shared ??= new Ctor();
  return startBubbling(
    shared,
    (fn, ms) => setTimeout(fn, ms),
    (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  );
}
