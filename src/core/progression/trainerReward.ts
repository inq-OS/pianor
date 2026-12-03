import { z } from 'zod';
import type { DayString } from '../contracts';

/**
 * Trainer and lesson XP (ft_0_10 reward signals; the maintainer decided trainers and lessons keep paying player XP, scaled
 * by difficulty). A right answer pays `xpPerNote` for each of its notes, times the step's difficulty, times how new or due
 * the item is: drilling an easy item answered right many times today pays little (AX-1). Pure.
 *
 * AX-3 provisional: until core_15 schedules items, an item is new under `newUntil` right answers and due on its first
 * `fullPerDay` right answers of a day; each further right answer that day pays half the one before.
 * TODO(architect, R2) in ft_0_10.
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

/** The items with one more right answer of `key` on `today`. */
export function recordTrainerItem(items: TrainerItems, key: string, today: DayString): TrainerItems {
  const seen = items[key];
  const count = seen && seen.day === today ? seen.today + 1 : 1;
  return { ...items, [key]: { n: (seen?.n ?? 0) + 1, day: today, today: count } };
}
