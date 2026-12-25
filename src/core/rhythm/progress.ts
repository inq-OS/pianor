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
  /** An old value holds while at least this share of its latest answers is right, the rise's own share, and of how many; under it the next round is a level back (rule 9). */
  holdsAt: 0.9,
  holdsOver: 50,
};
/** `AX-3 provisional:` fewer kept answers than this on an old value do not show that it holds (rule 9): it was last asked months ago. */
export const HOLDS_LEAST = 7;

/** The tempi the strip offers. */
export const RHYTHM_TEMPI = [50, 60, 70, 80, 90, 100, 110, 120] as const;

export const rhythmProgressSchema = z.object({
  /** Rounds played to their end. */
  rounds: z.int().nonnegative(),
  /** By level of the values ladder, or by piece (`roundStep`): the rounds right without a miss. */
  clean: z.record(z.string(), z.int().positive()),
  bpm: z.int().positive().exactOptional(),
  /** The level of the last round the answers asked for, not picked by hand: the next round stays there or goes on, or falls back one (`levelToAsk`). */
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

/** Whether the beats' numbers stand by themselves in a round about `step` (`roundStep`): while its level's value, or the piece, is new (rule 7). */
export const numbersStand = (progress: RhythmProgress, step: string): boolean => (progress.clean[step] ?? 0) < RHYTHM_TRAINER.numbersFor;

/** How the hands go together after `both` rounds that counted: the first rhythm of a step by the way before the second's (rule 13). */
export function handsWays({ both = 0 }: Pick<RhythmProgress, 'both'>): readonly [HandsWay, HandsWay] {
  const at = Math.min(HANDS_WAYS.length - 1, Math.floor(both / RHYTHM_TRAINER.nextWay));
  return [HANDS_WAYS[Math.max(0, at - 1)]!, HANDS_WAYS[at]!];
}

/** What a round is about: its level, or a piece. */
export interface RoundAbout {
  readonly level: number;
  readonly piece?: { readonly id: string } | undefined;
}

/** What a round is about, by name, as it is logged, paid and kept. */
export const roundStep = ({ level, piece }: RoundAbout): string => (piece ? `piece:${piece.id}` : String(level));

/** A round played to its end: what it was about, no bar of it missed, whether it counted, whether its level was the one the answers asked for, and its hands. */
export interface RoundPlayed extends RoundAbout {
  readonly clean: boolean;
  readonly counted: boolean;
  readonly own: boolean;
  readonly hands: RhythmHands;
}

/** The progress after a round: one of both hands asks a level below the student's own, and one of a piece none, so neither moves it. */
export const afterRhythmRound = (progress: RhythmProgress, { clean, counted, own, hands, ...about }: RoundPlayed): RhythmProgress => {
  const both = hands === 'both', made = about.piece === undefined, step = roundStep(about);
  return {
    ...progress, ...(own && made && !both ? { level: about.level } : {}), ...(both && made && counted ? { both: (progress.both ?? 0) + 1 } : {}), rounds: progress.rounds + 1,
    clean: clean ? { ...progress.clean, [step]: (progress.clean[step] ?? 0) + 1 } : progress.clean,
  };
};
