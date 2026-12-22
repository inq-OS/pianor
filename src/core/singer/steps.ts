/**
 * The singer's steps (ft_1_72 rule 3): a tune the student knows, moved to where a tired voice can sing it, from one missing note
 * to a tune played straight off the page in another key. Each step adds one new thing. Pure data.
 */

/** What stands on the singer's line before the student plays: all but one note, all but one bar, the first note alone, or nothing. */
export type Given = 'all-but-a-note' | 'all-but-a-bar' | 'first' | 'none';

export interface SingerStep {
  readonly given: Given;
  /** The fewest and the most sharps or flats of the new key; above none, the tune meets at least one. At none, no black key stands in either line. */
  readonly signs: readonly [number, number];
  /** The new signature is drawn, or left for the ear to find: each sharp or flat stands by its note once played. */
  readonly signature: 'drawn' | 'heard';
  /** The first key is given, or found by the student: any that brings the whole tune inside the voice. */
  readonly start: 'given' | 'found';
  /** The tune stays under one hand's five fingers, or may be wider. */
  readonly fiveFingers: boolean;
  /** The melody alone, or with its left hand. */
  readonly hands: 'melody' | 'both';
  /** The singer's line fills as it is played, or there is none: the written line is read and the moved one played. */
  readonly line: 'fills' | 'none';
  /** The student's own pace, or the singer's: the tune runs on the clock. */
  readonly pace: 'own' | 'clock';
}

const FIRST: SingerStep = { given: 'all-but-a-note', signs: [0, 0], signature: 'drawn', start: 'given', fiveFingers: true, hands: 'melody', line: 'fills', pace: 'own' };
const then = (before: SingerStep, change: Partial<SingerStep>): SingerStep => ({ ...before, ...change });

const wholeBar = then(FIRST, { given: 'all-but-a-bar' });
const firstOnly = then(wholeBar, { given: 'first' });
const oneSign = then(firstOnly, { signs: [1, 1] });
const byEar = then(oneSign, { signature: 'heard' });
const findStart = then(oneSign, { given: 'none', signs: [0, 1], start: 'found' });
const wide = then(findStart, { fiveFingers: false });
const farKeys = then(wide, { signs: [2, 3] });
const bothHands = then(farKeys, { signs: [0, 3], hands: 'both' });
const straight = then(farKeys, { signs: [0, 1], line: 'none' });
const withTheSinger = then(straight, { pace: 'clock' });

/** AX-3 provisional: the order; step 1 is the first entry. */
export const SINGER_STEPS: readonly SingerStep[] = [FIRST, wholeBar, firstOnly, oneSign, byEar, findStart, wide, farKeys, bothHands, straight, withTheSinger];
