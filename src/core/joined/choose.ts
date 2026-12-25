/** Which tune is joined next (ft_1_91 rule 4): one the student knows, drawn as transposing draws its tunes. Pure. */
import { roundBars, roundFromTunes, type RoundFor, type TransposeTune } from '../transpose/choose.ts';
import { joinedRound, type JoinedRound } from './round.ts';
import type { JoinedStep } from './steps.ts';

export type ChosenJoined = JoinedRound & { readonly piece: string };

/** The next round of `step`; null when no tune serves it. */
export function nextJoinedRound(tunes: readonly TransposeTune[], who: RoundFor, step: JoinedStep, seed: string): ChosenJoined | null {
  return roundFromTunes(tunes, who, seed, roundBars, (chart, spans) => joinedRound(chart, spans, step, `${seed}#${chart.id}`));
}
