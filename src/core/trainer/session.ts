/**
 * A trainer session and how it compares (ft_0_10 reward signals, "the end of a session"): from entering a trainer to leaving
 * it, the items asked, the first tries, the XP earned, the longest run of right answers in a row and, for scales, how even
 * the tempo was. A finished session is kept as one small record, and the summary compares it with the average of the
 * player's latest sessions in the same trainer. Pure: no DOM, no engine; the clock is the caller's.
 */
import { z } from 'zod';

export const TRAINER_KINDS = ['note', 'ear', 'shape', 'chord'] as const;
export type TrainerKind = (typeof TRAINER_KINDS)[number];

const count = z.int().nonnegative();

/** One finished session as kept on the profile (`trainerSessions`). */
export const trainerSessionSchema = z.object({
  trainer: z.enum(TRAINER_KINDS),
  /** When it ended, as an ISO time. */
  at: z.string().min(1),
  /** How long it lasted, ms. */
  ms: count,
  /** The items asked: those answered right, and the open one when it was missed and left. */
  items: count,
  /** The items answered right on the first try. */
  firstTry: count,
  xp: count,
  /** The most items answered right on the first try in a row. */
  best: count,
  /** How even the tempo was, 0 to 100, averaged over the session's rounds; only scales and triads. */
  even: z.int().min(0).max(100).optional(),
});
export type TrainerSessionRecord = z.infer<typeof trainerSessionSchema>;

/** When a finished session began: one that runs past midnight belongs to the day it was opened on. */
export const sessionStart = ({ at, ms }: Pick<TrainerSessionRecord, 'at' | 'ms'>): Date => new Date(Date.parse(at) - ms);

/**
 * AX-3 provisional: fewer items than this are a look at the trainer, not a session: nothing is kept or shown. Of the latest
 * `window` sessions in a trainer, an average needs at least `minPast`; a value within `same` (a share, at least 1 point)
 * of the average is neither up nor down. Held against play as `trainer.summary` (core_24).
 */
export const SESSION_RULES = { minItems: 5, minPast: 2, window: 10, same: 0.05 } as const;

export class TrainerSession {
  private items = 0;
  private firstTries = 0;
  private xp = 0;
  private run = 0;
  /** The run as it stood before the open item's first miss, for a miss that is taken back. */
  private runBefore = 0;
  private bestRun = 0;
  /** The open item was missed: it counts once, whenever it is answered. */
  private itemMissed = false;
  private readonly evens: number[] = [];

  constructor(readonly trainer: TrainerKind, private readonly startMs: number) {}

  /** A wrong answer to the open item: it is no longer a first try, and the run ends. */
  miss(): void {
    if (!this.itemMissed) {
      this.items += 1;
      this.runBefore = this.run;
    }
    this.itemMissed = true;
    this.run = 0;
  }

  /** The open item was answered right, and paid `xp`. `firstTry` overrides what the misses say: a wrong key pressed together with the right one is taken back, and the run goes on. */
  right(xp: number, firstTry = !this.itemMissed): void {
    if (!this.itemMissed) this.items += 1;
    else if (firstTry) this.run = this.runBefore;
    this.itemMissed = false;
    this.xp += Math.max(0, Math.round(xp));
    if (firstTry) {
      this.firstTries += 1;
      this.run += 1;
      this.bestRun = Math.max(this.bestRun, this.run);
    } else this.run = 0;
  }

  /** XP paid that no item answers for (a scale round's, paid when it ends). */
  pay(xp: number): void {
    this.xp += Math.max(0, Math.round(xp));
  }

  /** A new round or question starts: the item left open stays counted, and the next one is not missed yet. */
  nextItem(): void {
    this.itemMissed = false;
  }

  /** How even a round's tempo was, whole percent (null: none measured). */
  even(percent: number | null): void {
    if (percent !== null) this.evens.push(percent);
  }

  /** The session so far as a record, or null when it is under `minItems`. */
  record(at: string, nowMs: number): TrainerSessionRecord | null {
    if (this.items < SESSION_RULES.minItems) return null;
    const even = this.evens.length > 0 ? Math.round(this.evens.reduce((a, b) => a + b, 0) / this.evens.length) : undefined;
    return {
      trainer: this.trainer, at, ms: Math.max(0, Math.round(nowMs - this.startMs)), items: this.items, firstTry: this.firstTries, xp: this.xp, best: this.bestRun,
      ...(even !== undefined ? { even } : {}),
    };
  }
}

export type Trend = 'up' | 'down' | 'same';

/** A value of the session against the average of the player's latest sessions. */
export interface Against {
  value: number;
  average: number;
  trend: Trend;
}

export interface SessionSummary {
  record: TrainerSessionRecord;
  /** The first-try share of the items, whole percent. */
  accuracy: number;
  /** Null until the player has `minPast` earlier sessions in this trainer. */
  against: { accuracy: Against; best: Against; even?: Against } | null;
}

/** The first-try share of a record, whole percent. */
export function accuracyOf(record: TrainerSessionRecord): number {
  return record.items === 0 ? 0 : Math.round((100 * record.firstTry) / record.items);
}

function compare(value: number, past: readonly number[]): Against {
  const average = Math.round(past.reduce((a, b) => a + b, 0) / past.length);
  const room = Math.max(1, SESSION_RULES.same * average);
  const trend: Trend = value > average + room ? 'up' : value < average - room ? 'down' : 'same';
  return { value, average, trend };
}

/**
 * The summary of a finished session: against the average of the same trainer's latest earlier sessions (the session itself left
 * out). The XP is not compared: an exercise pays less the more of it is known (ft_0_10.AC11), so less is no worse a session.
 */
export function summarise(record: TrainerSessionRecord, earlier: readonly TrainerSessionRecord[]): SessionSummary {
  const past = earlier.filter((s) => s.trainer === record.trainer).slice(-SESSION_RULES.window);
  const accuracy = accuracyOf(record);
  if (past.length < SESSION_RULES.minPast) return { record, accuracy, against: null };
  const evens = past.flatMap((s) => (s.even === undefined ? [] : [s.even]));
  return {
    record,
    accuracy,
    against: {
      accuracy: compare(accuracy, past.map(accuracyOf)),
      best: compare(record.best, past.map((s) => s.best)),
      ...(record.even !== undefined && evens.length >= SESSION_RULES.minPast ? { even: compare(record.even, evens) } : {}),
    },
  };
}
