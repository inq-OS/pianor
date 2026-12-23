/**
 * The practice record and its drill, for every kind of item (ft_1_51): notes (`note:65`), chords (`chord:Bb-minor`) and the
 * kinds still to come. Each answer is kept per item and day (rule 1, `keepAnswers`); the items of one kind are ranked by
 * trouble over all days or the last few (rule 2, `itemTrouble`); the worst go into a drill of cards on core_15's FSRS schedule
 * (rule 4), asked as a queue in which a missed item comes back a few items later (rule 5, `nextInDrill`). Every kind reads the
 * same rules, `RECORD_RULES`; `noteDrill.ts` and `chordRecord.ts` give each kind its key. Time is the caller's (ISO strings,
 * ms). Pure: no DOM, no engine.
 */
import { median } from '../median';
import { rateAnswer } from '../recall/recall';
import { newSchedule, nextSchedule, retrievability } from '../recall/fsrs';
import type { DayTime, DrillCard, ItemAnswer, ItemStat, PracticeRecord } from './noteBook';

export type { ItemAnswer, PracticeRecord } from './noteBook';

/** `AX-3 provisional:` every number (ft_1_51 rule 6). */
export const RECORD_RULES = {
  /** The answer times kept per item: its last answers right at once in a trainer, and its last lateness in pieces. */
  timesKept: 9,
  /** The days a record keeps; older days are dropped when the record is written. */
  daysKept: 120,
  /** An item is ranked once it was asked this many times (in the days read). */
  minAsked: 3,
  /** The weight of slowness (how many times the student's median, less one) against the miss share. */
  slowWeight: 0.5,
  /** In played pieces: coming this many ms later than the student's usual counts as slow as twice the usual answer time. */
  lateScaleMs: 500,
  /** Add puts this many of the worst items into the drill. */
  drillAdd: 8,
  /** A drill asks at most this many cards: the due ones first, then the weakest. */
  drillSize: 12,
  /** A missed item comes back after this many other items. */
  returnGap: 3,
  /** A missed item comes back at most this many times in one drill. */
  maxReturns: 3,
  /** The recall FSRS aims at, and the rating's factors: core_15's (`content/curriculum/recall.json`). */
  retention: 0.9,
  rating: { hardAbove: 2, easyBelow: 0.5 },
} as const;

/** The days a record page offers: the last 7, the last 30, or every day kept (null). */
export const RECORD_WINDOWS = [7, 30, null] as const;
export type RecordWindow = (typeof RECORD_WINDOWS)[number];

export const emptyRecord = (): PracticeRecord => ({ items: {}, drill: [] });

/** An item key's kind: `note` for `note:65`. */
export const kindOf = (item: string): string => item.slice(0, item.indexOf(':'));

/** The day `days` before `day` (both `YYYY-MM-DD`). */
export function daysBefore(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
}

/** An item's asks and misses on the days from `since` (every day with null). */
function counted(s: ItemStat, since: string | null): { asked: number; missed: number } {
  let asked = 0;
  let missed = 0;
  for (const [d, [a, m]] of Object.entries(s.days)) {
    if (since !== null && d < since) continue;
    asked += a;
    missed += m;
  }
  return { asked, missed };
}

const within = (list: readonly DayTime[], since: string | null): number[] => list.filter(([d]) => since === null || d >= since).map(([, ms]) => ms);
const statsOf = (record: PracticeRecord, kind: string): [string, ItemStat][] => Object.entries(record.items).filter(([key]) => kindOf(key) === kind);
const medianOf = (values: readonly (number | null)[]): number | null => median(values.filter((m): m is number => m !== null));

/** The student's own answer time for a kind in a trainer: the median of its items' medians; null before any was answered right at once. */
export function kindMedian(record: PracticeRecord, kind: string, since: string | null = null): number | null {
  return medianOf(statsOf(record, kind).map(([, s]) => median(within(s.times, since))));
}

const cardsOf = (record: PracticeRecord, kind: string): DrillCard[] => record.drill.filter((c) => kindOf(c.item) === kind);

/** Whether `iso`'s day is on or before `now`'s day. */
const dueBy = (iso: string, now: string, dayOf: (iso: string) => string) => dayOf(iso) <= dayOf(now);

/**
 * The answers added to the record on `at`'s day (rule 1); days older than `daysKept` are dropped. With `drill`, each drill
 * card's first answer here is its review when the card is due on `at`'s day and was not reviewed that day (rule 4,
 * ft_1_51.AC5), rated by core_15 rule 3 against the student's median for the card's kind.
 */
