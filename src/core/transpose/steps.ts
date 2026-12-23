/**
 * The steps of transposing (ft_1_72 rule 3): a tune the student knows, moved to other keys, from one missing note
 * to a tune played straight off the page in another key. Each step adds one new thing. Pure data.
 */

/** What stands on the moved line before the student plays: all but one note, all but one bar, the first note alone, or nothing. */
export type Given = 'all-but-a-note' | 'all-but-a-bar' | 'first' | 'none';

/** The steps' names as they are saved, in their order. */
export const TRANSPOSE_STEP_IDS = ['note', 'bar', 'line', 'sign', 'ear', 'start', 'wide', 'far', 'hands', 'page', 'clock'] as const;
export type TransposeStepId = (typeof TRANSPOSE_STEP_IDS)[number];

export interface TransposeStep {
  readonly id: TransposeStepId;
  readonly given: Given;
  /** The fewest and the most sharps or flats of the new key; above none, the tune meets at least one. At none, no black key stands in either line. */
  readonly signs: readonly [number, number];
  /** The new signature is drawn, or left for the ear to find: each sharp or flat stands by its note once played. */
  readonly signature: 'drawn' | 'heard';
  /** The first key is given, or found by the student: any that brings the whole tune within reach. Several do; where the new key must have sharps or flats, one does, and its signature stands from the start. */
  readonly start: 'given' | 'found';
  /** The tune stays under one hand's five fingers, or may be wider. */
  readonly fiveFingers: boolean;
  /** The melody alone, or with its left hand. */
  readonly hands: 'melody' | 'both';
  /** The moved line fills as it is played, or there is none: the written line is read and the moved one played. */
  readonly line: 'fills' | 'none';
  /** The student's own pace, or the game's: the tune runs on the clock. */
  readonly pace: 'own' | 'clock';
}

const FIRST: TransposeStep = { id: 'note', given: 'all-but-a-note', signs: [0, 0], signature: 'drawn', start: 'given', fiveFingers: true, hands: 'melody', line: 'fills', pace: 'own' };
const then = (before: TransposeStep, change: Partial<TransposeStep> & { readonly id: TransposeStepId }): TransposeStep => ({ ...before, ...change });

const wholeBar = then(FIRST, { id: 'bar', given: 'all-but-a-bar' });
const firstOnly = then(wholeBar, { id: 'line', given: 'first' });
const oneSign = then(firstOnly, { id: 'sign', signs: [1, 1] });
const byEar = then(oneSign, { id: 'ear', signature: 'heard' });
const findStart = then(oneSign, { id: 'start', given: 'none', signs: [0, 1], start: 'found' });
const wide = then(findStart, { id: 'wide', fiveFingers: false });
const farKeys = then(wide, { id: 'far', signs: [2, 3] });
const bothHands = then(farKeys, { id: 'hands', signs: [0, 3], hands: 'both' });
const straight = then(farKeys, { id: 'page', signs: [0, 1], line: 'none' });
const inTime = then(straight, { id: 'clock', pace: 'clock' });

/** AX-3 provisional: the order; step 1 is the first entry. */
export const TRANSPOSE_STEPS: readonly TransposeStep[] = [FIRST, wholeBar, firstOnly, oneSign, byEar, findStart, wide, farKeys, bothHands, straight, inTime];

/** The steps the screen can play so far (ft_1_72 slices 2 and 3); the others are made in the core and wait for their screen. */
export const TRANSPOSE_OPEN: readonly TransposeStep[] = TRANSPOSE_STEPS.slice(0, 9);
