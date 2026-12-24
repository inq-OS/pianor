/**
 * The microphone's delay, read from the metronome's own click (ft_Y_25 rules 4 and 5): the game knows when each click was
 * handed to the speakers, and the microphone hears it later by the way out through the speakers, the room and the way in.
 * A student who plays exactly on the click they hear is heard just as late, so this one number, taken off every key heard,
 * puts the keys on the song's time. Nothing to press: it settles during a count-in. Pure.
 */
import { median } from '../median';

export const CLICK_DELAY_RULES = {
  /** A click is looked for this long after it was handed over (ms); Bluetooth speakers come near the end of it. */
  mostMs: 400,
  /** The click must stand out this many times over the sound just before it. */
  rise: 4,
  /** Clicks that must agree, of the latest `kept`, within `agreeMs` of their middle. */
  agree: 3,
  kept: 8,
  agreeMs: 8,
} as const;

/** Samples per step: under 2 ms at 48 kHz. */
const STEP = 64;
/** Steps in the measuring window: about 5 ms, five waves of the lower click. */
const WINDOW = 4;

/** The strength of one frequency over a stretch of sound (the Goertzel sum), full scale 1. */
function strengthAt(samples: ArrayLike<number>, from: number, length: number, hz: number, sampleRate: number): number {
  const turn = (2 * Math.PI * hz) / sampleRate;
  let [re, im] = [0, 0];
  for (let i = 0; i < length; i++) {
    const v = samples[from + i]!;
    re += v * Math.cos(turn * i);
    im += v * Math.sin(turn * i);
  }
  return (2 * Math.hypot(re, im)) / length;
}

/** How long after its start a click of `hz` is heard in `samples` (which begin at the click's start), or null when it is not. */
export function clickHeardAfterMs(samples: Float32Array, hz: number, sampleRate: number): number | null {
  const length = WINDOW * STEP;
  const levels: number[] = [];
  for (let at = 0; at + length <= samples.length; at += STEP) levels.push(strengthAt(samples, at, length, hz, sampleRate));
  let best = -1;
  let most = 0;
  for (let i = WINDOW; i < levels.length; i++) {
    const before = Math.max(...levels.slice(Math.max(0, i - 3 * WINDOW), i - WINDOW + 1), 1e-5);
    const rise = levels[i]! / before;
    if (rise >= CLICK_DELAY_RULES.rise && levels[i]! - before > most) [best, most] = [i, levels[i]! - before];
  }
  if (best < 0) return null;
  // the window is full of the click at its peak: the click began where the level first stood at half of it
  let first = best;
  while (first > 0 && levels[first - 1]! >= levels[best]! / 2) first--;
  return ((first * STEP + length / 2) * 1000) / sampleRate;
}

/**
 * Listens for the clicks the game plays in the microphone's own sound and tells the delay the latest of them agree on.
 * Told of a click when it is handed to the speakers, often before its sound comes; fed every chunk of the microphone.
 */
export class ClickDelay {
  private readonly heard: number[] = [];
  private readonly awaited: { atMs: number; hz: number }[] = [];
  private readonly chunks: { samples: Float32Array; startMs: number }[] = [];

  constructor(private readonly sampleRate: number) {}

  /** The game plays a click of `hz` at `atMs`. */
  click(atMs: number, hz: number): void {
    this.awaited.push({ atMs, hz });
    if (this.awaited.length > CLICK_DELAY_RULES.kept) this.awaited.shift();
  }

  /** The next sound of the microphone, its first sample stamped `startMs`. */
  push(samples: Float32Array, startMs: number): void {
    this.chunks.push({ samples: samples.slice(), startMs });
    const nowMs = startMs + (samples.length * 1000) / this.sampleRate;
    while (this.awaited[0] && this.awaited[0].atMs + CLICK_DELAY_RULES.mostMs <= nowMs) {
      const { atMs, hz } = this.awaited.shift()!;
      this.add(clickHeardAfterMs(this.between(atMs, atMs + CLICK_DELAY_RULES.mostMs), hz, this.sampleRate));
    }
    // kept as long as a click is looked for, and a little: a click is told of before its time
    while (this.chunks[0] && this.chunks[0].startMs < nowMs - 2 * CLICK_DELAY_RULES.mostMs) this.chunks.shift();
  }

  /** The delay (ms) most of the latest clicks agree on, or null while too few do. */
  delayMs(): number | null {
    const middle = median(this.heard);
    if (middle === null) return null;
    const near = this.heard.filter((d) => Math.abs(d - middle) <= CLICK_DELAY_RULES.agreeMs);
    return near.length >= CLICK_DELAY_RULES.agree && near.length * 2 > this.heard.length ? median(near) : null;
  }

  private add(delayMs: number | null): void {
    if (delayMs === null) return;
    this.heard.push(delayMs);
    if (this.heard.length > CLICK_DELAY_RULES.kept) this.heard.shift();
  }

  /** The sound from one moment to another; what never came is silence. */
  private between(fromMs: number, toMs: number): Float32Array {
    const out = new Float32Array(Math.round(((toMs - fromMs) * this.sampleRate) / 1000));
    for (const { samples, startMs } of this.chunks) {
      const at = Math.round(((startMs - fromMs) * this.sampleRate) / 1000);
      for (let i = Math.max(0, -at); i < samples.length && at + i < out.length; i++) out[at + i] = samples[i]!;
    }
    return out;
  }
}
