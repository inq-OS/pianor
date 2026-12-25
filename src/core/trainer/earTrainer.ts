/**
 * Pitch trainer by ear rules (ft_1_10). Pure: no DOM, no Phaser, no io.
 * The game sounds one note or two; the student finds them on the keys. Points come from misses per question,
 * and the step reached, its stars and the current star's points all come from one total of points that never goes down.
 * The ear level table itself is content (content/trainer/ear-levels.json); this file only reads rows.
 */
import { classifyWrongNote } from '../judge/classify';
import type { WrongReason } from '../judge/types';
import { Random } from '../random';
import { MS_PER_SECOND } from '../chart';
import { EXERCISE_PAY, QUICK_MS, type ExerciseAnswer, type ExerciseWorth } from '../progression/exercisePay';
import type { AskByNeed } from './askByNeed';
import { earItem } from './trainerItems';

/** One star is 100 points (ft_1_10 AC5). */
export const EAR_STAR_POINTS = 100;

/** Points for a question by its misses: 0, 1, 2, 3, 4, then 0 from 5 on (ft_1_10 AC4). */
const POINTS_BY_MISSES = [100, 50, 25, 12, 6] as const;

export function pointsForMisses(misses: number): number {
  if (!Number.isInteger(misses) || misses < 0) throw new RangeError('misses must be a whole number, 0 or more');
  return misses < POINTS_BY_MISSES.length ? POINTS_BY_MISSES[misses]! : 0;
}

/** The step after step N is reached by 5 + N stars. */
export function starsNeeded(step: number): number {
  return 5 + step;
}

export interface EarLevel {
  level: number;
  /** Full stars in the current level. */
  stars: number;
  /** Points towards the next star, below EAR_STAR_POINTS. */
  starPoints: number;
}

/** Level, stars and the current star's points from the total ear points (ft_1_10 AC5). */
export function earLevelOf(totalPoints: number): EarLevel {
  if (!Number.isInteger(totalPoints) || totalPoints < 0) throw new RangeError('total points must be a whole number, 0 or more');
  let level = 1;
  let rest = totalPoints;
  while (rest >= starsNeeded(level) * EAR_STAR_POINTS) {
    rest -= starsNeeded(level) * EAR_STAR_POINTS;
    level += 1;
  }
  return { level, stars: Math.floor(rest / EAR_STAR_POINTS), starPoints: rest % EAR_STAR_POINTS };
}

/** The step the ear points have reached, the last row of the table at most, and how far the way to the next one is gone, 0 to 1; 1 on the last row (ft_1_10 AC5). */
export function earStepReached(totalPoints: number, tableLength: number): { step: number; toNext: number } {
  const { level, stars, starPoints } = earLevelOf(totalPoints);
  if (level >= tableLength) return { step: tableLength, toNext: 1 };
  return { step: level, toNext: (stars * EAR_STAR_POINTS + starPoints) / (starsNeeded(level) * EAR_STAR_POINTS) };
}

/**
 * A found question as the player's XP counts it (ft_1_10.AC14): with no wrong key a right answer of its note or interval; with
 * some, half a first right answer for one wrong key, a quarter for two, and so on. The fraction waits in the trainer XP's
 * buffer (`addTrainerXp`). The ear points above lead from step to step; this is the player's XP, whose level is the Ear skill's (ft_1_79).
 */
export function earAnswer(notes: readonly number[], misses: number): ExerciseAnswer {
  if (!Number.isInteger(misses) || misses < 0) throw new RangeError('misses must be a whole number, 0 or more');
  return { how: misses > 0 ? 'missed' : 'right', full: EXERCISE_PAY.full, share: 0.5 ** misses, quickMs: notes.length > 1 ? QUICK_MS.earTwo : QUICK_MS.ear };
}

/** What the notes and intervals of some questions hold (ft_0_10.AC11): each the same. */
export const earWorth = (questions: readonly (readonly number[])[]): ExerciseWorth => Object.fromEntries(questions.map((notes) => [earItem(notes), EXERCISE_PAY.full]));

