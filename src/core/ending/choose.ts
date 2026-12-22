/** Which tune stops next (ft_1_75 rule 6): one the student knows, drawn as transposing draws its tunes. Pure. */
import type { Chart } from '../chart';
import type { BarSpan } from '../phrases/index.ts';
import { roundFromTunes, type RoundFor, type TransposeTune } from '../transpose/choose.ts';
import type { VariationOptions } from '../variation/index.ts';
import { endingBars, endingRound, type EndingRound } from './round.ts';
import type { EndingStep } from './steps.ts';

export type ChosenEnding = EndingRound & { readonly piece: string };

/** The next round of `step`; null when no tune serves it. */
export function nextEndingRound(tunes: readonly TransposeTune[], who: RoundFor, step: EndingStep, seed: string, options: VariationOptions = {}): ChosenEnding | null {
  return roundFromTunes(tunes, who, seed, spansOf, (chart, spans) => endingRound(chart, spans, step, `${seed}#${chart.id}`, options));
}

/** The bars of a chart a round can take, found once per chart: a chart never changes. */
const spans = new WeakMap<Chart, readonly BarSpan[]>();
function spansOf(chart: Chart): readonly BarSpan[] {
  const kept = spans.get(chart) ?? endingBars(chart);
  spans.set(chart, kept);
  return kept;
}
