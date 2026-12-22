import { z } from 'zod';
import { afterMiss, afterRound, rowProgressSchema, type RowProgress } from '../learn/rowQuest';
import { SINGER_RULES } from './judge.ts';
import { SINGER_STEP_IDS, type SingerStepId } from './steps.ts';

/**
 * Where a student stands with the singer (ft_1_72 rule 6), over all tunes: the steps cleared, the row and the step it is toward
 * (any step can be opened, so it is not always the first not cleared), and what the latest round asked. Pure, and apart from the
 * rounds, so what only reads saves does not load what makes them.
 */
export interface SingerProgress extends RowProgress<SingerStepId> {
  rowOf?: SingerStepId;
}

export const START_SINGER: SingerProgress = { cleared: [], row: 0, rounds: 0 };
export const singerProgressSchema = rowProgressSchema(SINGER_STEP_IDS).extend({ rowOf: z.enum(SINGER_STEP_IDS).exactOptional() });

/** The counted rounds in a row toward `step`: none when the row was made on another one. */
export function rowToward(progress: SingerProgress, step: SingerStepId): number {
  return progress.rowOf === step ? progress.row : 0;
}

/** After a round of `step` played to its end; `SINGER_RULES.row` counted in a row clear the step. */
export function afterSingerRound(progress: SingerProgress, step: SingerStepId, counted: boolean, asked: string): SingerProgress {
  return { ...afterRound({ ...progress, row: rowToward(progress, step) }, step, counted, asked, SINGER_RULES.row), rowOf: step };
}

/** The round being played will not count: the row starts again at once, so leaving the round does not save it. */
export function afterSingerMiss(progress: SingerProgress): SingerProgress {
  return { ...progress, ...afterMiss(progress) };
}
