/**
 * The fisherman's asking (ft_1_83 rule 1): a beat to haul a net to. The rounds are those of the steady beat (ft_1_77) on the
 * bass of his own tune, two neighbour keys, first swaying as a crew pulls that has nobody to count for it; when the student has
 * kept it, the tune itself sounds over their beat. Pure.
 */
import { sliceChart, type Chart } from '../chart';
import { steadyRoundOf, type SteadyRound } from '../steady/round.ts';
import type { SteadyStep } from '../steady/steps.ts';

export interface HaulRound extends SteadyRound {
  /** The tune over the student's beat, and for each of its notes the note of the beat it sounds with. */
  readonly together: Chart;
  readonly beatOf: readonly number[];
}

/** Which bars (from 0) each haul takes, the count of those before it as `haul`: the first half, the second, then all of it. */
export function haulBars(bars: number, haul: number): { from: number; to: number } {
  const half = Math.ceil(bars / 2);
  return [{ from: 0, to: half - 1 }, { from: half, to: bars - 1 }][haul] ?? { from: 0, to: bars - 1 };
}

/** The round after `haul` counted ones; null when `step` cannot be played on this bass. */
export function haulRound({ bass, tune }: { readonly bass: Chart; readonly tune: Chart }, haul: number, step: SteadyStep, seed: string): HaulRound | null {
  const bars = haulBars(bass.bars.length, haul), round = steadyRoundOf(bass, bars, step, seed);
  if (!round) return null;
  const over = sliceChart(tune, bars.from, bars.to), beat = round.tune;
  const range = { low: Math.min(over.range.low, beat.range.low), high: Math.max(over.range.high, beat.range.high) };
  const together: Chart = { ...beat, range, tracks: [...over.tracks, ...beat.tracks], notes: [...over.notes, ...beat.notes].sort((a, b) => a.tick - b.tick || a.midi - b.midi) };
  const beatOf = together.notes.map((note) => beat.notes.reduce((last, n, i) => (n.tick <= note.tick ? i : last), 0));
  return { ...round, together, beatOf };
}
