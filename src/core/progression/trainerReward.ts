import { z } from 'zod';
import type { DayString } from '../contracts';
import { evenPercent, MIN_BEAT_TIMES, spreadOf } from '../trainer/evenness.ts';

/**
 * What the trainers pay (ft_0_10 reward signals). An exercise's item (a note name, a chord, a scale) holds a fixed amount of XP
 * and pays only for doing better than before (`exerciseXp`). A piece, a tug or a line of a lesson pays by how new or due it is:
 * played many times today it pays little (`familiarity`, AX-1). Pure.
 *
 * AX-3 provisional: until core_15 schedules items, an item is new under `newUntil` right answers and due on its first
 * `fullPerDay` right answers of a day; each further right answer that day pays half the one before.
 * TODO(R2) in ft_0_10.
 */
export const TRAINER_REWARD = {
  /** An item answered right fewer times than this is new: full XP. */
  newUntil: 3,
  /** A known item's first right answers of a day pay in full (it is due). */
  fullPerDay: 2,
} as const;

/**
 * What the player has answered right of one item: how often in all, and on the last day they did, how often that day. `paid`
 * is the XP an exercise's item has paid of what it holds; optional, no version bump (d069): absent reads as nothing yet.
 */
export const trainerItemSeenSchema = z.object({ n: z.int().positive(), day: z.string().min(1), today: z.int().positive(), paid: z.number().min(0).optional() });
export type TrainerItemSeen = z.infer<typeof trainerItemSeenSchema>;
/** By item key: `note:60`, `chord:<id>`, `shape:<key>`, `lesson:<id>`. */
export type TrainerItems = Readonly<Record<string, TrainerItemSeen>>;

/**
 * Streak XP (the note-name and ear trainers, ft_0_17 and ft_1_10): the first right answer pays 1 XP, each next one in a row
 * one more, up to `max`; a wrong answer ends the run, and the next right one pays 1 again. Drilling pays by how long the
 * student keeps reading right, not by how easy the step is (AX-1: more correct answers for the same reward, never a
 * punishment: XP earned stays).
 */
export const STREAK_REWARD = { first: 1, max: 10 } as const;

/** The XP of the right answer that is number `streak` (1 is the first) in a row of right answers. */
export function streakXp(streak: number): number {
  return Math.min(STREAK_REWARD.max, Math.max(STREAK_REWARD.first, Math.floor(streak)));
}

/** The right answer at place `streak` in a run: its item may have paid that much in all, and holds the top of a run. */
export function streakAnswer(streak: number): ExerciseAnswer {
  const xp = streakXp(streak);
  return { xp, upTo: xp, full: STREAK_REWARD.max };
}

/**
 * The XP of an answer found after `misses` wrong tries, where the trainer does not show the answer on a miss (the ear
 * trainer): the first right answer's XP halved for each wrong try, so four questions each found on the third try make 1 XP
 * (the maintainer's rule). A run of right answers starts again after it. AX-1: more right answers for the same reward, and
 * never less than nothing.
 */
export function missedXp(misses: number): number {
  return STREAK_REWARD.first * 0.5 ** Math.max(0, misses);
}

/**
 * AX-3 provisional: how an exercise's item pays out what it holds, held against play as `xp.full` (core_24).
 */
export const EXERCISE_PAY = {
  /** The first right answer of a day pays at least this share of what the item holds, until nothing is left: who keeps making mistakes gets on too, a little each day. */
  daily: 0.1,
  /** The first right answer after this many days without one pays this share of what the item has paid, again: coming back is worth something. */
  breaks: [{ days: 60, share: 0.3 }, { days: 14, share: 0.1 }],
} as const;

/** A right answer to an exercise's item (a note name, an ear question, a chord, a scale). */
export interface ExerciseAnswer {
  /** The XP it is worth by itself, before what its item has paid already. */
  readonly xp: number;
  /** What the item may have paid in all once it is answered this well: the place in the run of right answers, or how even the scale was. */
  readonly upTo: number;
  /** What the item holds: its pay in all, when answered as well as can be. */
  readonly full: number;
}

const DAY_MS = 86_400_000;