export function keepAnswers(record: PracticeRecord, answers: readonly ItemAnswer[], at: string, dayOf: (iso: string) => string, options: { drill?: boolean } = {}): PracticeRecord {
  if (answers.length === 0) return record;
  const today = dayOf(at);
  const oldest = daysBefore(today, RECORD_RULES.daysKept);
  const kinds = new Set(record.drill.map((c) => kindOf(c.item)));
  const before = new Map([...kinds].map((k) => [k, kindMedian(record, k)]));
  const items: Record<string, ItemStat> = {};
  // every item's old days dropped, so the record stays small
  for (const [key, s] of Object.entries(record.items)) {
    const days = Object.fromEntries(Object.entries(s.days).filter(([d]) => d >= oldest));
    const cold = Object.fromEntries(Object.entries(s.cold ?? {}).filter(([d]) => d >= oldest));
    if (Object.keys(days).length > 0) items[key] = { days, times: s.times.filter(([d]) => d >= oldest), lates: s.lates.filter(([d]) => d >= oldest), ...(Object.keys(cold).length > 0 ? { cold } : {}) };
  }
  for (const a of answers) {
    const s = items[a.item] ?? { days: {}, times: [], lates: [] };
    const [asked, missed] = s.days[today] ?? [0, 0];
    // the first answer of the day is the cold one: nothing of today's practice helped it
    const cold = asked === 0 ? { ...s.cold, [today]: [a.firstTry ? 1 : 0, a.firstTry ? (a.latencyMs ?? null) : null] as const } : s.cold;
    items[a.item] = {
      days: { ...s.days, [today]: [asked + 1, missed + (a.firstTry ? 0 : 1)] },
      times: a.firstTry && a.latencyMs !== undefined ? [...s.times, [today, a.latencyMs] as const].slice(-RECORD_RULES.timesKept) : s.times,
      lates: a.firstTry && a.lateMs !== undefined ? [...s.lates, [today, a.lateMs] as const].slice(-RECORD_RULES.timesKept) : s.lates,
      ...(cold ? { cold } : {}),
    };
  }
  let drill = record.drill;
  if (options.drill) {
    const firsts = new Map<string, ItemAnswer>();
    for (const a of answers) if (!firsts.has(a.item)) firsts.set(a.item, a);
    drill = drill.map((card) => {
      const a = firsts.get(card.item);
      if (!a || !dueBy(card.fsrs.due, at, dayOf) || (card.fsrs.last !== undefined && dayOf(card.fsrs.last) === today)) return card;
      const own = a.latencyMs === undefined ? null : before.get(kindOf(card.item)) ?? null;
      const rating = rateAnswer({ firstTry: a.firstTry, hint: false, latencyMs: a.latencyMs ?? 0 }, own, RECORD_RULES.rating);
      return { ...card, fsrs: nextSchedule(card.fsrs, rating, at, RECORD_RULES.retention) };
    });
  }
  return { items, drill };
}

/** One line of a record page: an item's record in the days read, and its trouble (null: asked too few times to rank). */
export interface ItemRow {
  readonly item: string;
  readonly asked: number;
  readonly missed: number;
  readonly missShare: number;
  /** The median answer time in a trainer (ms); null with none. */
  readonly medianMs: number | null;
  /** The median lateness in played pieces (ms); null with none. */
  readonly lateMs: number | null;
  readonly trouble: number | null;
}

/**
 * Every item of `kind` asked on the days from `since` (every day kept with null), worst first (rule 2, ft_1_51.AC2): the
 * ranked ones by trouble, the miss share plus `slowWeight` times its slowness: in a trainer how many times the student's
 * median answer time for the kind, less one; in played pieces how much later than the student's median lateness, in
 * `lateScaleMs`; the larger of the two. An item never right at once counts as twice as slow. Then the unranked by asks.
 * Ties by `order` (the item key's own order when left out), low first.
 */
export function itemTrouble(record: PracticeRecord, kind: string, since: string | null = null, order: (a: string, b: string) => number = (a, b) => (a < b ? -1 : a > b ? 1 : 0)): ItemRow[] {
  const stats = statsOf(record, kind);
  const own = kindMedian(record, kind, since);
  const ownLate = medianOf(stats.map(([, s]) => median(within(s.lates, since)))) ?? 0;
  const rows = stats.flatMap(([item, s]): ItemRow[] => {
    const { asked, missed } = counted(s, since);
    if (asked === 0) return [];
    const m = median(within(s.times, since));
    const late = median(within(s.lates, since));
    const missShare = missed / asked;
    const trainerSlow = m === null || own === null || own === 0 ? 0 : m / own - 1;
    const pieceSlow = late === null ? 0 : (late - ownLate) / RECORD_RULES.lateScaleMs;
    const slow = missed === asked ? 1 : Math.max(0, trainerSlow, pieceSlow);
    const trouble = asked < RECORD_RULES.minAsked ? null : missShare + RECORD_RULES.slowWeight * slow;
    return [{ item, asked, missed, missShare, medianMs: m, lateMs: late, trouble }];
  });
  return rows.sort((a, b) => {
    if (a.trouble !== null && b.trouble !== null) return b.trouble - a.trouble || order(a.item, b.item);
    if (a.trouble !== null) return -1;
    if (b.trouble !== null) return 1;
    return b.asked - a.asked || order(a.item, b.item);
  });
}

