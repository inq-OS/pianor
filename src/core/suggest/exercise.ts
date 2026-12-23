/**
 * The exercise suggested beside the piece a student is working on (core_26 rules 9 and 10): the trainer of the skill that lags
 * behind their pieces. A piece can be played from memory of the hand with its notes hardly read; the reading levels tell the two
 * apart, as they rise only by first tries. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import { storedDaySchema, type DayString } from '../contracts';
import { SUGGEST_RULES } from './nextPiece';
import { resting } from './suggestLog';

/**
 * `AX-3 provisional`, held against play as `suggest.exercise` (core_24): the reading lags when the pieces ask `readingLag`
 * levels more than the student holds, over all hand positions together; the ear when it is `earLag` of its levels behind the
 * share of the reading ladder the student has climbed. One passed by rests as a piece does (`restAfter`, `restDays`).
 */
export const EXERCISE_RULES = { readingLag: 2, earLag: 3 } as const;

/** The trainers a ladder tells about, the one that is asked first in front: reading every note comes above all (AX-0). */
export const SUGGESTED_TRAINERS = ['note', 'ear'] as const;
export type SuggestedTrainer = (typeof SUGGESTED_TRAINERS)[number];

export const suggestedExerciseSchema = z.object({
  day: storedDaySchema,
  trainer: z.enum(SUGGESTED_TRAINERS),
  /** How many levels the skill lagged then, so a report can tell whether the exercise closes the gap. */
  lag: z.number(),
  /** A session of it was finished that day. */
  taken: z.literal(true).exactOptional(),
});
export type SuggestedExercise = z.infer<typeof suggestedExerciseSchema>;

/** The most records kept, the oldest out first: about a year of days. */
export const MAX_EXERCISES = 400;

interface LadderTop {
  readonly id: string;
  readonly top: number;
}

export interface LagInput {
  /** What each piece the student knows or works on asks on each ladder (`demandOf`). */
  readonly played: readonly Readonly<Record<string, number>>[];
  /** The student's levels (`heldLevels`). */
  readonly levels: Readonly<Record<string, number>>;
  /** The reading ladders, a hand position each, and the ear's, with how many levels each has. */
  readonly reading: readonly LadderTop[];
  readonly ear: LadderTop;
}

/** How many levels each trainer's skill lags behind. Pieces ask nothing of the ear, so it is held against the reading. */
export function lagsOf({ played, levels, reading, ear }: LagInput): Readonly<Record<SuggestedTrainer, number>> {
  const held = (id: string) => levels[id] ?? 0;
  const sum = (of: (ladder: LadderTop) => number) => reading.reduce((all, ladder) => all + of(ladder), 0);
  const note = sum(({ id }) => Math.max(0, Math.max(0, ...played.map((demand) => demand[id] ?? 0)) - held(id)));
  const climbed = sum(({ id, top }) => Math.min(top, held(id))) / Math.max(1, sum(({ top }) => top));
  return { note, ear: Math.max(0, Math.floor(ear.top * climbed) - held(ear.id)) };
}

export interface ExerciseInput extends LagInput {
  /** Whether the trainer has anything left to pay the student where it opens for them (`exercisePot`). */
  readonly left: (trainer: SuggestedTrainer) => boolean;
  /** Whether a session of it was finished today, suggested or not. */
  readonly doneToday: (trainer: SuggestedTrainer) => boolean;
  readonly log: readonly SuggestedExercise[];
  readonly today: DayString;
}

/**
 * Today's exercise: the one shown already today, else the first trainer whose skill lags enough, with something left to pay and
 * not resting. Null when none does, and once an exercise was done today, so the rest of the day is for the piece. `log` is the
 * log to keep, the same one when nothing changed.
 */
export function exerciseToday(input: ExerciseInput): { readonly shown: SuggestedExercise; readonly log: readonly SuggestedExercise[] } | null {
  const { log, today, left, doneToday } = input;
  if (SUGGESTED_TRAINERS.some(doneToday)) return null;
  const last = log.at(-1);
  if (last?.day === today) return last.taken ? null : { shown: last, log };
  const lags = lagsOf(input), least = { note: EXERCISE_RULES.readingLag, ear: EXERCISE_RULES.earLag };
  const rests = resting(log.map(({ trainer, ...rest }) => ({ ...rest, piece: trainer, step: 0 })), today, SUGGEST_RULES);
  const trainer = SUGGESTED_TRAINERS.find((t) => lags[t] >= least[t] && !rests.has(t) && left(t));
  if (trainer === undefined) return null;
  const shown: SuggestedExercise = { day: today, trainer, lag: lags[trainer] };
  return { shown, log: [...log, shown].slice(-MAX_EXERCISES) };
}

/** The log with today's exercise marked as done when a session of `trainer` ends; the same log when it is not the one. */
export function withDone(log: readonly SuggestedExercise[], trainer: string, today: DayString): readonly SuggestedExercise[] {
  const last = log.at(-1);
  return last?.trainer === trainer && last.day === today && !last.taken ? [...log.slice(0, -1), { ...last, taken: true }] : log;
}
