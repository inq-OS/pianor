import { afterRound, rowProgressSchema, type RowProgress } from './rowQuest';
import { SIDE_QUEST_RULES } from './sideQuests';

/** Where a piece stands in Learn's Ear side quest, "spot the slip" (ft_1_68 rule 4). Pure (`rowQuest.ts`). */

/**
 * The steps in order, one new thing each: a key outside the key signature with one hand sounding, the same with no notes lit,
 * the same with both hands, a key of the scale that misses the harmony, and a leap swapped for another that fits it, so only
 * the page tells.
 */
export const SLIP_STEPS = ['outside', 'unlit', 'together', 'inside', 'swapped'] as const;
export type SlipStep = (typeof SLIP_STEPS)[number];
export type SlipProgress = RowProgress<SlipStep>;

export const START_SLIP: SlipProgress = { cleared: [], row: 0, rounds: 0 };
export const slipProgressSchema = rowProgressSchema(SLIP_STEPS);

/** The quest after a round of `step`: `found`, the first bar pressed was the slip's; `slipRow` found in a row clear the step. */
export function afterSlipRound(progress: SlipProgress, step: SlipStep, found: boolean, slip: string): SlipProgress {
  return afterRound(progress, step, found, slip, SIDE_QUEST_RULES.slipRow);
}
