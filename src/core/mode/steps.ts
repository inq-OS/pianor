/**
 * The steps of turning a tune minor or major (ft_1_76 rule 3): the same tune on the same home note in the other colour, from
 * one changed note to both hands. Each step adds one new thing. Pure data.
 */

/** The steps' names as they are saved, in their order. */
export const MODE_STEP_IDS = ['note', 'thirds', 'line', 'ear', 'same', 'sixth', 'seventh', 'white', 'hands', 'page', 'clock'] as const;
export type ModeStepId = (typeof MODE_STEP_IDS)[number];

export interface ModeStep {
  readonly id: ModeStepId;
  /** What is missing on the turned line: one changed note, every changed note, or all but the first note. */
  readonly missing: 'a-changed-note' | 'the-changed' | 'all-but-the-first';
  /** The degrees that change: the third alone; the sixth with it; a tune with a seventh that leads home and stays high; or any. */
  readonly degrees: 'third' | 'sixth' | 'seventh' | 'any';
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

const FIRST: ModeStep = { id: 'note', missing: 'a-changed-note', degrees: 'third', told: 'sign', answer: 'turned', whiteMinor: false, hands: 'melody', line: 'fills', pace: 'own' };
const then = (before: ModeStep, change: Partial<ModeStep> & { readonly id: ModeStepId }): ModeStep => ({ ...before, ...change });

const thirds = then(FIRST, { id: 'thirds', missing: 'the-changed' });
const wholeLine = then(thirds, { id: 'line', missing: 'all-but-the-first' });
const byEar = then(wholeLine, { id: 'ear', told: 'heard' });
const same = then(byEar, { id: 'same', missing: 'the-changed', answer: 'same' });
const sixth = then(byEar, { id: 'sixth', degrees: 'sixth', told: 'signature' });
const seventh = then(sixth, { id: 'seventh', degrees: 'seventh' });
const white = then(seventh, { id: 'white', degrees: 'any', whiteMinor: true });
const bothHands = then(white, { id: 'hands', whiteMinor: false, hands: 'both' });
const offPage = then(bothHands, { id: 'page', hands: 'melody', line: 'none' });
const inTime = then(offPage, { id: 'clock', pace: 'clock' });

/** AX-3 provisional: the order; step 1 is the first entry. */
export const MODE_STEPS: readonly ModeStep[] = [FIRST, thirds, wholeLine, byEar, same, sixth, seventh, white, bothHands, offPage, inTime];

/** The steps the screen can play so far; the others wait for transposing's steps off the page and in time. */
export const MODE_OPEN: readonly ModeStep[] = MODE_STEPS.slice(0, 9);
