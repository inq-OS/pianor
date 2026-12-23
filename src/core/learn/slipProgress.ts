import { afterRound, rowProgressSchema, type RowProgress } from './rowQuest';
import { SIDE_QUEST_RULES } from './sideQuests';

/** Where a piece stands in Learn's Ear side quest, "spot the slip" (ft_1_68 rule 4). Pure (`rowQuest.ts`). */

/** The steps with a slip in time, every key right (core_19 `TimeSlipBy`). */
const TIME_STEPS = ['held', 'traded', 'dotted'] as const;
export type TimeStep = (typeof TIME_STEPS)[number];
/**
 * The steps in order, one new thing each, a wrong key and a wrong length by turns: a key outside the key signature with one hand
 * sounding, a note that stands far too long, the key again with no notes lit, a long and a short note that change places, the key
 * with both hands, a key of the scale that misses the harmony, an even pair heard dotted, and a leap swapped for another that fits
 * the harmony, so only the page tells.
 */
export const SLIP_STEPS = ['outside', 'held', 'unlit', 'traded', 'together', 'inside', 'dotted', 'swapped'] as const;
export type SlipStep = (typeof SLIP_STEPS)[number];
export const isTimeStep = (step: SlipStep): step is TimeStep => (TIME_STEPS as readonly string[]).includes(step);
export type SlipProgress = RowProgress<SlipStep>;

export const START_SLIP: SlipProgress = { cleared: [], row: 0, rounds: 0 };
export const slipProgressSchema = rowProgressSchema(SLIP_STEPS);

/** The quest after a round of `step`: `found`, the first bar pressed was the slip's; `slipRow` found in a row clear the step. */
export function afterSlipRound(progress: SlipProgress, step: SlipStep, found: boolean, slip: string): SlipProgress {
  return afterRound(progress, step, found, slip, SIDE_QUEST_RULES.slipRow);
}