/** Every question a row can ask. */
export function rowQuestions(row: EarRow): number[][] {
  return row.keys.flatMap((first) => (row.mode === 'single' ? [[first]] : row.keys.filter((k) => k !== first).map((second) => [first, second])));
}

export type EarMode = 'single' | 'two';

/** One row of the ear levels table: the mode and the keys its questions are drawn from. */
export interface EarRow {
  mode: EarMode;
  /** MIDI keys, at least one, all distinct. Two-note questions need at least two. */
  keys: readonly number[];
}

/** Level N reads row N; a level past the table uses the last row. */
export function earRowFor(table: readonly EarRow[], level: number): EarRow {
  if (table.length === 0) throw new RangeError('the ear levels table is empty');
  if (!Number.isInteger(level) || level < 1) throw new RangeError('level must be a whole number, 1 or more');
  return table[Math.min(level, table.length) - 1]!;
}

function checkStep(step: number, tableLength: number): void {
  if (!Number.isInteger(step) || step < 1 || step > tableLength) throw new RangeError('a step is a row of the table, 1 to its length');
}

/**
 * The step (row number, from 1) the questions come from (ft_1_10.AC13): the one the student chose, or with no choice the row
 * reached by points. Points never lock a row: any row can be chosen, up or down.
 */
export function earStepOf(level: number, chosen: number | null, tableLength: number): number {
  if (chosen !== null) {
    checkStep(chosen, tableLength);
    return chosen;
  }
  return Math.min(level, tableLength);
}

/** The choice kept when the student picks `step`: null (follow the points again) for the row reached, else the step. */
export function chooseEarStep(step: number, level: number, tableLength: number): number | null {
  checkStep(step, tableLength);
  return step === earStepOf(level, null, tableLength) ? null : step;
}

function pickFrom(random: Random, keys: readonly number[], avoid: number | undefined): number {
  const allowed = keys.filter((k) => k !== avoid);
  return random.pick(allowed.length > 0 ? allowed : keys);
}

/**
 * The notes of question number `index` (seeded: the same seed and index give the same notes).
 * It never repeats the previous question's first note when the row has another key. Two-note questions are two different keys.
 * With `needs`, a missed note or interval comes back after a few others and the needier ones come more often (ft_1_10.AC21).
 */
export function pickQuestion(seed: string, index: number, row: EarRow, previous: readonly number[] | null, needs?: AskByNeed): number[] {
  if (row.keys.length === 0) throw new RangeError('a row needs at least one key');
  const random = Random.derive(seed, index);
  if (needs) {
    const all = rowQuestions(row);
    if (all.length === 0) throw new RangeError('a two-note row needs at least two keys');
    const others = all.filter(([first]) => first !== previous?.[0]);
    return [...needs.next(random, others.length > 0 ? others : all, earItem)];
  }
  const first = pickFrom(random, row.keys, previous?.[0]);
  if (row.mode === 'single') return [first];
  if (row.keys.length < 2) throw new RangeError('a two-note row needs at least two keys');
  const second = pickFrom(random, row.keys, first);
  return [first, second];
}

export interface EarQuestion {
  /** The notes in the order they must be played. */
  readonly notes: readonly number[];
  /** Index of the note expected next. */
  readonly index: number;
  /** Wrong presses so far, all notes together. */
  readonly misses: number;
  readonly done: boolean;
}

/** A new question; with `given` notes (the first ones) already counted as found (a session's given first note, ft_1_10.AC20). */
export function startQuestion(notes: readonly number[], given = 0): EarQuestion {
  if (notes.length === 0) throw new RangeError('a question needs at least one note');
  if (!Number.isInteger(given) || given < 0 || given >= notes.length) throw new RangeError('given must leave at least one note to find');
  return { notes, index: given, misses: 0, done: false };
}

export type EarVerdict = 'next' | 'done' | 'miss' | 'closed';

export interface EarPressResult {
  verdict: EarVerdict;
  /** Set on a miss: why the key was wrong (classifyWrongNote). */
  reason?: WrongReason;
  /** Set on a miss: whether the key played is higher or lower than the expected note. */
  direction?: 'higher' | 'lower';
  question: EarQuestion;
}

