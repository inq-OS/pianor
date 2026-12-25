/**
 * The steps of holding a slow pace (ft_1_96 rule 3): a tune the student knows, all of it on the staff, played as slowly as it
 * begins to sound, to its last note. Each step takes one help away or adds one thing to hold. Pure data.
 */
import type { SteadyRhythm } from '../steady/steps.ts';

/** The steps' names as they are saved, in their order. */
export const SLOW_STEP_IDS = ['beats', 'waits', 'alone', 'slower', 'hands', 'settle'] as const;
export type SlowStepId = (typeof SLOW_STEP_IDS)[number];

export interface SlowStep {
  readonly id: SlowStepId;
  readonly hands: 'melody' | 'both';
  /** The rhythms a round is drawn from (`rhythmOf`, ft_1_77). */
  readonly rhythms: readonly SteadyRhythm[];
  /** The pace to hold, in beats a minute. */
  readonly pace: number;
  /** The wave on the beat lane keeps that pace while the student plays; without it only their own count does. */
  readonly wave: boolean;
  /** The last two bars slow down evenly. */
  readonly settles: boolean;
  /** How far from its place at that pace a note may come, in shares of a beat, and the share of the notes that may come farther off. */
  readonly band: number;
  readonly off: number;
}

/**
 * AX-3 provisional. A beat of a second is slower than anybody taps by themselves; one of 1.25 s is near the most a child of five
 * can hold (Bobin-Bègue and others 2014: none waited longer than 1.5 s), so no step asks for less than 48. The bands are guesses
 * until real playing is measured.
 */
const SLOW = 60, SLOWER = 48;
const WIDE = 0.3, CLOSE = 0.25;
const FEW = 0.15;

const FIRST: SlowStep = { id: 'beats', hands: 'melody', rhythms: ['beats'], pace: SLOW, wave: true, settles: false, band: WIDE, off: FEW };
const then = (before: SlowStep, change: Partial<SlowStep> & { readonly id: SlowStepId }): SlowStep => ({ ...before, ...change });

const waits = then(FIRST, { id: 'waits', rhythms: ['waits'] });
// four beats of silence are four seconds here: nobody is asked to count those with nothing moving
const alone = then(waits, { id: 'alone', rhythms: ['beats', 'halves'], wave: false });
const slower = then(alone, { id: 'slower', pace: SLOWER, band: CLOSE });
const hands = then(alone, { id: 'hands', hands: 'both' });
const settle = then(alone, { id: 'settle', settles: true, band: CLOSE });

/** AX-3 provisional: the order; step 1 is the first entry. */
export const SLOW_STEPS: readonly SlowStep[] = [FIRST, waits, alone, slower, hands, settle];
