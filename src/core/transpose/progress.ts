import { z } from 'zod';
import { afterMiss, afterRound, rowProgressSchema, type RowProgress } from '../learn/rowQuest';
import { TRANSPOSE_RULES } from './judge.ts';
import { TRANSPOSE_STEP_IDS, type TransposeStepId } from './steps.ts';

/**
 * Where a student stands in transposing (ft_1_72 rule 6), over all tunes: the steps cleared, the row and the step it is toward
 * (any step can be opened, so it is not always the first not cleared), and what the latest round asked. Pure, and apart from the
 * rounds, so what only reads saves does not load what makes them.
 */
export interface TransposeProgress extends RowProgress<TransposeStepId> {
  rowOf?: TransposeStepId;
}

export const START_TRANSPOSE: TransposeProgress = { cleared: [], row: 0, rounds: 0 };
export const transposeProgressSchema = rowProgressSchema(TRANSPOSE_STEP_IDS).extend({ rowOf: z.enum(TRANSPOSE_STEP_IDS).exactOptional() });

/** The counted rounds in a row toward `step`: none when the row was made on another one. */
export function rowToward(progress: TransposeProgress, step: TransposeStepId): number {
  return progress.rowOf === step ? progress.row : 0;
}

/** After a round of `step` played to its end; `TRANSPOSE_RULES.row` counted in a row clear the step. */
export function afterTransposeRound(progress: TransposeProgress, step: TransposeStepId, counted: boolean, asked: string): TransposeProgress {
  return { ...afterRound({ ...progress, row: rowToward(progress, step) }, step, counted, asked, TRANSPOSE_RULES.row), rowOf: step };
}

/** The round being played will not count: the row starts again at once, so leaving the round does not save it. */
export function afterTransposeMiss(progress: TransposeProgress): TransposeProgress {
  return { ...progress, ...afterMiss(progress) };
}
