/** Which tune is kept steady next (ft_1_77 rule 4): one the student knows, drawn as transposing draws its tunes. Pure. */
import type { Chart } from '../chart';
import type { BarSpan } from '../phrases/index.ts';
import { roundFromTunes, type RoundFor, type TransposeTune } from '../transpose/choose.ts';
import { transposeBars } from '../transpose/round.ts';
import { steadyRound, type SteadyRound } from './round.ts';
import type { SteadyStep } from './steps.ts';

export type ChosenSteady = SteadyRound & { readonly piece: string };

/** The next round of `step`; null when no tune serves it. */
export function nextSteadyRound(tunes: readonly TransposeTune[], who: RoundFor, step: SteadyStep, seed: string): ChosenSteady | null {
  return roundFromTunes(tunes, who, seed, spansOf, (chart, spans) => steadyRound(chart, spans, step, `${seed}#${chart.id}`));
}

/** The bars of a chart a round can take, found once per chart: a chart never changes. */
const spans = new WeakMap<Chart, readonly BarSpan[]>();
function spansOf(chart: Chart): readonly BarSpan[] {
  const kept = spans.get(chart) ?? transposeBars(chart);
  spans.set(chart, kept);
  return kept;
}
