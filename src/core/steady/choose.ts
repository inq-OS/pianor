/** Which tune is kept steady next (ft_1_77 rule 4): one the student knows, drawn as transposing draws its tunes. Pure. */
import { roundBars, roundFromTunes, type RoundFor, type TransposeTune } from '../transpose/choose.ts';
import { steadyRound, type SteadyRound } from './round.ts';
import type { SteadyStep } from './steps.ts';

export type ChosenSteady = SteadyRound & { readonly piece: string };

/** The next round of `step`; null when no tune serves it. */
export function nextSteadyRound(tunes: readonly TransposeTune[], who: RoundFor, step: SteadyStep, seed: string): ChosenSteady | null {
  return roundFromTunes(tunes, who, seed, roundBars, (chart, spans) => steadyRound(chart, spans, step, `${seed}#${chart.id}`));
}
