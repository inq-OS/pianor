import type { Chart } from './schema.ts';
import { barLeads } from './shortBars.ts';
import { PPQ, tickToMs } from './time.ts';

/** What tells a chart's bars and where each starts in its meter. */
type BarChart = Pick<Chart, 'bars' | 'meterMap' | 'ppq' | 'repeats' | 'roadMap' | 'leadBefore'>;

/**
 * Swing feel (ft_1_58 rule 5, core_09.AC80): a piece marked swing (`R:swing`, `chart.swing`) is written in even eighths and
 * played long-short. Each beat's second eighth sounds at `SWING_RATIO` to 1 of the beat instead of its half (a triplet
 * quarter and eighth at 2 to 1). The core keeps written ticks everywhere; only the clock (`Transport`) and playback move a
 * tick to where it is heard. AX-3 provisional: TODO(R2) in core_09: a lighter swing at fast tempos, a ratio per piece.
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

/**
 * The beat grid of a chart: where its first beat starts, by what its first bar lacks before it (`barLeads`), so a pick-up of an
 * eighth swings too, and a section that starts with the first half of a cut bar, which is as short, swings from its first note.
 */
export function swingPhase(chart: BarChart): number {
  return (chart.ppq - (barLeads(chart)[0]! % chart.ppq)) % chart.ppq;
}

/**
 * The beats of a swing chart that are played straight (core_09.AC80): a beat that holds a tuplet (`chart.tuplets`) or an
 * onset off the sixteenth grid (a triplet, a run) keeps its notes where they are written, as a swing player plays a
 * triplet as a triplet. Each is the beat's index counted from `phase`.
 */
export function straightBeats(chart: Pick<Chart, 'notes' | 'rests' | 'tuplets' | 'ppq'>, phase: number): Set<number> {
  const beatOf = (tick: number) => Math.floor((tick - phase) / chart.ppq);
  const out = new Set<number>();
  const sixteenth = chart.ppq / 4;
  for (const { tick } of [...chart.notes, ...chart.rests]) if ((tick - phase) % sixteenth !== 0) out.add(beatOf(tick));
  for (const t of chart.tuplets ?? []) for (let beat = beatOf(t.startTick); beat <= beatOf(t.endTick); beat++) out.add(beat);
  return out;
}

type SwingChart = BarChart & Pick<Chart, 'swing' | 'notes' | 'rests' | 'tuplets'>;

/** The written-to-heard and heard-to-written tick maps of a swing chart, or null when the chart is played even. */
export function swingMaps(chart: SwingChart): { heard: (tick: number) => number; written: (heard: number) => number } | null {
  if (!chart.swing) return null;
  const phase = swingPhase(chart);
  const straight = straightBeats(chart, phase);
  // beats stay in place, so the beat of a heard tick is the beat of its written one
  const isStraight = (tick: number) => straight.has(Math.floor((tick - phase) / chart.ppq));
  return {
    heard: (tick) => (isStraight(tick) ? tick : swungTick(tick, phase, chart.ppq)),
    written: (heard) => (isStraight(heard) ? heard : unswungTick(heard, phase, chart.ppq)),
  };
}

/** The written-to-heard map of a swing chart, or null when the chart is played even. */
export function swingOf(chart: SwingChart): ((tick: number) => number) | null {
  return swingMaps(chart)?.heard ?? null;
}

/** Song time (ms, at the chart's tempo) of a written tick where it is heard: its swung place in a swing piece (core_09.AC80). */
export function heardMs(chart: SwingChart & Pick<Chart, 'tempoMap'>, tick: number): number {
  const swung = swingOf(chart);
  return tickToMs(chart.tempoMap, swung ? swung(tick) : tick, chart.ppq);
}

/** A gap between two notes of a run (ms): as played, and as written at the chart's tempo, `heard` swung and `even` straight. */
export interface PlayedGap {
  played: number;
  heard: number;
  even: number;
}

/**
 * The pace of `gaps` in played ms per written ms, for `nearerGapMs`: which place a note was played at shows only at the
 * student's own pace. It is the middle of the gaps read all swung or all even, whichever reading they fit better. 1 with none.
 */
export function gapsPace(gaps: readonly PlayedGap[]): number {
  const usable = gaps.filter((g) => g.played > 0 && g.heard > 0 && g.even > 0);
  if (usable.length === 0) return 1;
  const read = (written: (g: PlayedGap) => number): { pace: number; off: number } => {
    const paces = usable.map((g) => g.played / written(g)).sort((a, b) => a - b);
    const pace = paces[paces.length >> 1]!;
    return { pace, off: usable.reduce((sum, g) => sum + Math.abs(g.played / pace - written(g)), 0) };
  };
  const [swung, even] = [read((g) => g.heard), read((g) => g.even)];
  return even.off < swung.off ? even.pace : swung.pace;
}

/**
 * The written gap (ms) a played gap is measured against in a swing piece (core_09.AC80): the swung or the even one, whichever
 * is nearer to what was played, so a student who plays the eighths even is not counted off the pace. Even pieces: `swung`.
 * `playedMs` is at the chart's tempo: a gap played at another pace is divided by it first (`gapsPace`).
 */
export function nearerGapMs(swung: number, even: number, playedMs: number): number {
  return Math.abs(playedMs - even) < Math.abs(playedMs - swung) ? even : swung;
}
