import { stepRowSchema, type StepRow } from '../learn/rowQuest';
import { TRANSPOSE_STEP_IDS, type TransposeStepId } from './steps.ts';

/**
 * Where a student stands in transposing (ft_1_72 rule 6), over all tunes. Pure, and apart from the rounds, so what only reads
 * saves does not load what makes them.
 */
export type TransposeProgress = StepRow<TransposeStepId>;

export const START_TRANSPOSE: TransposeProgress = { cleared: [], row: 0, rounds: 0 };
export const transposeProgressSchema = stepRowSchema(TRANSPOSE_STEP_IDS);
