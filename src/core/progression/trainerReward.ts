import { z } from 'zod';
import type { DayString } from '../contracts';

/**
 * Trainer and lesson XP (ft_0_10 reward signals; the maintainer decided trainers and lessons keep paying player XP, scaled
 * by difficulty). A right answer pays `xpPerNote` for each of its notes, times the step's difficulty, times how new or due
 * the item is: drilling an easy item answered right many times today pays little (AX-1). Pure.
 *
 * AX-3 provisional: until core_15 schedules items, an item is new under `newUntil` right answers and due on its first
 * `fullPerDay` right answers of a day; each further right answer that day pays half the one before.
 * TODO(R2) in ft_0_10.
 */
export const TRAINER_REWARD = {
  /** XP for one right note of the hardest step, new or due. */
  xpPerNote: 10,
  /** The share the easiest step pays; steps between run evenly up to 1. */
  easiest: 0.3,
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
 * How a trainer round pays a right answer: the item's key and its notes in, the XP out. The game's pay prices the answer by
 * `trainerItemXp` and records it on the player (`ProfileService.trainerPay`); `flatPay` is the hardest step, always new.
 */
export type TrainerPay = (key: string, notes: number) => number;
export const flatPay: TrainerPay = (_key, notes) => notes * TRAINER_REWARD.xpPerNote;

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

/** How a streak trainer pays: the XP of an answer in, the whole XP saved out (`ProfileService.streakPay`). */
export type XpPay = (xp: number) => number;
export const flatXpPay: XpPay = (xp) => xp;

/**
 * Scale and triad XP (ft_1_29, slice A): a round pays once, when it ends or is left, for the notes played right, by how
 * hard its chart is (core_08's score: more sharps or flats, more leaps and shifts, a longer chart), by how even the tempo
 * was (`evennessFactor`) and by how new or due the shape is (`familiarity`, a run counts as one answer of the shape).
 * AX-3 provisional: `perScore` is chosen so a clean, even C major scale pays about 10 XP (a tenth of player level 2) and the
 * hardest scale about 18; `evenFine`, `evenWorst`, `evenFloor` are the spread of the beat-to-beat time (its standard
 * deviation over its mean) that still pays in full, that pays the least, and the share paid then (never 0: no punishment).
 * TODO(R2) in ft_1_29.
 */
export const SHAPE_REWARD = { perScore: 3, evenFine: 0.1, evenWorst: 0.5, evenFloor: 0.25 } as const;

/** The share of a round's XP that its tempo earns: 1 for an even tempo, down to `evenFloor`; 1 when no tempo was measured (null). */
export function evennessFactor(spread: number | null): number {
  if (spread === null) return 1;
  const { evenFine, evenWorst, evenFloor } = SHAPE_REWARD;
  if (spread <= evenFine) return 1;
  if (spread >= evenWorst) return evenFloor;
  return 1 - ((1 - evenFloor) * (spread - evenFine)) / (evenWorst - evenFine);
}

/** The XP of a shape round before its item's familiarity: the chart's `score`, the share of its notes played right, the tempo's spread. */
export function shapeRunBase(score: number, share: number, spread: number | null): number {
  return SHAPE_REWARD.perScore * Math.max(0, score) * Math.min(1, Math.max(0, share)) * evennessFactor(spread);
}

/** How a shape round pays: its item's key and its XP before familiarity in, the whole XP saved out (`ProfileService.runPay`). */
export type RunPay = (key: string, base: number) => number;
export const flatRunPay: RunPay = (_key, base) => Math.round(base);

/** The difficulty of step `index` of `count`, from `easiest` at the first to 1 at the last. */
export function stepDifficulty(index: number, count: number): number {
  if (count <= 1) return 1;
  const at = Math.min(count - 1, Math.max(0, index));
  return TRAINER_REWARD.easiest + ((1 - TRAINER_REWARD.easiest) * at) / (count - 1);
}

/**
 * 1 for a new item, and for a known one's first `fullPerDay` right answers of a day (due); each further right answer that
 * day pays half the one before. The answers that made an item known count towards its first day.
 */
export function familiarity(seen: TrainerItemSeen | undefined, today: DayString): number {
  if (seen === undefined || seen.n < TRAINER_REWARD.newUntil) return 1;
  const answeredToday = seen.day === today ? seen.today : 0;
  return 0.5 ** Math.max(0, answeredToday - TRAINER_REWARD.fullPerDay + 1);
}

/** The XP of a right answer of `notes` notes, at a step of `difficulty`, for an item seen so: whole XP, 0 or more. */
export function trainerItemXp(notes: number, difficulty: number, seen: TrainerItemSeen | undefined, today: DayString): number {
  return Math.max(0, Math.round(TRAINER_REWARD.xpPerNote * notes * difficulty * familiarity(seen, today)));
}

/** The XP of a shape round: its base by how new or due the item is. */
export function runItemXp(base: number, seen: TrainerItemSeen | undefined, today: DayString): number {
  return Math.max(0, Math.round(base * familiarity(seen, today)));
}

/** The items with one more right answer of `key` on `today`. */
export function recordTrainerItem(items: TrainerItems, key: string, today: DayString): TrainerItems {
  const seen = items[key];
  const count = seen && seen.day === today ? seen.today + 1 : 1;
  return { ...items, [key]: { n: (seen?.n ?? 0) + 1, day: today, today: count } };
}
