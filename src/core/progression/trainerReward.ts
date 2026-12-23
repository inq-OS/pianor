import { z } from 'zod';
import type { DayString } from '../contracts';
import { evenPercent, MIN_BEAT_TIMES, spreadOf } from '../trainer/evenness.ts';

/**
 * How new or due an item is (ft_0_10 reward signals): drilling an easy item answered right many times today pays little
 * (AX-1). Pure.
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

/** What the player has answered right of one item: how often in all, and on the last day they did, how often that day. */
export const trainerItemSeenSchema = z.object({ n: z.int().positive(), day: z.string().min(1), today: z.int().positive() });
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
 * How a streak trainer pays: the XP of an answer and its item's key in, the whole XP moved out of the buffer out
 * (`ProfileService.streakPay`, which prices the answer by how new or due the item is, ft_0_10.AC11).
 */
export type XpPay = (xp: number, key?: string) => number;
export const flatXpPay: XpPay = (xp) => xp;

/**
 * Scale and triad XP (ft_1_29, slice A): a round pays once, when it ends or is left, for the notes played right, by how
 * hard its chart is (`payScore`: more sharps or flats, more leaps and shifts, a longer chart), by how even the tempo
 * was (`evennessFactor`) and by how new or due the shape is (`familiarity`, a run counts as one answer of the shape).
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

/** The XP of a shape round before its item's familiarity: the chart's `score`, the share of its notes played right, how steady it was. */
export function shapeRunBase(score: number, share: number, steadiness: Steadiness): number {
  return SHAPE_REWARD.perScore * Math.max(0, score) * Math.min(1, Math.max(0, share)) * steadinessShare(steadiness);
}

/** How a shape round pays: its item's key and its XP before familiarity in, the whole XP saved out (`ProfileService.runPay`). */
export type RunPay = (key: string, base: number) => number;
export const flatRunPay: RunPay = (_key, base) => Math.round(base);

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

/** The XP of a shape round: its base by how new or due the item is; 0 or more, a fraction kept for the buffer (`addTrainerXp`). */
export function runItemXp(base: number, seen: TrainerItemSeen | undefined, today: DayString): number {
  return Math.max(0, base * familiarity(seen, today));
}

/** The items with one more right answer of `key` on `today`. */
export function recordTrainerItem(items: TrainerItems, key: string, today: DayString): TrainerItems {
  const seen = items[key];
  const count = seen && seen.day === today ? seen.today + 1 : 1;
  return { ...items, [key]: { n: (seen?.n ?? 0) + 1, day: today, today: count } };
}
