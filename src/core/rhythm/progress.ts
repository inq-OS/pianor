/**
 * What the rhythm trainer (ft_1_78) keeps of a player, and its numbers. Pure, and apart from the rounds, so what only reads saves
 * does not load what makes them.
 */
import { z } from 'zod';
import { RHYTHM_METERS } from './meters.ts';

/** Which hand taps: one of them, by turns, or both at once. */
export const RHYTHM_HANDS = ['RH', 'LH', 'turns', 'both'] as const;
export type RhythmHands = (typeof RHYTHM_HANDS)[number];

/**
 * How two hands share a rhythm, the easiest first (rule 13): both tap the same; one keeps the beat beside the other's rhythm; each
 * has a rhythm of its own.
 */
export const HANDS_WAYS = ['together', 'beat', 'apart'] as const;
export type HandsWay = (typeof HANDS_WAYS)[number];

/** The bars of a rhythm, asked as one. */
export const RHYTHM_LENGTHS = [1, 2, 4] as const;
export type RhythmBars = (typeof RHYTHM_LENGTHS)[number];

/** `AX-3 provisional`, tunables of the System config page: every number of the trainer. */
export const RHYTHM_TRAINER = {
  /** The tempo a new player starts at, in beats a minute. */
  bpm: 60,
  /** The beats' numbers go once so many rounds of the level were right without a miss (rule 7). */
  numbersFor: 2,
  /** A round counts, for its pay, with at most so many of its bars coming back (rule 10). */
  mayReturn: 1,
  /** Two keys struck within this many ms are one tap (rule 4). */
  oneTapMs: 70,
  /** A note longer than a beat may be let go this much of a beat too soon, and one before a rest held on as much, but never over more than half the rest (rule 5). */
  holdSlack: 0.5,
  /** From these levels of the values ladder on, a step's second rhythm is two bars long, then four (rule 2). */
  twoBarsFrom: 4,
  fourBarsFrom: 8,
  /** How many of the rounds are in another meter than 4/4, where the level has bars in one (rule 2). */
  otherMeters: 0.5,
  /** With both hands, so many rounds that counted bring the next way the hands go together (rule 13). */
  nextWay: 2,
};

/** The tempi the strip offers. */
export const RHYTHM_TEMPI = [50, 60, 70, 80, 90, 100, 110, 120] as const;

export const rhythmProgressSchema = z.object({
  /** Rounds played to their end. */
  rounds: z.int().nonnegative(),
  /** By level of the values ladder: the rounds right without a miss. */
  clean: z.record(z.string(), z.int().positive()),
  bpm: z.int().positive().exactOptional(),
  /** The level of the last round the answers asked for, not picked by hand: the next falls back one at most (`levelToAsk`). */
  level: z.int().positive().exactOptional(),
  hands: z.enum(RHYTHM_HANDS).exactOptional(),
  /** Rounds of both hands that counted: they tell how the hands go together next. */
  both: z.int().nonnegative().exactOptional(),
  /** How long the rhythms are and in which meter, as the student chose; left out: they grow with the level. */
  bars: z.literal(RHYTHM_LENGTHS).exactOptional(),
  meter: z.enum(RHYTHM_METERS).exactOptional(),
});
export type RhythmProgress = z.infer<typeof rhythmProgressSchema>;

export const START_RHYTHM: RhythmProgress = { rounds: 0, clean: {} };

/** Whether the beats' numbers stand by themselves at `level`: while its value is new (rule 7). */
export const numbersStand = (progress: RhythmProgress, level: number): boolean => (progress.clean[String(level)] ?? 0) < RHYTHM_TRAINER.numbersFor;

/** How the hands go together after `both` rounds that counted: the first rhythm of a step by the way before the second's (rule 13). */
export function handsWays({ both = 0 }: Pick<RhythmProgress, 'both'>): readonly [HandsWay, HandsWay] {
  const at = Math.min(HANDS_WAYS.length - 1, Math.floor(both / RHYTHM_TRAINER.nextWay));
  return [HANDS_WAYS[Math.max(0, at - 1)]!, HANDS_WAYS[at]!];
}

/** A round played to its end: its level, whether no bar of it was missed, whether it counted, whether the answers asked for its level, and with which hands. */
export interface RoundPlayed {
  readonly level: number;
  readonly clean: boolean;
  readonly counted: boolean;
  readonly own: boolean;
  readonly hands: RhythmHands;
}

/** The progress after a round. Both hands ask a level below, so the level the next one falls back from stays. */
export function afterRhythmRound(progress: RhythmProgress, { level, clean, counted, own, hands }: RoundPlayed): RhythmProgress {
  const key = String(level), both = hands === 'both';
  return {
    ...progress, ...(own && !both ? { level } : {}), ...(both && counted ? { both: (progress.both ?? 0) + 1 } : {}), rounds: progress.rounds + 1,
    clean: clean ? { ...progress.clean, [key]: (progress.clean[key] ?? 0) + 1 } : progress.clean,
  };
}
