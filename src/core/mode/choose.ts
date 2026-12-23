/** Which tune is turned next (ft_1_76 rule 4): one the student knows, drawn as transposing draws its tunes. Pure. */
import type { Chart } from '../chart';
import type { BarSpan } from '../phrases/index.ts';
import { roundFromTunes, type RoundFor, type TransposeTune } from '../transpose/choose.ts';
import { transposeBars } from '../transpose/round.ts';
import type { VariationOptions } from '../variation/index.ts';
import { modeRound, type Colour, type ModeRound } from './round.ts';
import type { ModeStep } from './steps.ts';

export type ChosenMode = ModeRound & { readonly piece: string };

/** The next round of `step` toward the colour `to`; null when no tune serves it. */
export function nextModeRound(tunes: readonly TransposeTune[], who: RoundFor, step: ModeStep, to: Colour, seed: string, options: VariationOptions = {}): ChosenMode | null {
  return roundFromTunes(tunes, who, seed, spansOf, (chart, spans) => modeRound(chart, spans, step, to, `${seed}#${chart.id}`, options));
}

/** The bars of a chart a round can take, found once per chart: a chart never changes. */
const spans = new WeakMap<Chart, readonly BarSpan[]>();
function spansOf(chart: Chart): readonly BarSpan[] {
  const kept = spans.get(chart) ?? transposeBars(chart);
  spans.set(chart, kept);
  return kept;
}
