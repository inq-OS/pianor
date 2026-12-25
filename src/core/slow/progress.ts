import { stepRowSchema, type StepRow } from '../learn/rowQuest';
import { SLOW_STEP_IDS, type SlowStepId } from './steps.ts';

/** Where a student stands in holding a slow pace (ft_1_96 rule 6), over all tunes. Pure, and apart from the rounds, so what only reads saves does not load what makes them. */
export type SlowProgress = StepRow<SlowStepId>;

export const START_SLOW: SlowProgress = { cleared: [], row: 0, rounds: 0 };
export const slowProgressSchema = stepRowSchema(SLOW_STEP_IDS);

/** `AX-3 provisional`, a tunable of the System config page: the counted rounds in a row that clear a step. */
export const SLOW_RULES = { row: 3 };