/** The `count` worst items of `kind` with some trouble, on the days from `since`, that are not in the drill yet: what Add puts in (rule 3). */
export function worstItems(record: PracticeRecord, kind: string, count: number = RECORD_RULES.drillAdd, since: string | null = null, order?: (a: string, b: string) => number): string[] {
  const held = new Set(record.drill.map((c) => c.item));
  return itemTrouble(record, kind, since, order).filter((r) => r.trouble !== null && r.trouble > 0 && !held.has(r.item)).slice(0, count).map((r) => r.item);
}

/** The items added to the drill, each first due at `at`; an item held already keeps its schedule (ft_1_51.AC3). */
export function addItems(record: PracticeRecord, items: readonly string[], at: string): PracticeRecord {
  const held = new Set(record.drill.map((c) => c.item));
  const added = [...new Set(items)].filter((i) => !held.has(i)).map((item): DrillCard => ({ item, fsrs: newSchedule(at) }));
  return added.length === 0 ? record : { ...record, drill: [...record.drill, ...added] };
}

/** Every card of `kind` out of the drill; the record and other kinds' cards stay (ft_1_51.AC3). */
export function emptyKind(record: PracticeRecord, kind: string): PracticeRecord {
  return { ...record, drill: record.drill.filter((c) => kindOf(c.item) !== kind) };
}

/** The drill's items of `kind`, in the order they were added. */
export function drillItems(record: PracticeRecord, kind: string): string[] {
  return cardsOf(record, kind).map((c) => c.item);
}

/** How many of the drill's cards of `kind` are due on `now`'s day. */
export function dueCount(record: PracticeRecord, kind: string, now: string, dayOf: (iso: string) => string): number {
  return cardsOf(record, kind).filter((c) => dueBy(c.fsrs.due, now, dayOf)).length;
}

/**
 * A new drill of `kind` (rule 5, ft_1_51.AC4): its due cards, most overdue first, then the cards with the weakest recall,
 * up to `drillSize`. Empty when the drill holds none of the kind.
 */
export function createQueue(record: PracticeRecord, kind: string, now: string, dayOf: (iso: string) => string): DrillQueue<string> {
  const cards = cardsOf(record, kind);
  const due = cards.filter((c) => dueBy(c.fsrs.due, now, dayOf)).sort((a, b) => Date.parse(a.fsrs.due) - Date.parse(b.fsrs.due));
  const rest = cards.filter((c) => !dueBy(c.fsrs.due, now, dayOf)).sort((a, b) => retrievability(a.fsrs, now) - retrievability(b.fsrs, now));
  return { queue: [...due, ...rest].slice(0, RECORD_RULES.drillSize).map((c) => c.item), returns: {} };
}

/** A drill being played: the items still to answer, the head shown now, and how often each missed item came back. */
export interface DrillQueue<T extends string | number = number> {
  readonly queue: readonly T[];
  readonly returns: Readonly<Record<string, number>>;
}

/** The drill after its head was answered: right at once, it leaves; missed, it comes back `returnGap` items later, at most `maxReturns` times. */
export function nextInDrill<T extends string | number>(drill: DrillQueue<T>, firstTry: boolean): DrillQueue<T> {
  const [head, ...rest] = drill.queue;
  if (head === undefined) return drill;
  const back = drill.returns[String(head)] ?? 0;
  if (firstTry || back >= RECORD_RULES.maxReturns) return { ...drill, queue: rest };
  const at = Math.min(RECORD_RULES.returnGap, rest.length);
  return { queue: [...rest.slice(0, at), head, ...rest.slice(at)], returns: { ...drill.returns, [String(head)]: back + 1 } };
}

/**
 * The answers of a trainer's round for any kind (ft_1_51.AC1): an item shown, a wrong press (one miss per showing), the item
 * answered (its time from the showing when no press was wrong). An item shown and never answered keeps its miss, if any. Never saved.
 */
export class ItemTally {
  private shown: { item: string; atMs: number; missed: boolean; also: readonly string[] } | null = null;
  private answers: ItemAnswer[] = [];

  /** `also` are more items the same answer counts for (the same interval from one first note, ft_1_10.AC19). */
  show(item: string, atMs: number, also: readonly string[] = []): void {
    this.shown = { item, atMs, missed: false, also };
  }

  /** How long the shown item has been waiting (ms), for its pay (ft_0_10.AC11); null with none shown. */
  waited(atMs: number): number | null {
    return this.shown && atMs - this.shown.atMs;
  }

  miss(): void {
    const s = this.shown;
    if (!s || s.missed) return;
    s.missed = true;
    for (const item of [s.item, ...s.also]) this.answers.push({ item, firstTry: false });
  }

  /** Nothing is shown any more (a round of something the record does not keep): later presses are no one's. */
  hide(): void {
    this.shown = null;
  }

  right(atMs: number): void {
    const s = this.shown;
    if (!s) return;
    if (!s.missed) for (const item of [s.item, ...s.also]) this.answers.push({ item, firstTry: true, latencyMs: Math.max(0, Math.round(atMs - s.atMs)) });
    this.shown = null;
  }

  /** The answers so far, taken out (each kept once). */
  take(): ItemAnswer[] {
    const taken = this.answers;
    this.answers = [];
    return taken;
  }
}
