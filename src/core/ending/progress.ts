import { stepRowSchema, type StepRow } from '../learn/rowQuest';
import { ENDING_STEP_IDS, type EndingStepId } from './steps.ts';

/** Where a student stands in bringing tunes home (ft_1_75 rule 7), over all tunes. Pure, and apart from the rounds, so what only reads saves does not load what makes them. */
export type EndingProgress = StepRow<EndingStepId>;

export const START_ENDING: EndingProgress = { cleared: [], row: 0, rounds: 0 };
export const endingProgressSchema = stepRowSchema(ENDING_STEP_IDS);

/** `AX-3 provisional`, a tunable of the System config page: the counted rounds in a row that clear a step. */
export const ENDING_RULES = { row: 3 };
