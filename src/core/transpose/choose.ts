/**
 * Which tune comes next (ft_1_72 rule 4): one the student has learned, never the piece in hand; with too few of
 * those for the step, the tunes at or below their level too, and at last any. Pure; the same tunes, step and seed give the same.
 */
import type { Chart } from '../chart';
import type { LearnProgress, LearnSettings } from '../learn/progress';
import { pieceLearned } from '../learn/route';
import type { BarSpan } from '../phrases/index.ts';
import { Random } from '../random';
import type { VariationOptions } from '../variation/index.ts';
import { TRANSPOSE_RULES } from './judge.ts';
import { transposeBars, transposeRound, type TransposeRound } from './round.ts';
import type { TransposeStep } from './steps.ts';

export interface TransposeTune {
  readonly chart: Chart;
  readonly learned: boolean;
  readonly level: number;
}

/** The student's tunes: each piece, learned or not by its learning record (a piece finished before `learnedAt` was kept is learned too). */
export function transposeTunes(pieces: readonly { readonly chart: Chart; readonly level: number }[], records: Readonly<Record<string, LearnProgress>>, settings: LearnSettings): TransposeTune[] {
  return pieces.map(({ chart, level }) => {
    const kept = records[chart.id];
    return { chart, level, learned: kept !== undefined && pieceLearned(chart, kept, settings) };
  });
}

export type ChosenRound = TransposeRound & { readonly piece: string };

/** What a round asked, so the next one asks something else: the tune and its bars. */
export const roundKey = (round: Pick<ChosenRound, 'piece' | 'bars'>): string => `${round.piece}:${round.bars.from}`;

/** The next round of `step` for a student at `level`, on another tune or other bars than `last` where there is one; null when no tune serves the step. */
export function nextTransposeRound(tunes: readonly TransposeTune[], who: { readonly level: number; readonly inHand: string | null; readonly last?: string | undefined }, step: TransposeStep, seed: string, options: VariationOptions = {}): ChosenRound | null {
  const random = new Random(`transpose-tune#${seed}`);
  const open = tunes.filter((t) => t.chart.id !== who.inHand);
  const circles = [open.filter((t) => t.learned), open.filter((t) => !t.learned && t.level <= who.level), open.filter((t) => !t.learned && t.level > who.level)];
  const found: ChosenRound[] = [];
  for (const circle of circles) {
    for (const { chart } of random.shuffle(circle)) {
      const round = transposeRound(spansOf(chart).filter((bars) => roundKey({ piece: chart.id, bars }) !== who.last).map((bars) => ({ chart, bars })), step, `${seed}#${chart.id}`, options);
      if (round) found.push(round);
      if (found.length >= TRANSPOSE_RULES.tunes) return random.pick(found);
    }
  }
  if (found.length > 0) return random.pick(found);
  // the only bars that serve the step were the last ones: the same again
  return who.last === undefined ? null : nextTransposeRound(tunes, { level: who.level, inHand: who.inHand }, step, seed, options);
}

/** The bars of a chart a round can take, found once per chart: a chart never changes. */
const spans = new WeakMap<Chart, readonly BarSpan[]>();
function spansOf(chart: Chart): readonly BarSpan[] {
  const kept = spans.get(chart) ?? transposeBars(chart);
  spans.set(chart, kept);
  return kept;
}
