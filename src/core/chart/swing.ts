import type { Chart } from './schema.ts';
import { PPQ, pickupTicks, tickToMs } from './time.ts';

/**
 * Swing feel (ft_1_58 rule 5, core_09.AC80): a piece marked swing (`R:swing`, `chart.swing`) is written in even eighths and
 * played long-short. Each beat's second eighth sounds at `SWING_RATIO` to 1 of the beat instead of its half (a triplet
 * quarter and eighth at 2 to 1). The core keeps written ticks everywhere; only the clock (`Transport`) and playback move a
 * tick to where it is heard. AX-3 provisional: TODO(R2) in ft_1_58: a lighter swing at fast tempos, a ratio per piece.
 */
export const SWING_RATIO = 2;

/** The meters swing is read in: the quarter is the beat (x/4) or the half is (2/2); compound meters already swing by their beat. */
export const SWING_METERS: readonly number[] = [2, 4];

/** Where a beat's second eighth is heard, in ticks of a quarter of `ppq`: 320 of 480 at 2 to 1. */
const longOf = (ppq: number) => (ppq * SWING_RATIO) / (SWING_RATIO + 1);

/**
 * The heard tick of a written one in a beat grid of quarters starting at `phase`: the first half of each beat stretched to
 * the long eighth, the second half squeezed into the short one. A beat stays where it is.
 */
export function swungTick(tick: number, phase = 0, ppq = PPQ): number {
  const rel = tick - phase;
  const beat = Math.floor(rel / ppq);
  const at = rel - beat * ppq;
  const half = ppq / 2;
  const long = longOf(ppq);
  const heard = at <= half ? (at * long) / half : long + ((at - half) * (ppq - long)) / half;
  return phase + beat * ppq + heard;
}

/** The written tick of a heard one: the inverse of `swungTick`. */
export function unswungTick(heard: number, phase = 0, ppq = PPQ): number {
  const rel = heard - phase;
  const beat = Math.floor(rel / ppq);
  const at = rel - beat * ppq;
  const half = ppq / 2;
  const long = longOf(ppq);
  const written = at <= long ? (at * half) / long : half + ((at - long) * half) / (ppq - long);
  return phase + beat * ppq + written;
}

/** The beat grid of a chart: its beats start where its first full bar starts, so a pick-up of an eighth swings too. */
export function swingPhase(chart: Pick<Chart, 'bars' | 'meterMap' | 'ppq'>): number {
  return pickupTicks(chart.bars, chart.meterMap, chart.ppq) % chart.ppq;
}

/** The written-to-heard map of a swing chart, or null when the chart is played even. */
export function swingOf(chart: Pick<Chart, 'swing' | 'bars' | 'meterMap' | 'ppq'>): ((tick: number) => number) | null {
  if (!chart.swing) return null;
  const phase = swingPhase(chart);
  return (tick) => swungTick(tick, phase, chart.ppq);
}

/** Song time (ms, at the chart's tempo) of a written tick where it is heard: its swung place in a swing piece (core_09.AC80). */
export function heardMs(chart: Pick<Chart, 'swing' | 'bars' | 'meterMap' | 'ppq' | 'tempoMap'>, tick: number): number {
  const swung = swingOf(chart);
  return tickToMs(chart.tempoMap, swung ? swung(tick) : tick, chart.ppq);
}

/**
 * The written gap (ms) a played gap is measured against in a swing piece (core_09.AC80): the swung or the even one, whichever
 * is nearer to what was played, so a student who plays the eighths even is not counted off the pace. Even pieces: `swung`.
 */
export function nearerGapMs(swung: number, even: number, playedMs: number): number {
  return Math.abs(playedMs - even) < Math.abs(playedMs - swung) ? even : swung;
}
