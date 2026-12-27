/**
 * The student's level on a concept ladder (core_22 rule 13, pillars.md section 5.2 rule 3, program-difficulty 4.8 and slice
 * 1.5): it rises by what was played, never by XP, and is never lowered. The answers are the practice record's items each
 * level adds (`recordItemsOf`, ft_1_51): for reading its notes (`note:<midi>`, the note-name trainer and the played pieces),
 * for the ear ladder the ear trainer's notes and intervals (`ear:60`, `ear:up7`). And how a piece's pay weighs its
 * demand against the level (`gapFactor`, d356, ft_0_10.AC12). Pure: no DOM, no engine.
 *
 * AX-3 provisional: a level of the hands ladder hardly any piece asks is passed over (`seldomAsked`); every number of `LEVEL_RISE` and `GAP_RULE`; the record keeps no clef, so a level that adds a note on
 * the other staff (a MIDI key already met) is passed by the key's answers (TODO(R3) in core_22: the clef in the item key).
 */
import { median } from '../median.ts';
import type { PracticeRecord } from '../trainer/noteBook.ts';
import { recordItemsOf, type Ladder } from './ladder.ts';

export const LEVEL_RISE = {
  /** Answers on the level's items (everything it allows), counted from the newest day back. */
  answers: 40,
  /** Of those, the answers on the level's new items: with seven, a student right on 8 new notes in 10 passed within ten days in 94 of 100 cases, with twenty in 58, and one right on 9 in 10 still in 97. */
  newAnswers: 20,
  /** The share of the answers on the new items right at the first try: known notes never hide misses on the new one. */
  newFirstTry: 0.9,
  /** A level waits until each new item has this many answers of its own (not on the ear ladder), and from as many on the item's latest count alone: the others never hide one never asked or always missed. AX-3 provisional. */
  itemAnswers: 3,
  /** The least share of those right at the first try; under it the level waits. AX-3 provisional. */
  itemFirstTry: 0.5,
  /** Where a level adds several items, each is read by its own latest answers, this many or the fewer there are (not on the ear ladder), so the often asked never speak for the seldom asked. AX-3 provisional. */
  ownAnswers: 10,
  /** The least share of those right at the first try: with fewer than seven, all of them, so a key read clean waits for no more answers. AX-3 provisional. */
  ownFirstTry: 0.85,
  /** The newest days the answers must span: one lucky day never raises a level, the bar is held on two. AX-3 provisional. */
  days: 2,
  /** The share right at the first try (mastery-learning practice puts it at 90 to 95; the grades of the auto-player sweep pick the upper end). */
  firstTry: 0.95,
  /** Every such level also needs its new items answered on a second day, so it holds overnight. */
  secondDayEvery: 5,
  /** A level's new keys are answered in at most this many times the student's own time on the keys two levels below. AX-3 provisional. */
  speedFactor: 1.5,
  /** Speed is judged only from this many times on either side. */
  speedTimes: 7,
} as const;

/** The record's items a level adds; empty for a level that adds none (both staves at once). */
export function addedItems(ladder: Ladder, level: number): string[] {
  const at = ladder.levels.find((l) => l.level === level);
  return at ? recordItemsOf(at.rule) : [];
}

/** The record's items a level allows: every item of the levels up to it. */
export function levelItems(ladder: Ladder, level: number): Set<string> {
  const items = new Set<string>();
  for (const at of ladder.levels) if (at.level <= level) for (const item of recordItemsOf(at.rule)) items.add(item);
  return items;
}

/** The level an item (`note:60`, `ear:up7`) first needs on the ladder: the lowest level that adds it; null when no level does. */
export function itemDemand(ladder: Ladder, item: string): number | null {
  for (const at of [...ladder.levels].sort((a, b) => a.level - b.level)) if (recordItemsOf(at.rule).includes(item)) return at.level;
  return null;
}

/** Asked and right at the first try, over the given items, on the given days (null: every day). */
export function count(record: PracticeRecord, items: ReadonlySet<string>, days: ReadonlySet<string> | null): { asked: number; right: number; days: Set<string> } {
  let asked = 0, right = 0;
  const seen = new Set<string>();
  for (const item of items) {
    const stat = record.items[item];
    if (!stat) continue;
    for (const [day, [n, missed]] of Object.entries(stat.days)) {
      if ((days && !days.has(day)) || n === 0) continue;
      asked += n;
      right += Math.max(0, n - missed);
      seen.add(day);
    }
  }
  return { asked, right, days: seen };
}