/**
 * What a right answer pays (ft_0_10.AC11): up to what an answer this good is worth, less what its item has paid already. So
 * the same thing practised without getting better soon pays little, who knows it takes all it holds in a few answers, and
 * answering badly first gains nothing. A mistake pays nothing, costs nothing and refills nothing. The day's first right answer
 * pays a little until the item is empty, and after a break of weeks a little again. `paid` is what the item has paid after it.
 */
export function exerciseXp(seen: TrainerItemSeen | undefined, { xp, upTo, full }: ExerciseAnswer, today: DayString): { xp: number; paid: number } {
  const had = seen?.paid ?? 0;
  const fresh = Math.max(0, Math.min(xp, full - had, Math.max(upTo - had, seen?.day === today ? 0 : EXERCISE_PAY.daily * full)));
  const away = seen ? (Date.parse(today) - Date.parse(seen.day)) / DAY_MS : 0;
  // an answer found after wrong keys is worth less than 1 XP: it pays that part of it
  const back = (EXERCISE_PAY.breaks.find(({ days }) => away >= days)?.share ?? 0) * Math.min(had, full) * Math.min(1, xp);
  return { xp: Math.max(fresh, back), paid: Math.round((had + fresh) * 1e6) / 1e6 };
}

/** The items with a right answer to an exercise's item on `today`, `paid` what it has paid in all. */
export function recordExercise(items: TrainerItems, key: string, paid: number, today: DayString): TrainerItems {
  const next = recordTrainerItem(items, key, today);
  return { ...next, [key]: { ...next[key]!, paid } };
}

/** What each item of an exercise's step holds, by item key. */
export type ExerciseWorth = Readonly<Record<string, number>>;

/** What the items of a step have paid of all they hold, in whole XP: the bar on the trainer's screen. */
export interface ExercisePot {
  readonly paid: number;
  readonly full: number;
}

export function exercisePot(items: TrainerItems, worth: ExerciseWorth): ExercisePot {
  const all = Object.entries(worth);
  const full = Math.round(all.reduce((sum, [, holds]) => sum + holds, 0));
  const paid = all.reduce((sum, [key, holds]) => sum + Math.min(holds, items[key]?.paid ?? 0), 0);
  return { paid: Math.min(full, Math.floor(paid + 1e-6)), full };
}

/**
 * How an exercise pays a right answer: its item's key and the answer in, the whole XP moved out of the buffer out
 * (`ProfileService.exercisePay`). `flatExercisePay` pays each answer as if it were the first.
 */
export type ExercisePay = (key: string, answer: ExerciseAnswer) => number;
export const flatExercisePay: ExercisePay = (_key, { xp }) => Math.round(xp);

/**
 * Scale and triad XP (ft_1_29, slice A): a round pays once, when it ends or is left, for the notes played right, by how
 * hard its chart is (`payScore`: more sharps or flats, more leaps and shifts, a longer chart), by how even the tempo
 * was (`evennessFactor`), and only for more than its shape has paid before (`exerciseXp`).
 * AX-3 provisional: `perScore` is chosen so a clean, even C major scale pays about 10 XP (a tenth of player level 2) and the
 * hardest scale about 25; `evenFine`, `evenWorst`, `evenFloor` are the spread of the beat-to-beat time (its standard
 * deviation over its mean) that still pays in full, that pays the least, and the share paid then (never 0: no punishment);
 * `stopShare` is what is left of the pay after a stop (`steadinessOf`).
 * TODO(R2) in ft_1_29.
 */
export const SHAPE_REWARD = { perScore: 3, evenFine: 0.1, evenWorst: 0.5, evenFloor: 0.25, stopShare: 0.9 } as const;

/** The share of a round's XP that its tempo earns: 1 for an even tempo, down to `evenFloor`; 1 when no tempo was measured (null). */
export function evennessFactor(spread: number | null): number {
  if (spread === null) return 1;
  const { evenFine, evenWorst, evenFloor } = SHAPE_REWARD;
  if (spread <= evenFine) return 1;
  if (spread >= evenWorst) return evenFloor;
  return 1 - ((1 - evenFloor) * (spread - evenFine)) / (evenWorst - evenFine);
}

/** How a play kept time: the spread of its beat with the stops left out, and the stops. */
export interface Steadiness {
  spread: number | null;
  stops: number;
}

