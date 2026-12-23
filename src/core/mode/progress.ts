import { stepRowSchema, type StepRow } from '../learn/rowQuest';
import { MODE_STEP_IDS, type ModeStepId } from './steps.ts';

/** Where a student stands in turning tunes minor and major (ft_1_76 rule 6), over all tunes. Pure, and apart from the rounds, so what only reads saves does not load what makes them. */
export type ModeProgress = StepRow<ModeStepId>;

export const START_MODE: ModeProgress = { cleared: [], row: 0, rounds: 0 };
export const modeProgressSchema = stepRowSchema(MODE_STEP_IDS);

/** `AX-3 provisional`, tunables of the System config page: the share of the unchanged notes that must be right at the first key for a round to count, and the counted rounds in a row that clear a step. */
export const MODE_RULES = { firstTry: 0.9, row: 3 };
