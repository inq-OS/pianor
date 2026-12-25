/**
 * The oak spirit's asking (ft_1_83 rule 1): an old tune played from memory. The student reads a line from the staff and plays it,
 * then its notes are gone and they play it again, each found note coming back to its place. The first round takes away every
 * other bar of the first line, the second all of it, the third the first two lines. Pure.
 */
import { sliceChart, type Chart } from '../chart';
import { buildSteps } from '../judge/steps';

export interface MemoryRound {
  readonly piece: string;
  readonly bars: { readonly from: number; readonly to: number };
  /** The lines as they are read. */
  readonly written: Chart;
  /** The notes that are gone the second time, by their index in `written`, in the order they are played. */
  readonly missing: readonly number[];
}

/** The round after `round` counted ones; null for a tune not written in lines. */
export function memoryRound(tune: Chart, round: number): MemoryRound | null {
  const first = tune.phrases[0], last = tune.phrases[round < 2 ? 0 : 1];
  if (!first || !last) return null;
  const written = sliceChart(tune, first.startBar, last.endBar), [head, second] = written.bars;
  // a pick-up belongs to the bar after it
  const from = head && second && head.endTick - head.startTick < second.endTick - second.startTick ? 1 : 0;
  const gone = (bar: number) => round > 0 || Math.max(0, bar - from) % 2 === 1;
  // a note tied on from another is held, not struck
  const missing = buildSteps(written).flatMap((step) => step.noteIndices).filter((i) => gone(written.notes[i]!.bar));
  return { piece: tune.id, bars: { from: first.startBar, to: last.endBar }, written, missing };
}
