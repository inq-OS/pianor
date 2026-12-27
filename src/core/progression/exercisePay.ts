import type { DayString } from '../contracts';
import type { ItemStat, PracticeRecord } from '../trainer/noteBook.ts';
import { recordTrainerItem, type TrainerItems, type TrainerItemSeen } from './trainerReward.ts';

/**
 * How an exercise pays (ft_0_10.AC11). Each item (a note name, an ear question, a chord, a scale) holds a fixed amount of XP and
 * pays it out as the student shows they know it, then it is used up: every answer is worth a share of what the item holds
 * (`ExerciseSitting.answer`), and pays only what that adds to the best before (`exerciseXp`). A mistake pays nothing, costs
 * nothing and refills nothing. Whether the student knows an item is read from the practice record (ft_1_51), so the game keeps
 * one account of it. Pure.
 *
 * `AX-3 provisional:` every number, held against play as `xp.trainers` and `xp.quick` (core_24).
 */
export const EXERCISE_PAY = {
  /** What a note name and an ear question hold; a chord holds as many times its own XP. */
  full: 10,
  /** What a step of a tune trainer holds (transposing, endings, major or minor, a steady beat): its first counted row pays about what its rounds paid by their notes. */
  step: 20,
  /** The share paid out by the item's own run of right answers: none, one, two, three. */
  run: [0, 0.1, 0.2, 0.4],
  /** The share added by each later day in a row whose first answer to the item was right: what is learned has to stay. */
  day: 0.2,
  days: 3,
  /** Right and quick this many times with never a miss pays all: who knows it is soon done. */
  quick: 3,
  /** After a miss it takes this many right and quick in a row. */
  quickAfterMiss: 6,
  /** A round with no answer time (a scale, a touch) is quick when it is worth this share or more: clean and even. */
  quickShare: 0.95,
  /** The first right answer after this many days without one pays this share of what the item has paid, again. */
  breaks: [{ days: 60, share: 0.3 }, { days: 14, share: 0.1 }],
} as const;

/** The answer times under which a right answer is quick (ms): a note read, a note or two heard (from the last one's sound), a chord played. */
export const QUICK_MS = { note: 2500, ear: 3000, earTwo: 4000, chord: 3000 } as const;

/** An answer to an exercise's item. */
export interface ExerciseAnswer {
  /** Right at the first try, found after a wrong one, or left unfinished with none wrong. */
  readonly how: 'right' | 'missed' | 'left';
  /** The XP the item holds. */
  readonly full: number;
  /** How well it was done, 0 to 1 (how even a scale was, how few wrong keys came first); 1 when left out. */
  readonly share?: number;
  /** Right in less than this many ms is quick; left out where no time is measured (`quickShare`). */
  readonly quickMs?: number;
  /** How many right answers of the item's run it is worth: a whole clean scale three, one with a slip fewer. 1 when left out. */
  readonly counts?: number;
  /** The answer shows all there is to know of the item (a change of two chords in time): at its best it pays all the item holds. */
  readonly whole?: boolean;
  /** Paid in whole XP: a round of one item says what it paid (`+4 XP`) beside the item's own bar, and the two must agree. */
  readonly inWhole?: boolean;
}

/**
 * A round of a tune trainer as an answer to its step: the tunes change and only carry the step's rule, so the step is the item
 * (`steady:halves`). A round that counts is right; one that does not is worth less with each wrong key. A cleared step asked
 * `again` on a later day comes cold, once, so its one round counts as the row of three that cleared it.
 */
export const stepAnswer = (counted: boolean, wrongKeys: number, again = false): ExerciseAnswer =>
  ({ how: counted ? 'right' : 'missed', full: EXERCISE_PAY.step, counts: again ? EXERCISE_PAY.run.length - 1 : 1, share: counted ? 1 : 0.5 ** Math.max(1, wrongKeys) });
export const stepWorth = (item: string): ExerciseWorth => ({ [item]: EXERCISE_PAY.step });

/**
 * The first of a trainer's cleared steps to ask again today (ft_0_10.AC18): it was last right on an earlier day and still holds
 * XP, which only a later day begun right pays; so one `answered` today, missed too, waits for another day. Null when none is.
 */
export function stepToAskAgain<S extends string>(trainer: string, cleared: readonly S[], items: TrainerItems, today: DayString, answered: (item: string) => boolean): S | null {
  return cleared.find((step) => {
    const item = `${trainer}:${step}`, seen = items[item];
    if (answered(item)) return false;
    return seen?.paid !== undefined && seen.day < today && seen.paid < EXERCISE_PAY.step;
  }) ?? null;
}

/** What the practice record says of an item before today, and of today's first answer to it (null: none yet). */
export interface ExerciseHistory {
  readonly daysRight: number;
  readonly met: boolean;
  readonly today: boolean | null;
  readonly missed: boolean;
}

/** An item's history from the practice record: its first answers on later days than the one it was met on, and any miss. */
export function exerciseHistory(record: PracticeRecord, item: string, today: DayString): ExerciseHistory {
  const stat = record.items[item];
  if (!stat) return { daysRight: 0, met: false, today: null, missed: false };
  const before = Object.keys(stat.days).filter((d) => d < today).sort();
  let daysRight = 0;
  for (let i = before.length - 1; i > 0 && firstRight(stat, before[i]!); i--) daysRight++;
  return { daysRight, met: before.length > 0, today: stat.days[today] ? firstRight(stat, today) : null, missed: Object.values(stat.days).some(([, missed]) => missed > 0) };
}

