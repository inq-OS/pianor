import type { GapStep } from '../learn/mendProgress';

/**
 * The steps of notes by ear (ft_1_92 rule 3): the tune sounds whole while notes are missing on the staff, and the student finds
 * them. Each step leaves one thing more to the ear. Pure data.
 */

/** The steps' names as they are saved, in their order. */
export const BY_EAR_STEP_IDS = ['way', 'one', 'two', 'bar'] as const;
export type ByEarStepId = (typeof BY_EAR_STEP_IDS)[number];

export interface ByEarStep {
  readonly id: ByEarStepId;
  /** What is missing, as Mend draws it. */
  readonly gap: GapStep;
  /** An arrow over the empty place says which way it lies from the note before, and if it is more than a step. */
  readonly told: boolean;
}

/** AX-3 provisional: the order; step 1 is the first entry. */
export const BY_EAR_STEPS: readonly ByEarStep[] = [
  { id: 'way', gap: 'heard', told: true },
  { id: 'one', gap: 'heard', told: false },
  { id: 'two', gap: 'two', told: false },
  { id: 'bar', gap: 'bar', told: false },
];
