import { stepRowSchema, type StepRow } from '../learn/rowQuest';
import { BY_EAR_STEP_IDS, type ByEarStepId } from './steps.ts';

/** Where a student stands in notes by ear (ft_1_92 rule 6), over all tunes. Pure, and apart from the rounds, so what only reads saves does not load what makes them. */
export type ByEarProgress = StepRow<ByEarStepId>;

export const START_BY_EAR: ByEarProgress = { cleared: [], row: 0, rounds: 0 };
export const byEarProgressSchema = stepRowSchema(BY_EAR_STEP_IDS);

/**
 * `AX-3 provisional`, tunables of the System config page: the counted rounds in a row that clear a step, the share of the missing
 * notes that must be right at the first key, and the wrong keys for one note after which an arrow shows the way to it.
 */
export const BY_EAR_RULES = { row: 3, firstTry: 0.75, help: 3 };