/** The item's latest answers, whole days from the newest back until they are `answers` or more, or all there are. */
export function latestAnswers(record: PracticeRecord, item: string, answers: number): { asked: number; right: number } {
  let asked = 0, right = 0;
  for (const [, [n, missed]] of Object.entries(record.items[item]?.days ?? {}).sort(([a], [b]) => (a < b ? 1 : -1))) {
    if (asked >= answers) break;
    asked += n;
    right += Math.max(0, n - missed);
  }
  return { asked, right };
}

/** Whether the item's latest answers (`itemAnswers` of them) are right less than `itemFirstTry` of the time. */
export function mostlyMissed(record: PracticeRecord, item: string): boolean {
  const { asked, right } = latestAnswers(record, item, LEVEL_RISE.itemAnswers);
  return asked >= LEVEL_RISE.itemAnswers && right < LEVEL_RISE.itemFirstTry * asked;
}

/** Whether the item's own latest answers show it read, whatever the level's other new items do. */
export function readByItself(record: PracticeRecord, item: string): boolean {
  const { asked, right } = latestAnswers(record, item, LEVEL_RISE.ownAnswers);
  return asked >= LEVEL_RISE.itemAnswers && right >= LEVEL_RISE.ownFirstTry * asked;
}

/** The record's items a branch grows from (rule 19), among the ladders given: they count toward its answers, as the levels below do. */
export function grownFrom(ladder: Ladder, ladders: readonly Ladder[]): Set<string> {
  return new Set(Object.entries(ladder.branch?.after ?? {}).flatMap(([id, level]) => ladders.filter((l) => l.id === id).flatMap((l) => [...levelItems(l, level)])));
}

/** The kinds a key's times are kept under: the trainer's answers and the time to the key in pieces (ft_1_61 rule 3), never mixed. */
export const TIMED = ['note', 'reach'] as const;

/** The student's usual time on the keys (the median of each key's median, so no key counts more), or null with too few times. */
export function usualTime(record: PracticeRecord, items: ReadonlySet<string>, kind: (typeof TIMED)[number]): number | null {
  const times = [...items].filter((item) => item.startsWith('note:')).map((item) => (record.items[item.replace('note:', `${kind}:`)]?.times ?? []).map(([, ms]) => ms)).filter((t) => t.length > 0);
  return times.reduce((n, t) => n + t.length, 0) < LEVEL_RISE.speedTimes ? null : median(times.map((t) => median(t)!));
}

/** Whether the new keys are read about as fast as the known ones, in the trainer and in pieces; true where too few times tell. */
function fastEnough(record: PracticeRecord, added: ReadonlySet<string>, known: ReadonlySet<string>): boolean {
  return TIMED.every((kind) => {
    const [now, own] = [usualTime(record, added, kind), usualTime(record, known, kind)];
    return now === null || own === null || now <= LEVEL_RISE.speedFactor * own;
  });
}

/**
 * The days a level is judged on (the newest back until they hold its forty answers and twenty of those on its new items), all
 * the days there are, and whether the answers are enough to judge it at all.
 */
export function answerWindow(record: PracticeRecord, allowed: ReadonlySet<string>, added: ReadonlySet<string>): { allDays: Set<string>; window: Set<string>; enough: boolean } {
  const allDays = new Set<string>();
  for (const item of allowed) for (const day of Object.keys(record.items[item]?.days ?? {})) allDays.add(day);
  // clean play of other keys on those days no longer dilutes the new items' share (core_22 rule 14)
  const needNew = added.size > 0 ? LEVEL_RISE.newAnswers : 0;
  const window = new Set<string>();
  let enough = false;
  for (const day of [...allDays].sort().reverse()) {
    window.add(day);
    enough = window.size >= LEVEL_RISE.days && count(record, allowed, window).asked >= LEVEL_RISE.answers && (needNew === 0 || count(record, added, window).asked >= needNew);
    if (enough) break;
  }
  return { allDays, window, enough };
}

