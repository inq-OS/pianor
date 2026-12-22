/**
 * The steps of bringing a tune home (ft_1_75 rule 3): a tune the student knows stops before its end, from its last note alone
 * to an ending of the student's own. Each step adds one new thing. Pure data.
 */

/** The steps' names as they are saved, in their order. */
export const ENDING_STEP_IDS = ['step', 'key', 'walk', 'own'] as const;
export type EndingStepId = (typeof ENDING_STEP_IDS)[number];

export interface EndingStep {
  readonly id: EndingStepId;
  /** The fewest and the most sharps or flats of the tune's key: its own, or one it is moved to, so home is not always the same note. */
  readonly signs: readonly [number, number];
  /** How many notes are missing at the tune's end, the fewest and the most. */
  readonly missing: readonly [number, number];
  /** How many letters the home note lies from the note the tune stopped on, the fewest and the most. */
  readonly away: readonly [number, number];
  /** How many letters each missing note may lie from the one before it; null: any home note is right, however far. */
  readonly move: number | null;
}

/** AX-3 provisional: the letters a walk home moves at a time, and those of an own ending (a fifth). */
const WALK = 1;
const FIFTH = 4;
/** The farthest a home note lies from any other: three letters, up or down. */
const ANY = 3;

const FIRST: EndingStep = { id: 'step', signs: [0, 0], missing: [1, 1], away: [1, 1], move: null };
const then = (before: EndingStep, change: Partial<EndingStep> & { readonly id: EndingStepId }): EndingStep => ({ ...before, ...change });

const otherKey = then(FIRST, { id: 'key', signs: [1, 3] });
const walk = then(otherKey, { id: 'walk', signs: [0, 3], missing: [2, 5], away: [2, ANY], move: WALK });
const own = then(walk, { id: 'own', missing: [3, 8], away: [0, ANY], move: FIFTH });

/** AX-3 provisional: the order; step 1 is the first entry. */
export const ENDING_STEPS: readonly EndingStep[] = [FIRST, otherKey, walk, own];
