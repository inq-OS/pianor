/**
 * The steps of keeping a steady beat (ft_1_77 rule 3): a tune the student knows, all of it on the staff, played evenly at a pace
 * of their own. Each step adds one new thing to keep even: a longer wait, a shorter note, the other hand. Pure data.
 */

/** The steps' names as they are saved, in their order. */
export const STEADY_STEP_IDS = ['beats', 'waits', 'halves', 'even', 'hands', 'close', 'threes', 'rows'] as const;
export type SteadyStepId = (typeof STEADY_STEP_IDS)[number];

/** What a tune asks the student to keep even: `beats`, a key on every beat or two; `waits`, also longer waits and rests, on the beat; `halves`, also two keys to a beat; `threes`, a beat of three parts, as in 6/8. */
export type SteadyRhythm = 'beats' | 'waits' | 'halves' | 'threes';

export interface SteadyStep {
  readonly id: SteadyStepId;
  readonly hands: 'melody' | 'both';
  /** The rhythms a round is drawn from. */
  readonly rhythms: readonly SteadyRhythm[];
  /** How far from its beat a note may come, in shares of a beat. */
  readonly band: number;
  /** The share of the notes that may come farther off, or after a wrong key; a stop is never let pass. */
  readonly off: number;
}

/** AX-3 provisional, guesses until real playing is measured: the bands, wide to Pulse's own silver, and the notes let off. One note late puts the next one off too, so with none let off a single hesitation loses the round. */
const WIDE = 0.3, PULSE_BRONZE = 0.2, PULSE_SILVER = 0.15;
const FEW = 0.15;

const FIRST: SteadyStep = { id: 'beats', hands: 'melody', rhythms: ['beats'], band: WIDE, off: FEW };
const then = (before: SteadyStep, change: Partial<SteadyStep> & { readonly id: SteadyStepId }): SteadyStep => ({ ...before, ...change });

const waits = then(FIRST, { id: 'waits', rhythms: ['waits'] });
const halves = then(waits, { id: 'halves', rhythms: ['halves'] });
const even = then(halves, { id: 'even', rhythms: ['beats', 'waits', 'halves'], band: PULSE_BRONZE });
const hands = then(even, { id: 'hands', hands: 'both' });
const close = then(hands, { id: 'close', band: PULSE_SILVER });
// two equal keys where a long and a short one stand come a sixth of a beat off, so the band is narrower than that
const threes = then(close, { id: 'threes', hands: 'melody', rhythms: ['threes'] });
const rows = then(threes, { id: 'rows', hands: 'both' });

/** AX-3 provisional: the order; step 1 is the first entry. */
export const STEADY_STEPS: readonly SteadyStep[] = [FIRST, waits, halves, even, hands, close, threes, rows];
