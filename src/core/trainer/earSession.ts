/**
 * The ear trainer's custom session (ft_1_10.AC15 to AC19). The student picks the notes to train, may give a note intervals
 * to be trained from it, may let one more note join the set after N questions found with no wrong key, and may switch the
 * interval quiz on. Pure: no DOM, no engine. Saved as an optional profile setting (d069.3, no bump).
 */
import { z } from 'zod';
import { PIECE_HIGH, PIECE_LOW } from '../chart/pitch';
import { Random } from '../random';
import type { AskByNeed } from './askByNeed';
import { earItem } from './trainerItems';

const midiKey = z.number().int().min(PIECE_LOW).max(PIECE_HIGH);

/** The widest interval a session can train, in semitones (an octave); 0 stands for the note alone. */
export const SESSION_MAX_INTERVAL = 12;

export const earSessionNoteSchema = z.object({
  midi: midiKey,
  /** Signed semitones from this note to the second one (positive up, negative down); 0 is the note alone. Empty: the note alone. */
  intervals: z.array(z.number().int().min(-SESSION_MAX_INTERVAL).max(SESSION_MAX_INTERVAL)).max(2 * SESSION_MAX_INTERVAL + 1),
});

export const earSessionSchema = z.object({
  /** The pool, in the order its notes join the set. */
  notes: z.array(earSessionNoteSchema).min(1).max(PIECE_HIGH - PIECE_LOW + 1),
  /** Growth: with `on`, one more note of the pool joins after `after` questions found with no wrong key in the current set. */
  grow: z.object({ on: z.boolean(), after: z.number().int().min(1).max(50) }),
  /** An interval's first note is given: it counts as found, and only the second is to find (ft_1_10.AC20). Absent in an older save: on. */
  rootGiven: z.boolean().default(true),
  /** The interval quiz: after a found interval, its number is asked (ft_1_10.AC17). */
  quiz: z.boolean(),
  /** With the quiz off, the interval is shown with the answer (AC18). */
  showInterval: z.boolean(),
});

export type EarSession = z.infer<typeof earSessionSchema>;
export type EarSessionNote = z.infer<typeof earSessionNoteSchema>;

/** AX-3 provisional: a growing set starts with two notes (one note alone has nothing to tell apart). */
export const SESSION_START_NOTES = 2;
/** AX-3 provisional: a new session grows after 5 questions found with no wrong key (AX-1: more repetitions before more notes). */
export const DEFAULT_GROW_AFTER = 5;

/** A fresh session over `midis`, no intervals, growth off, no quiz. */
export function newEarSession(midis: readonly number[]): EarSession {
  return { notes: midis.map((midi) => ({ midi, intervals: [] })), grow: { on: false, after: DEFAULT_GROW_AFTER }, rootGiven: true, quiz: false, showInterval: false };
}

/** The intervals a note trains: its own list, or just the note alone. Distinct, in the order given. */
export function intervalsOf(note: EarSessionNote): number[] {
  return note.intervals.length === 0 ? [0] : [...new Set(note.intervals)];
}

/** How many notes of the pool are in the set after `good` questions found with no wrong key (ft_1_10.AC16). */
export function activeCount(session: EarSession, good: number): number {
  if (!Number.isInteger(good) || good < 0) throw new RangeError('good must be a whole number, 0 or more');
  const pool = session.notes.length;
  if (!session.grow.on) return pool;
  const start = Math.min(SESSION_START_NOTES, pool);
  return Math.min(pool, start + Math.floor(good / session.grow.after));
}

/** Every question the set can ask: the notes (or note pairs) of the active notes, those that stay on the keys. */
export function sessionQuestions(session: EarSession, good: number): number[][] {
  const active = session.notes.slice(0, activeCount(session, good));
  const asks = active.flatMap((n) =>
    intervalsOf(n).flatMap((iv) => {
      const second = n.midi + iv;
      return second >= PIECE_LOW && second <= PIECE_HIGH ? [iv === 0 ? [n.midi] : [n.midi, second]] : [];
    }),
  );
  // a note whose every interval leaves the keys is asked alone, so the set never goes empty
  return asks.length > 0 ? asks : active.map((n) => [n.midi]);
}

const sameNotes = (a: readonly number[], b: readonly number[] | null): boolean => b !== null && a.length === b.length && a.every((n, i) => n === b[i]);

/**
 * Question number `index` (seeded: the same seed, index and progress give the same notes). It never repeats the previous
 * question when the set has another. With `needs`, chosen by need as a step's questions are (ft_1_10.AC21).
 */
export function pickSessionQuestion(seed: string, index: number, session: EarSession, good: number, previous: readonly number[] | null, needs?: AskByNeed): number[] {
  const asks = sessionQuestions(session, good);
  const fresh = asks.filter((a) => !sameNotes(a, previous));
  const from = fresh.length > 0 ? fresh : asks;
  const random = Random.derive(seed, index);
  return [...(needs ? needs.next(random, from, earItem) : random.pick(from))];
}

/** The diatonic number of an interval of `semitones` (its size, up or down): 1 unison, 2 second, ... 8 octave; null past an octave. */
const NUMBER_OF_SEMITONES = [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7, 8] as const;

/** The interval's number the student answers in the quiz (ft_1_10.AC17); null when the notes are not an interval of 1 to 8. */
export function intervalNumber(semitones: number): number | null {
  const size = Math.abs(semitones);
  return size >= 1 && size <= SESSION_MAX_INTERVAL ? NUMBER_OF_SEMITONES[size]! : null;
}

/** The numbers an answer may be right with: the tritone is a fourth or a fifth. */
export function acceptedNumbers(semitones: number): number[] {
  const n = intervalNumber(semitones);
  if (n === null) return [];
  return Math.abs(semitones) === 6 ? [4, 5] : [n];
}

/** The quiz: right with an accepted number. */
export function quizRight(semitones: number, answer: number): boolean {
  return acceptedNumbers(semitones).includes(answer);
}

/**
 * AX-3 provisional: a quiz answer right at the first try pays this many ear points (a quarter of a star) on top of the
 * question's own; a wrong or skipped one pays nothing and takes nothing (AX-1.1, AX-2).
 */
export const QUIZ_POINTS = 25;

/** The computer-keyboard keys that answer the quiz, and the number each stands for (keys 2 to 8). */
export function quizAnswerOf(key: string): number | null {
  return /^[2-8]$/u.test(key) ? Number(key) : null;
}

/** The semitones between a question's two notes (signed); null for a single note. */
export function questionSemitones(notes: readonly number[]): number | null {
  return notes.length === 2 ? notes[1]! - notes[0]! : null;
}

/** Whether a question is asked the quiz: an interval of 1 to 8 as a number, with the quiz on (ft_1_10.AC17). */
export function quizApplies(session: EarSession, notes: readonly number[]): boolean {
  if (!session.quiz) return false;
  const s = questionSemitones(notes);
  return s !== null && intervalNumber(s) !== null && intervalNumber(s)! >= 2;
}
