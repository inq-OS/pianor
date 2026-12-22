import { afterRound, rowProgressSchema, type RowProgress } from './rowQuest';
import { SIDE_QUEST_RULES } from './sideQuests';

/** Where a piece stands in Learn's Mend side quest, "notes fell off" (ft_1_68 rule 6). Pure (`rowQuest.ts`). */

/**
 * The steps in order, one new thing each: one note missing, with three fallen notes far apart to choose from; the same with three
 * close together; none to choose from; two missing; a whole bar.
 */
export const MEND_STEPS = ['far', 'near', 'heard', 'two', 'bar'] as const;
export type MendStep = (typeof MEND_STEPS)[number];
export type MendProgress = RowProgress<MendStep>;

export const START_MEND: MendProgress = { cleared: [], row: 0, rounds: 0 };
export const mendProgressSchema = rowProgressSchema(MEND_STEPS);

/** Whether a round counts: of its `asked` missing notes, enough were right at the first key; `missed` were not. */
export function mendCounts(asked: number, missed: number): boolean {
  return missed <= Math.floor(asked * (1 - SIDE_QUEST_RULES.mendRight) + 1e-9);
}

/** The quest after a round of `step`; `mendRow` counted in a row clear the step. */
export function afterMendRound(progress: MendProgress, step: MendStep, counted: boolean, asked: string): MendProgress {
  return afterRound(progress, step, counted, asked, SIDE_QUEST_RULES.mendRow);
}
