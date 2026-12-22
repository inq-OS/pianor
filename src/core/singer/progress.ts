import { afterRound, rowProgressSchema, type RowProgress } from '../learn/rowQuest';
import { SINGER_RULES } from './judge.ts';
import { SINGER_STEP_IDS, type SingerStepId } from './steps.ts';

/**
 * Where a student stands with the singer (ft_1_72 rule 6), over all tunes: the steps cleared, the row toward the step now, and
 * what the latest round asked. Pure, and apart from the rounds, so what only reads saves does not load what makes them.
 */
export type SingerProgress = RowProgress<SingerStepId>;

export const START_SINGER: SingerProgress = { cleared: [], row: 0, rounds: 0 };
export const singerProgressSchema = rowProgressSchema(SINGER_STEP_IDS);

/** After a round of `step` played to its end; `SINGER_RULES.row` counted in a row clear the step. */
export function afterSingerRound(progress: SingerProgress, step: SingerStepId, counted: boolean, asked: string): SingerProgress {
  return afterRound(progress, step, counted, asked, SINGER_RULES.row);
}
