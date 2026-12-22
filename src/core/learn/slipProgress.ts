import { z } from 'zod';
import { SIDE_QUEST_RULES } from './sideQuests';

/**
 * Where a piece stands in Learn's Ear side quest, "spot the slip" (ft_1_68 rule 4), and what a round does to it. Pure, and apart
 * from the rounds themselves (`slipQuest.ts`), so what only reads saves does not load the engine that makes slips.
 */

/**
 * The steps in order, one new thing each: a key outside the key signature with one hand sounding, the same with no notes lit,
 * the same with both hands, a key of the scale that misses the harmony, and a leap swapped for another that fits it, so only
 * the page tells.
 */
export const SLIP_STEPS = ['outside', 'unlit', 'together', 'inside', 'swapped'] as const;
export type SlipStep = (typeof SLIP_STEPS)[number];

export interface SlipProgress {
  /** The steps cleared, in the order they were. */
  cleared: SlipStep[];
  /** Counted rounds in a row toward the step now. */
  row: number;
  /** Rounds played to their end; at least one, or the quest is not begun. */
  rounds: number;
  /** The note that was wrong in the latest round, so the next one takes another. */
  last?: string;
}

export const START_SLIP: SlipProgress = { cleared: [], row: 0, rounds: 0 };

export const slipProgressSchema = z.object({
  cleared: z.array(z.enum(SLIP_STEPS)),
  row: z.int().nonnegative(),
  rounds: z.int().nonnegative(),
  last: z.string().min(1).exactOptional(),
});

/** The first bar pressed was not the slip's: the row starts again at once, so leaving the round does not save it. */
export function afterMissedPress(progress: SlipProgress): SlipProgress {
  return { ...progress, row: 0 };
}

/** The step to play now of the piece's `steps`: the first not cleared, or the last again once all are. */
export function slipStepNow(steps: readonly SlipStep[], progress: SlipProgress): SlipStep {
  return steps.find((s) => !progress.cleared.includes(s)) ?? steps.at(-1)!;
}

/** Whether the quest is won: every one of the piece's `steps` cleared. */
export function slipWon(steps: readonly SlipStep[], progress: SlipProgress): boolean {
  return steps.length > 0 && steps.every((s) => progress.cleared.includes(s));
}

/** Whether the found bar, played to its end with `wrongKeys` wrong keys this time through, ends the round; else it is played again. */
export function slipBarEnds(wrongKeys: number): boolean {
  return wrongKeys === 0;
}

/** The row a finished round shows: the row it made, whole when it cleared the step (the kept row has then started again). */
export function slipRowShown(before: SlipProgress, found: boolean): number {
  return found ? before.row + 1 : 0;
}

/**
 * The quest after a round of `step` played to its end: `found`, the first bar pressed was the slip's. `slipRow` found in a row
 * clear the step; one not found starts the row again and takes no step away.
 */
export function afterSlipRound(progress: SlipProgress, step: SlipStep, found: boolean, slip: string): SlipProgress {
  const row = slipRowShown(progress, found);
  const clears = row >= SIDE_QUEST_RULES.slipRow;
  const cleared = clears && !progress.cleared.includes(step) ? [...progress.cleared, step] : progress.cleared;
  return { cleared, row: clears ? 0 : row, rounds: progress.rounds + 1, last: slip };
}
