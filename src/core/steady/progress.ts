import { stepRowSchema, type StepRow } from '../learn/rowQuest';
import { STEADY_STEP_IDS, type SteadyStepId } from './steps.ts';

/** Where a student stands in keeping a steady beat (ft_1_77 rule 6), over all tunes. Pure, and apart from the rounds, so what only reads saves does not load what makes them. */
export type SteadyProgress = StepRow<SteadyStepId>;

export const START_STEADY: SteadyProgress = { cleared: [], row: 0, rounds: 0 };
export const steadyProgressSchema = stepRowSchema(STEADY_STEP_IDS);

/** `AX-3 provisional`, a tunable of the System config page: the counted rounds in a row that clear a step. */
export const STEADY_RULES = { row: 3 };