/** The share of its XP that a play's steadiness earns: `evennessFactor` of the playing, times `stopShare` for each stop, never under `evenFloor`. */
export function steadinessShare({ spread, stops }: Steadiness): number {
  const even = evennessFactor(spread);
  return Math.max(SHAPE_REWARD.evenFloor, even * SHAPE_REWARD.stopShare ** stops);
}

/**
 * How steady some beat times are (ft_0_10.AC9, the maintainer's rule: one stop costs a small share, unevenness all through
 * most). A long time is either part of an uneven beat or a stop, whichever costs the student less: a spread alone is decided
 * by its one longest time, so a single stop in a clean piece would pay as little as a beat never found.
 */
export function steadinessOf(times: readonly number[]): Steadiness {
  const sorted = [...times].sort((a, b) => a - b);
  let best: Steadiness = { spread: spreadOf(sorted), stops: 0 };
  for (let stops = 1; sorted.length - stops >= MIN_BEAT_TIMES && steadinessShare({ spread: 0, stops }) > steadinessShare(best); stops++) {
    const without = { spread: spreadOf(sorted.slice(0, -stops)), stops };
    if (steadinessShare(without) > steadinessShare(best)) best = without;
  }
  return best;
}

/**
 * How even some beat times are as the whole percent the student sees: the spread's (`evenPercent`), a stop left out for
 * `stopShare` of it where that shows more, as the pay leaves it out (`steadinessOf`), so a longer stop never shows less. Null
 * with too few times to tell; a triad's three are too few to tell a stop from an uneven beat.
 */
export function steadyPercent(times: readonly number[]): number | null {
  const sorted = [...times].sort((a, b) => a - b);
  let best = evenPercent(spreadOf(sorted));
  for (let stops = 1; best !== null && sorted.length - stops >= MIN_BEAT_TIMES; stops++) {
    best = Math.max(best, Math.round(evenPercent(spreadOf(sorted.slice(0, -stops)))! * SHAPE_REWARD.stopShare ** stops));
  }
  return best;
}

/** What a shape round is worth, before what its shape has paid already: the chart's `score`, the share of its notes played right, how steady it was. */
export function shapeRunBase(score: number, share: number, steadiness: Steadiness): number {
  return SHAPE_REWARD.perScore * Math.max(0, score) * Math.min(1, Math.max(0, share)) * steadinessShare(steadiness);
}

/** A shape round as an exercise's answer: it is worth its base, and the shape holds what a clean, even round of its chart is worth. */
export const shapeAnswer = (score: number, share: number, steadiness: Steadiness): ExerciseAnswer => {
  const base = shapeRunBase(score, share, steadiness);
  return { xp: base, upTo: base, full: shapeFull(score) };
};

/** What a shape holds: a clean, even round of a chart of this score. */
export const shapeFull = (score: number): number => shapeRunBase(score, 1, { spread: 0, stops: 0 });

/**
 * 1 for a new item, and for a known one's first `fullPerDay` right answers of a day (due); each further right answer that
 * day pays half the one before. The answers that made an item known count towards its first day.
 */
export function familiarity(seen: TrainerItemSeen | undefined, today: DayString): number {
  if (seen === undefined || isNewItem(seen)) return 1;
  const answeredToday = seen.day === today ? seen.today : 0;
  return againToday(answeredToday);
}

/** The share a due item pays after `answered` right answers today: all of it `fullPerDay` times, then half the time before. */
export const againToday = (answered: number): number => 0.5 ** Math.max(0, answered - TRAINER_REWARD.fullPerDay + 1);

/** Whether an item is new: answered right fewer times than `newUntil`. */
export function isNewItem(seen: TrainerItemSeen | undefined): boolean {
  return seen === undefined || seen.n < TRAINER_REWARD.newUntil;
}

/** The items with one more right answer of `key` on `today`. */
export function recordTrainerItem(items: TrainerItems, key: string, today: DayString): TrainerItems {
  const seen = items[key];
  const count = seen && seen.day === today ? seen.today + 1 : 1;
  return { ...items, [key]: { n: (seen?.n ?? 0) + 1, day: today, today: count } };
}
