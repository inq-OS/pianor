/**
 * What the rhythm trainer (ft_1_78) keeps of a player, and its numbers. Pure, and apart from the rounds, so what only reads saves
 * does not load what makes them.
 */
import { z } from 'zod';

/** Which hand taps: one of them, or by turns. */
export const RHYTHM_HANDS = ['RH', 'LH', 'turns'] as const;
export type RhythmHands = (typeof RHYTHM_HANDS)[number];

/** `AX-3 provisional`, tunables of the System config page: every number of the trainer. */
export const RHYTHM_TRAINER = {
  /** The tempo a new player starts at, in beats a minute. */
  bpm: 60,
  /** The beats' numbers go once so many rounds of the level were right without a miss (rule 7). */
  numbersFor: 2,
  /** A round counts, for its pay, with at most so many of its bars coming back (rule 10). */
  mayReturn: 1,
  /** Two keys struck within this many ms are one tap (rule 4). */
  oneTapMs: 50,
  /** A note longer than a beat may be let go this much of a beat too soon, and one before a rest held on as much, but never over more than half the rest (rule 5). */
  holdSlack: 0.5,
};

/** The tempi the strip offers. */
export const RHYTHM_TEMPI = [50, 60, 70, 80, 90, 100, 110, 120] as const;

export const rhythmProgressSchema = z.object({
  /** Rounds played to their end. */
  rounds: z.int().nonnegative(),
  /** By level of the values ladder: the rounds right without a miss. */
  clean: z.record(z.string(), z.int().positive()),
  bpm: z.int().positive().exactOptional(),
  hands: z.enum(RHYTHM_HANDS).exactOptional(),
});
export type RhythmProgress = z.infer<typeof rhythmProgressSchema>;

export const START_RHYTHM: RhythmProgress = { rounds: 0, clean: {} };

/** Whether the beats' numbers stand by themselves at `level`: while its value is new (rule 7). */
export const numbersStand = (progress: RhythmProgress, level: number): boolean => (progress.clean[String(level)] ?? 0) < RHYTHM_TRAINER.numbersFor;

/** The progress after a round of `level` played to its end, `clean` when no bar of it was missed. */
export function afterRhythmRound(progress: RhythmProgress, level: number, clean: boolean): RhythmProgress {
  const key = String(level);
  return { ...progress, rounds: progress.rounds + 1, clean: clean ? { ...progress.clean, [key]: (progress.clean[key] ?? 0) + 1 } : progress.clean };
}