/** The items a level's new keys are timed against: those two levels below and on the branches it grew from. */
export function knownItems(ladder: Ladder, level: number, ladders: readonly Ladder[]): Set<string> {
  const added = new Set(addedItems(ladder, level));
  return new Set([...grownFrom(ladder, ladders), ...levelItems(ladder, level - 2)].filter((item) => !added.has(item)));
}

/**
 * Whether the record passes level `level` (rule 14): its latest forty answers over two days, 95 in 100 right, twenty of them
 * on its new items and nine in ten of those right, none of the new items mostly missed and, where there are several, each read by its own latest answers (on the ear ladder one never asked holds nothing back: the ear trainer's own table picks what it asks, not the level), a reading level's new keys without long hesitation. `ladders` holds the branches a branch grows from, whose items count among the forty but are never required.
 */
export function passesLevel(ladder: Ladder, record: PracticeRecord, level: number, ladders: readonly Ladder[] = []): boolean {
  const allowed = new Set([...grownFrom(ladder, ladders), ...levelItems(ladder, level)]);
  const added = new Set(addedItems(ladder, level));
  const { allDays, window, enough } = answerWindow(record, allowed, added);
  const all = count(record, allowed, window);
  if (!enough || all.right < LEVEL_RISE.firstTry * all.asked) return false;
  const fresh = count(record, added, window);
  if (added.size > 0 && fresh.right < LEVEL_RISE.newFirstTry * fresh.asked) return false;
  if ([...added].some((item) => mostlyMissed(record, item))) return false;
  if (ladder.kind !== 'ear' && added.size > 1 && ![...added].every((item) => readByItself(record, item))) return false;
  if (level % LEVEL_RISE.secondDayEvery === 0) {
    const onDays = count(record, added.size > 0 ? added : allowed, allDays).days;
    if (onDays.size < 2) return false;
  }
  return fastEnough(record, added, knownItems(ladder, level, ladders));
}

/**
 * Whether a level of the hands ladder is asked too seldom to be judged: the hands by turns stand in one piece in ten, a few
 * places each. A level that passes by itself has the answers. On every other ladder no level is.
 */
export const seldomAsked = (ladder: Ladder, record: PracticeRecord, level: number): boolean =>
  ladder.kind === 'hands' && count(record, new Set(addedItems(ladder, level)), null).asked < LEVEL_RISE.newAnswers;

/** Whether such a level may be passed over: its few answers are right too, one slip allowed. */
function mayPassOver(ladder: Ladder, record: PracticeRecord, level: number): boolean {
  if (!seldomAsked(ladder, record, level)) return false;
  const { asked, right } = count(record, new Set(addedItems(ladder, level)), null);
  return asked - right <= Math.max(1, (1 - LEVEL_RISE.newFirstTry) * asked) && right >= LEVEL_RISE.itemFirstTry * asked;
}

/**
 * The level after the record: from `from` up, one level at a time while the next one passes; never lower than `from`. On the
 * hands ladder one level hardly any piece asks is passed over where the level after it passes, never two in a row: a right
 * hand alone that plays two notes at once is still a right hand alone.
 */
export function riseLevel(ladder: Ladder, record: PracticeRecord, from: number, ladders: readonly Ladder[] = []): number {
  const top = Math.max(0, ...ladder.levels.map((l) => l.level));
  const passes = (level: number) => level <= top && passesLevel(ladder, record, level, ladders);
  let level = Math.max(0, from);
  for (;;) {
    if (passes(level + 1)) level += 1;
    else if (mayPassOver(ladder, record, level + 1) && passes(level + 2)) level += 2;
    else return level;
  }
}

export const GAP_RULE = {
  /** The bonus for each level above the student's ... */
  bonusPerLevel: 0.1,
  /** ... up to this many levels. */
  bonusLevels: 10,
} as const;

/**
 * How a passage's demand on a ladder weighs against the student's level there (d356, ft_0_10.AC12): above it pays a bonus, a
 * tenth more for each level up to ten; at it or below it weighs nothing.
 */
export function gapFactor(studentLevel: number, demand: number): number {
  return 1 + GAP_RULE.bonusPerLevel * Math.min(GAP_RULE.bonusLevels, Math.max(0, demand - studentLevel));
}