/** Judge one key press against the expected note. A press after the question is done changes nothing. */
export function pressEar(question: EarQuestion, midi: number): EarPressResult {
  if (question.done) return { verdict: 'closed', question };
  const expected = question.notes[question.index]!;
  if (midi !== expected) {
    const { reason, direction } = classifyWrongNote(midi, [expected]);
    return { verdict: 'miss', reason, direction, question: { ...question, misses: question.misses + 1 } };
  }
  const index = question.index + 1;
  const done = index === question.notes.length;
  return { verdict: done ? 'done' : 'next', question: { ...question, index, done } };
}

/**
 * How long a question waits to repeat after its last sound or press: twice its sounding time, in ms.
 * The sounding time is all its notes one after another, `notes` times `seconds`.
 */
export function repeatAfterMs(seconds: number, notes: number): number {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 3) throw new RangeError('duration must be whole seconds, 1 to 3');
  if (!Number.isInteger(notes) || notes < 1) throw new RangeError('a question needs a whole number of notes, 1 or more');
  return notes * seconds * 2 * MS_PER_SECOND;
}

export interface RepeatInput {
  /** Injected clock, ms. */
  now: number;
  /** End of the last sound or the last key press, ms, on the same clock. */
  lastActivityMs: number;
  seconds: number;
  /** Notes in the question. */
  notes: number;
  repeatOn: boolean;
}

/** Repeat is due when it is on and nothing happened for repeatAfterMs. */
export function isRepeatDue(input: RepeatInput): boolean {
  if (!input.repeatOn) return false;
  return input.now - input.lastActivityMs >= repeatAfterMs(input.seconds, input.notes);
}

/** Stars shown after every round (ft_1_10 AC10): all lit on the first try. */
export const EAR_ROUND_STARS = 5;

/** Lit stars for a round: 5 minus the misses, never below 0. Each miss dims one star. */
export function roundStars(misses: number): number {
  if (!Number.isInteger(misses) || misses < 0) throw new RangeError('misses must be a whole number, 0 or more');
  return Math.max(0, EAR_ROUND_STARS - misses);
}

/**
 * How long the answer stays before a key may continue, ms (ft_1_10 AC11). A key pressed twice by accident must not skip the
 * answer, which ties the sound to its name and its note (AC7, AX-0).
 * AX-3 provisional: how long the answer stays at least; chose half a second because it is the shortest that survives a double press.
 */
export const EAR_ANSWER_MIN_MS = 500;

/**
 * After a key continues, the next question sounds this much later, ms (ft_1_10 AC11). Keys pressed before it sounds are not
 * answers, so the key that continued never counts as a miss, and its own sound has faded before the question plays (AX-0).
 * AX-3 provisional: the pause before the next question; chose half a second, the same as the answer's minimum.
 */
export const EAR_NEXT_PAUSE_MS = 500;

export interface EarKeyState {
  /** The question is found and its answer shows. */
  done: boolean;
  /** When the question was found, ms; null while it is open. */
  doneAtMs: number | null;
  /** When the open question starts to sound, ms; keys before it are ignored. */
  soundsAtMs: number;
  /** The interval quiz after a found interval (ft_1_10.AC17): off (none asked), open (waiting for its number) or answered. Absent: off. */
  quiz?: 'off' | 'open' | 'answered';
}

export type EarKeyAction = 'answer' | 'continue' | 'ignore' | 'quiz';

/**
 * What one key press does (ft_1_10 AC11): it answers an open question, continues after a found one, or is ignored. With the
 * interval quiz asked (AC17), an answer key (`answerKey`, a digit 1 to 8) answers the quiz and never continues, before or after
 * the answer; every other key skips the quiz and continues, with no penalty.
 */
export function earKeyAction(state: EarKeyState, now: number, answerKey = false): EarKeyAction {
  if (state.done) {
    const quiz = state.quiz ?? 'off';
    if (answerKey && quiz !== 'off') return quiz === 'open' ? 'quiz' : 'ignore';
    return now - (state.doneAtMs ?? now) >= EAR_ANSWER_MIN_MS ? 'continue' : 'ignore';
  }
  return now < state.soundsAtMs ? 'ignore' : 'answer';
}
