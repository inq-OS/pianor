import { stepRowSchema, type StepRow } from '../learn/rowQuest';
import { JOINED_STEP_IDS, type JoinedStepId } from './steps.ts';

/** Where a student stands in joining notes (ft_1_91 rule 6), over all tunes. Pure, and apart from the rounds, so what only reads saves does not load what makes them. */
export type JoinedProgress = StepRow<JoinedStepId>;

export const START_JOINED: JoinedProgress = { cleared: [], row: 0, rounds: 0 };
export const joinedProgressSchema = stepRowSchema(JOINED_STEP_IDS);

/** `AX-3 provisional`, a tunable of the System config page: the counted rounds in a row that clear a step. */
export const JOINED_RULES = { row: 3 };
