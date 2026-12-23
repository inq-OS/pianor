import { afterRound, rowProgressSchema, type RowProgress } from './rowQuest';
import { SIDE_QUEST_RULES } from './sideQuests';

/** Where a piece stands in Learn's Mend side quest, "notes fell off", "the bars mixed up" and "the wrong signature" (ft_1_68 rule 6). Pure (`rowQuest.ts`). */

/**
 * The steps in order, one new thing each, the kinds of damage by turns. Notes fell off (`mendQuest.ts`): one missing, with three
 * fallen notes far apart to choose from (`far`); the same with three close together (`near`); none to choose from (`heard`); `two`
 * missing; a whole `bar`. Mixed up (`mixQuest.ts`): four bars, lit where they lie as they sound (`follow`); the same unlit
 * (`order`); the `halves` of two bars. The wrong signature (`signQuest.ts`): a sign or two wrong, their places shown (`flagged`); the
 * signature of a far `key`, no place shown, but nearly every note is off; one `sign` or two wrong, no place shown.
 */
export const MEND_STEPS = ['far', 'near', 'follow', 'flagged', 'heard', 'order', 'key', 'two', 'halves', 'sign', 'bar'] as const;
export type MendStep = (typeof MEND_STEPS)[number];
export type MixStep = Extract<MendStep, 'follow' | 'order' | 'halves'>;
export type SignStep = Extract<MendStep, 'flagged' | 'key' | 'sign'>;
export type GapStep = Exclude<MendStep, MixStep | SignStep>;
const MIX_STEPS: readonly MendStep[] = ['follow', 'order', 'halves'] satisfies MixStep[];
const SIGN_STEPS: readonly MendStep[] = ['flagged', 'key', 'sign'] satisfies SignStep[];

/** Whether `step` is one of the mixed-up bars. */
export function isMix(step: MendStep): step is MixStep {
  return MIX_STEPS.includes(step);
}

/** Whether `step` is one of the wrong signature. */
export function isSign(step: MendStep): step is SignStep {
  return SIGN_STEPS.includes(step);
}

/** Whether `step` is one of the fallen notes. */
export function isGap(step: MendStep): step is GapStep {
  return !isMix(step) && !isSign(step);
}

export type MendProgress = RowProgress<MendStep>;

export const START_MEND: MendProgress = { cleared: [], row: 0, rounds: 0 };
export const mendProgressSchema = rowProgressSchema(MEND_STEPS);

/** Whether a round counts: of the `asked` missing notes, bars to find, or wrong letters, enough were right at the first key; `missed` were not. */
export function mendCounts(asked: number, missed: number): boolean {
  return missed <= Math.floor(asked * (1 - SIDE_QUEST_RULES.mendRight) + 1e-9);
}

/** The quest after a round of `step`; `mendRow` counted in a row clear the step. */
export function afterMendRound(progress: MendProgress, step: MendStep, counted: boolean, asked: string): MendProgress {
  return afterRound(progress, step, counted, asked, SIDE_QUEST_RULES.mendRow);
}
