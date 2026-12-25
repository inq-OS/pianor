/** Which tune is held slow next (ft_1_96 rule 4): one the student knows, drawn as transposing draws its tunes. Pure. */
import { roundBars, roundFromTunes, type RoundFor, type TransposeTune } from '../transpose/choose.ts';
import { slowRound, type SlowRound } from './round.ts';
import type { SlowStep } from './steps.ts';

export type ChosenSlow = SlowRound & { readonly piece: string };

/** The next round of `step`; null when no tune serves it. */
export function nextSlowRound(tunes: readonly TransposeTune[], who: RoundFor, step: SlowStep, seed: string): ChosenSlow | null {
  return roundFromTunes(tunes, who, seed, roundBars, (chart, spans) => slowRound(chart, spans, step, `${seed}#${chart.id}`));
}
