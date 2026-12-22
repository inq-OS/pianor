/**
 * When Kiur brings the placing round (ft_1_74 rule 7): once a student plays clean and quick above their levels. A reader meets
 * many new notes within days and plays each right the first time; a beginner is shown a few a week and misses some. Read from
 * the practice record's first meetings, so a tune known by heart later says nothing. Pure.
 */
import { levelItems, readingBranches, type Ladder } from '../concepts';
import { median } from '../median';
import type { PracticeRecord } from '../trainer/noteBook';
import { reachItem } from '../trainer/reachRecord';
import type { Placing } from './found';

export const OFFER_RULES = {
  /** New notes above the student's levels, met within the days below. AX-3 provisional. */
  notes: 8,
  /** ... within this many days. AX-3 provisional. */
  days: 7,
  /** The share of them right the first time they were met, and of all their answers on that day. AX-3 provisional. */
  right: 0.9,
  /** The usual time (ms) to a new key: slower is worked out, not read. AX-3 provisional. */
  quickMs: 1500,
  /**
   * ... judged from this many times on, and nothing is said before: only a key asked by itself is timed, and in a chord a wrong
   * key is laid to one note, so the others look read.
   */
  times: 4,
} as const;

const DAY_MS = 86_400_000;

/** Whether the student meets notes above their levels and reads them, by the newest days in which new ones were met. */
export function readsAbove(record: PracticeRecord, ladders: readonly Ladder[], levels: Readonly<Record<string, number>>): boolean {
  const held = new Set(readingBranches(ladders).flatMap((l) => [...levelItems(l, levels[l.id] ?? 0)]));
  const placed = new Set(readingBranches(ladders).flatMap((l) => [...levelItems(l, l.levels.length)]));
  const met = Object.entries(record.items).flatMap(([item, stat]) => {
    if (!item.startsWith('note:') || held.has(item) || !placed.has(item)) return [];
    const midi = Number(item.slice('note:'.length));
    const day = Object.keys(stat.days).sort()[0];
    if (day === undefined) return [];
    const [asked, missed] = stat.days[day]!;
    const cold = stat.cold?.[day];
    return [{ midi, day: Date.parse(day), asked, missed, atOnce: cold ? cold[0] === 1 : missed === 0, ms: record.items[reachItem(midi)]?.cold?.[day]?.[1] ?? cold?.[1] ?? null }];
  });
  // each side of middle C by itself too: one who reads the treble staff alone is a reader
  return [met, met.filter((m) => m.midi >= MIDDLE_C), met.filter((m) => m.midi <= MIDDLE_C)].some(readAtSight);
}

const MIDDLE_C = 60;

/** Whether the notes first met in the newest days were read: enough of them, right the first time and all that day, and quickly. */
function readAtSight(met: readonly { day: number; asked: number; missed: number; atOnce: boolean; ms: number | null }[]): boolean {
  const newest = Math.max(...met.map((m) => m.day));
  const lately = met.filter((m) => newest - m.day < OFFER_RULES.days * DAY_MS);
  const sum = (of: (m: (typeof met)[number]) => number) => lately.reduce((n, m) => n + of(m), 0);
  if (lately.length < OFFER_RULES.notes || lately.filter((m) => m.atOnce).length < OFFER_RULES.right * lately.length) return false;
  if (sum((m) => m.missed) > (1 - OFFER_RULES.right) * sum((m) => m.asked)) return false;
  const times = lately.flatMap((m) => (m.atOnce && m.ms !== null ? [m.ms] : []));
  return times.length >= OFFER_RULES.times && median(times)! <= OFFER_RULES.quickMs;
}

/**
 * Whether Kiur offers the round on this visit: when the teacher asked for it; else once by himself, when the student reads
 * above their levels, and once more on another day where the first ran out of time with more to find. Never while it waits in
 * the room already, nor when the teacher switched it off.
 */
export function kiurOffers(placing: Placing, today: string, readsMore: () => boolean): boolean {
  if (placing.when === 'never' || placing.waiting) return false;
  if (placing.when === 'next') return true;
  const { last } = placing;
  // one left before its end goes on, also where the teacher's word took its tunes from the room
  if (last) return last.rounds === 0 || (last.more && last.rounds === 1 && last.day < today);
  return readsMore();
}

/** Whether the tunes wait in the room, to be taken from Kiur. */
export const tunesWait = (placing: Placing): boolean => placing.when !== 'never' && placing.waiting === true;