/** Whether an item's first answer of a day was right; a day kept before first answers were (ft_1_51) by having no miss. */
const firstRight = (stat: ItemStat, day: string): boolean => (stat.cold?.[day] ? stat.cold[day][0] === 1 : stat.days[day]![1] === 0);

interface Asked {
  run: number;
  quick: number;
  missed: boolean;
  /** Later days in a row begun right, today with them. */
  days: number;
}

/** One player's answers to exercises on one day: the runs, which the practice record does not hold. Never saved. */
export class ExerciseSitting {
  private readonly asked = new Map<string, Asked>();

  constructor(readonly day: DayString) {}

  /** Whether the item was answered in this sitting, right or wrong. */
  has(item: string): boolean {
    return this.asked.has(item);
  }

  /**
   * What an answer is worth, as a share of what its item holds: 0 for a wrong one shown or the end of a run, up to 1 for an item
   * known. `ms` is its answer time, null when none was measured. `record` is the practice record, null while it is still read.
   */
  answer(item: string, { how, share = 1, quickMs, counts = 1, whole }: ExerciseAnswer, ms: number | null, record: PracticeRecord | null): number {
    const { run, quick, quickAfterMiss, quickShare, day, days } = EXERCISE_PAY;
    const part = Math.min(1, Math.max(0, share));
    if (whole) return part;
    if (how === 'left') return run[counts]! * part;
    const now = this.asked.get(item) ?? this.first(item, how === 'right', record);
    this.asked.set(item, now);
    if (how === 'missed') {
      Object.assign(now, { run: 0, quick: 0, missed: true });
      return run[counts]! * part;
    }
    now.run = Math.min(run.length - 1, now.run + counts);
    now.quick = (quickMs === undefined ? part >= quickShare : ms !== null && ms < quickMs) ? now.quick + 1 : 0;
    if (now.quick >= (now.missed ? quickAfterMiss : quick)) return 1;
    return part * Math.min(1, run[now.run]! + day * Math.min(days, now.days));
  }

  private first(item: string, right: boolean, record: PracticeRecord | null): Asked {
    // while the record is read nothing is known of the item: no day counts, and the quick way is the longer one
    const past = record ? exerciseHistory(record, item, this.day) : { daysRight: 0, met: false, today: null, missed: true };
    return { run: 0, quick: 0, missed: past.missed, days: past.met && (past.today ?? right) ? past.daysRight + 1 : 0 };
  }
}

const DAY_MS = 86_400_000;

/**
 * What an answer pays (ft_0_10.AC11), given what it is `worth` (a share of what the item holds): what that adds to the best the
 * item has paid for before, so playing worse first never pays more. The first right one after weeks away pays a little again.
 * `paid` is what the item has paid after it.
 */
export function exerciseXp(seen: TrainerItemSeen | undefined, { how, full, inWhole }: ExerciseAnswer, worth: number, today: DayString): { xp: number; paid: number } {
  // paid in parts of an XP before its rounds paid in whole: from the whole number its bar shows, so the rest can be paid
  const had = inWhole ? Math.floor((seen?.paid ?? 0) + 1e-6) : (seen?.paid ?? 0);
  const round = (xp: number) => Math.round(xp * 1e6) / 1e6;
  const whole = (xp: number) => (inWhole ? Math.round(xp) : xp);
  const fresh = whole(Math.max(0, worth * full - had));
  if (how !== 'right') return { xp: fresh, paid: round(had + fresh) };
  const away = seen ? (Date.parse(today) - Date.parse(seen.day)) / DAY_MS : 0;
  const back = whole((EXERCISE_PAY.breaks.find(({ days }) => away >= days)?.share ?? 0) * Math.min(had, full));
  return { xp: Math.max(fresh, back), paid: round(had + fresh) };
}

/** The items after an answer that left `paid` as what `key` has paid in all. Only a right one counts as the item's last day: a miss after weeks away does not use up the pay for coming back. */
export function recordExercise(items: TrainerItems, key: string, { how }: ExerciseAnswer, paid: number, today: DayString): TrainerItems {
  const seen = items[key];
  if (how !== 'right' && seen) return { ...items, [key]: { ...seen, paid } };
  if (how !== 'right' && paid === 0) return items;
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
  const holds = all.reduce((sum, [, one]) => sum + one, 0), full = Math.round(holds);
  const paid = all.reduce((sum, [key, holds]) => sum + Math.min(holds, items[key]?.paid ?? 0), 0);
  // a scale holds a part of an XP: used up is all of it, however its whole number was rounded
  return { paid: paid + 1e-6 >= holds ? full : Math.min(full - 1, Math.floor(paid + 1e-6)), full };
}

/**
 * How an exercise pays an answer, right or wrong: its item's key and the answer in, the whole XP moved out of the buffer out
 * (`ProfileService.exercisePay`). `flatExercisePay` pays each right one as if it were the first.
 */
export type ExercisePay = (key: string, answer: ExerciseAnswer) => number;
export const flatExercisePay: ExercisePay = (_key, { how, full, share = 1, counts = 1, whole }) => (how === 'right' ? Math.round((whole ? 1 : EXERCISE_PAY.run[counts]!) * full * share) : 0);
