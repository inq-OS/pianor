/**
 * The exercise suggested beside the piece a student is working on (core_26 rules 9 to 11): the trainer of the skill that lags
 * behind their pieces, or of a scale or chord the piece asks and the student has not shown. A piece can be played from memory of the hand with its notes hardly read; the reading levels tell the two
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

/** The trainers something tells about: a ladder for the notes and the ear, the piece worked on for its scales and chords (`pieceAsks`). */
export const SUGGESTED_TRAINERS = ['note', 'shape', 'chord', 'ear'] as const;
export type SuggestedTrainer = (typeof SUGGESTED_TRAINERS)[number];

export const suggestedExerciseSchema = z.object({
  day: storedDaySchema,
  trainer: z.enum(SUGGESTED_TRAINERS),
  /** How far the skill lagged then, in levels, or in scales or chords of the piece, so a report can tell whether the exercise closes the gap. */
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
  /** How many scales and how many chords of the piece worked on (`pieceAsks`) the student has not shown yet: their items still hold XP. */
  readonly open: { readonly shape: number; readonly chord: number };
}

/** How far each trainer's skill lags behind. Pieces ask nothing of the ear, so it is held against the reading. */
export function lagsOf({ played, levels, reading, ear, open }: LagInput): Readonly<Record<SuggestedTrainer, number>> {
  const held = (id: string) => levels[id] ?? 0;
  const sum = (of: (ladder: LadderTop) => number) => reading.reduce((all, ladder) => all + of(ladder), 0);
  const note = sum(({ id }) => Math.max(0, Math.max(0, ...played.map((demand) => demand[id] ?? 0)) - held(id)));
  const climbed = sum(({ id, top }) => Math.min(top, held(id))) / Math.max(1, sum(({ top }) => top));
  return { note, ...open, ear: Math.max(0, Math.floor(ear.top * climbed) - held(ear.id)) };
}

export interface ExerciseInput extends LagInput {
  /** Whether the note or the ear trainer has anything left to pay the student where it opens for them (`exercisePot`). */
  readonly left: (trainer: 'note' | 'ear') => boolean;
  /** Whether a session of it was finished today, suggested or not. */
  readonly doneToday: (trainer: SuggestedTrainer) => boolean;
  readonly log: readonly SuggestedExercise[];
  readonly today: DayString;
}

/** Whether `trainer` was passed by three times running and rests; the days of the others between do not end its row. */
const rests = (log: readonly SuggestedExercise[], trainer: SuggestedTrainer, today: DayString): boolean =>
  resting(log.filter((s) => s.trainer === trainer).map(({ trainer: piece, ...s }) => ({ ...s, piece, step: 0 })), today, SUGGEST_RULES).size > 0;

/**
 * Today's exercise: the one shown already today, else of the trainers that lag, have something left to pay and do not rest the
 * notes (AX-0), but not the day after they were done while another waits: then the one done longest ago. The ear waits until the
 * notes no longer lag. Null when none lags, and once an exercise was done today, so the rest of the day is for the piece.
 * `log` is the log to keep, the same one when nothing changed.
 */
export function exerciseToday(input: ExerciseInput): { readonly shown: SuggestedExercise; readonly log: readonly SuggestedExercise[] } | null {
  const { log, today, left, doneToday, open } = input;
  if (SUGGESTED_TRAINERS.some(doneToday)) return null;
  const last = log.at(-1);
  const now = last?.day === today ? last : null;
  if (now?.taken) return null;
  // a scale or chord was of the piece worked on then: with another piece in hand it may be asked no more
  if (now && (now.trainer === 'note' || now.trainer === 'ear' || open[now.trainer] > 0)) return { shown: now, log };
  const before = now ? log.slice(0, -1) : log;
  const lags = lagsOf(input), least = { note: EXERCISE_RULES.readingLag, shape: 1, chord: 1, ear: EXERCISE_RULES.earLag };
  const lagging = SUGGESTED_TRAINERS.filter((t) => lags[t] >= least[t] && !rests(before, t, today) && (t === 'shape' || t === 'chord' || left(t)));
  const doneAt = (trainer: SuggestedTrainer) => before.map((s) => s.trainer === trainer && s.taken === true).lastIndexOf(true);
  const others = lagging.filter((t) => t !== 'note' && (t !== 'ear' || !lagging.includes('note'))).sort((a, b) => doneAt(a) - doneAt(b));
  const notesDone = before.at(-1)?.trainer === 'note' && before.at(-1)?.taken === true;
  const trainer = lagging.includes('note') && !(notesDone && others.length > 0) ? 'note' : others[0];
  if (trainer === undefined) return null;
  const shown: SuggestedExercise = { day: today, trainer, lag: lags[trainer] };
  return { shown, log: [...before, shown].slice(-MAX_EXERCISES) };
}

/** The log with today's exercise marked as done when a session of `trainer` ends; the same log when it is not the one. */
export function withDone(log: readonly SuggestedExercise[], trainer: string, today: DayString): readonly SuggestedExercise[] {
  const last = log.at(-1);
  return last?.trainer === trainer && last.day === today && !last.taken ? [...log.slice(0, -1), { ...last, taken: true }] : log;
}
