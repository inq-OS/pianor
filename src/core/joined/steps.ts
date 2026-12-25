/**
 * The steps of joining notes (ft_1_91 rule 3): a tune the student knows, all of it on the staff, each key held until the next
 * one goes down, and later short ones beside the joined. Each step adds one thing for the fingers to do. Pure data.
 */

/** The steps' names as they are saved, in their order. */
export const JOINED_STEP_IDS = ['neighbours', 'leaps', 'halves', 'pairs', 'hands', 'apart'] as const;
export type JoinedStepId = (typeof JOINED_STEP_IDS)[number];

/**
 * What stands written over the notes: `slurs`, a slur over every two bars; `halves`, two bars under a slur and two of short notes;
 * `pairs`, four notes at a time, two joined and two short; `apart`, slurs over the tune and dots over the left hand.
 */
export type JoinedMarks = 'slurs' | 'halves' | 'pairs' | 'apart';

export interface JoinedStep {
  readonly id: JoinedStepId;
  readonly hands: 'melody' | 'both';
  readonly marks: JoinedMarks;
  /** The widest way between two notes that are joined, in staff steps; absent: any. */
  readonly widest?: number;
  /** The share of the notes asked that may be held otherwise, or found only after a wrong key. */
  readonly off: number;
}

/** AX-3 provisional: the notes let off, guesses until real playing is measured. */
const SOME = 0.2, FEW = 0.1;

/** AX-3 provisional: the order; step 1 is the first entry. */
export const JOINED_STEPS: readonly JoinedStep[] = [
  // from one key to its neighbour the hand stays where it is
  { id: 'neighbours', hands: 'melody', marks: 'slurs', widest: 2, off: SOME },
  { id: 'leaps', hands: 'melody', marks: 'slurs', off: FEW },
  { id: 'halves', hands: 'melody', marks: 'halves', off: FEW },
  { id: 'pairs', hands: 'melody', marks: 'pairs', off: FEW },
  { id: 'hands', hands: 'both', marks: 'slurs', off: SOME },
  // one hand joins while the other lifts
  { id: 'apart', hands: 'both', marks: 'apart', off: SOME },
];
