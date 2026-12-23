/**
 * The round log (core_24 rule 6): one small record for every round of a quest or a trainer that no other list keeps, so the
 * numbers such a round goes by (how many in a row clear a step, how much must be right, what it pays) can be held against real
 * play later: what was not written down while the student played is lost. Kept in the profile, which such a round writes anyway
 * (the practice log is many times its size). Pure.
 *
 * A quest built on `FourBarsScene` or `TuneRoundsScene` has it with nothing to add. Another writes one record a round.
 */
import { z } from 'zod';

const count = z.int().nonnegative();

export const roundSchema = z.object({
  /** When it ended or was left (ISO 8601). */
  at: z.string().min(1),
  /** The quest or trainer: a name of its own, never used again for another. Plain text, so a name that goes never costs its records. */
  kind: z.string().min(1),
  /** The step of it that was asked. */
  step: z.string().min(1),
  /** The piece it was made from. */
  piece: z.string().min(1).exactOptional(),
  /** What it asked, so the same round can be told again (the place in the piece, the slip). */
  asked: z.string().min(1).exactOptional(),
  /** What the student answered (notes to find, a bar to press), and how much of it was right at once. */
  of: count,
  right: count,
  /** Wrong answers in all, more than one to a note counted each. */
  wrong: count,
  /** It counted by the rules of its day. */
  counted: z.boolean(),
  /** Where the round is about the beat: the spread of its notes around it, in percent of a beat. */
  spread: count.exactOptional(),
  /** From its start to its end, ms. */
  ms: count.exactOptional(),
  /** Times what is asked sounded again, by itself or by the student's press. */
  heard: z.int().positive().exactOptional(),
  /** Times the bars at its end were played until they were right. */
  plays: z.int().positive().exactOptional(),
  /** The whole XP it moved on; a part that waits in the buffer comes with a later one. */
  xp: count.exactOptional(),
  /** Left before its end, something answered already. */
  left: z.literal(true).exactOptional(),
  /** The character who asked for it (ft_1_73). */
  by: z.string().min(1).exactOptional(),
  /** Played by the power user's auto-player (ft_1_57). */
  auto: z.literal(true).exactOptional(),
});

export type Round = z.infer<typeof roundSchema>;

/** The most rounds kept of one kind, the oldest out first: at 200 bytes each less than two pieces' bars. `AX-3 provisional`. */
export const MAX_ROUNDS_PER_KIND = 300;

/** How long before its end a round may have been the auto-player's: its own time, or with none (a loop of a few laps) five minutes, ms. */
export const roundLasted = (round: Pick<Round, 'ms'>): number => round.ms ?? 300_000;

/** The rounds with one more, the oldest of its kind out past the cap. */
export function withRound(rounds: readonly Round[] | undefined, round: Round): Round[] {
  const all = [...(rounds ?? []), round];
  const over = all.filter((r) => r.kind === round.kind).length - MAX_ROUNDS_PER_KIND;
  if (over <= 0) return all;
  let out = over;
  return all.filter((r) => r.kind !== round.kind || out-- <= 0);
}

/**
 * What a round of missing notes had answered: of `total` notes the `missing` ones are not back yet, and `slipped` had a wrong key
 * first, all by their place in the round. A note counts once it is back or had a wrong key.
 */
export function roundAnswers(total: number, missing: readonly number[], slipped: ReadonlySet<number>): Pick<Round, 'of' | 'right'> {
  const of = total - missing.filter((place) => !slipped.has(place)).length;
  return { of, right: of - slipped.size };
}
