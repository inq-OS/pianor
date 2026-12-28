/**
 * The steps of turning a tune minor or major (ft_1_76 rule 3): the same tune on the same home note in the other colour, from
 * one changed note to both hands. Each step adds one new thing. Pure data.
 */

import type { ModeName } from '../chart/key.ts';

/** The steps' names as they are saved, in their order. */
export const MODE_STEP_IDS = ['note', 'thirds', 'line', 'ear', 'same', 'sixth', 'seventh', 'white', 'hands', 'page', 'clock', 'lowSeventh', 'highSixth'] as const;
export type ModeStepId = (typeof MODE_STEP_IDS)[number];

export interface ModeStep {
  readonly id: ModeStepId;
  /** The two modes the tune stands in, the brighter first; the student plays it in the one asked. */
  readonly pair: readonly [bright: ModeName, dark: ModeName];
  /** What is missing on the turned line: one changed note, every changed note, all but the first note, or, with no such line, all of them. */
  readonly missing: 'a-changed-note' | 'the-changed' | 'all-but-the-first' | 'all';
  /** The degrees that change: the third alone; the sixth with it; a tune with a seventh that leads home and stays high; any; or one note alone, the seventh or the sixth. */
  readonly degrees: 'third' | 'sixth' | 'seventh' | 'any' | 'low-seventh' | 'high-sixth';
  /** How a changed note is told: its sign printed in its empty place, not at all, or by the signature of the line. */
  readonly told: 'sign' | 'heard' | 'signature';
  /** What sounds and is played: the other colour, or the very line that sounded, bright or grey, with nothing else on the page. */
  readonly answer: 'turned' | 'same';
  /** The tune stands where the minor has no sharps or flats. */
  readonly whiteMinor: boolean;
  readonly hands: 'melody' | 'both';
  /** The turned line fills as it is played, or there is none: the written line is read and played in the other colour. */
  readonly line: 'fills' | 'none';
  /** The student's own pace, or the game's: the tune runs on the clock. */
  readonly pace: 'own' | 'clock';
}

const FIRST: ModeStep = { id: 'note', pair: ['major', 'minor'], missing: 'a-changed-note', degrees: 'third', told: 'sign', answer: 'turned', whiteMinor: false, hands: 'melody', line: 'fills', pace: 'own' };
const then = (before: ModeStep, change: Partial<ModeStep> & { readonly id: ModeStepId }): ModeStep => ({ ...before, ...change });

const thirds = then(FIRST, { id: 'thirds', missing: 'the-changed' });
const wholeLine = then(thirds, { id: 'line', missing: 'all-but-the-first' });
const byEar = then(wholeLine, { id: 'ear', told: 'heard' });
const same = then(byEar, { id: 'same', missing: 'the-changed', answer: 'same' });
const sixth = then(byEar, { id: 'sixth', degrees: 'sixth', told: 'signature' });
const seventh = then(sixth, { id: 'seventh', degrees: 'seventh' });
const white = then(seventh, { id: 'white', degrees: 'any', whiteMinor: true });
const bothHands = then(white, { id: 'hands', whiteMinor: false, hands: 'both' });
const offPage = then(bothHands, { id: 'page', missing: 'all', hands: 'melody', line: 'none' });
const inTime = then(offPage, { id: 'clock', pace: 'clock' });

// the old modes, each one note away from the plain mode the student knows
const lowSeventh = then(sixth, { id: 'lowSeventh', pair: ['major', 'mixolydian'], degrees: 'low-seventh' });
const highSixth = then(lowSeventh, { id: 'highSixth', pair: ['dorian', 'minor'], degrees: 'high-sixth' });

/** AX-3 provisional: the order; step 1 is the first entry. */
export const MODE_STEPS: readonly ModeStep[] = [FIRST, thirds, wholeLine, byEar, same, sixth, seventh, white, bothHands, offPage, inTime, lowSeventh, highSixth];
