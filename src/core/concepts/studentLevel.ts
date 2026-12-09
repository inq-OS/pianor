/**
 * The student's level on a concept ladder (core_22 rule 13, pillars.md section 5.2 rule 3, program-difficulty 4.8 and slice
 * 1.5): it rises by what was played, never by XP, and is never lowered. For the reading ladder the answers are the practice
 * record's notes (`note:<midi>`, ft_1_51: the note-name trainer and the played pieces). And how a reward weighs an item's
 * demand against the level (`gapFactor`, d356, ft_0_10.AC12). Pure: no DOM, no engine.
 *
 * AX-3 provisional: every number of `LEVEL_RISE` and `GAP_RULE`; the record keeps no clef, so a level that adds a note on
 * the other staff (a MIDI key already met) is passed by the key's answers (TODO(R3) in core_22: the clef in the item key).
 */
import type { PracticeRecord } from '../trainer/noteBook.ts';
import { spelledToMidi, type Ladder } from './ladder.ts';

export const LEVEL_RISE = {
  /** Answers on the level's items (everything it allows), counted from the newest day back. */
  answers: 20,
  /** The share of those on the level's new items. */
  newShare: 1 / 3,
  /** The share right at the first try (AX-1's calibration line). */
  firstTry: 0.9,
  /** Every such level also needs its new items answered on a second day, so it holds overnight. */
  secondDayEvery: 5,
} as const;

/** The MIDI keys a reading level adds (either staff); empty for a level that adds no note (both staves at once). */
function addedKeys(ladder: Ladder, level: number): number[] {
  const at = ladder.levels.find((l) => l.level === level);
  return at && at.rule.kind === 'reading' ? (at.rule.notes ?? []).map(spelledToMidi) : [];
}

/** The MIDI keys a reading level allows: every note of the levels up to it, on either staff. */
export function readingKeys(ladder: Ladder, level: number): Set<number> {
  const keys = new Set<number>();
  for (const at of ladder.levels) if (at.level <= level && at.rule.kind === 'reading') for (const n of at.rule.notes ?? []) keys.add(spelledToMidi(n));
  return keys;
}

/** The reading level a key first needs: the lowest level whose notes hold it, on either staff; null when no level does. */
export function keyDemand(ladder: Ladder, midi: number): number | null {
  for (const at of [...ladder.levels].sort((a, b) => a.level - b.level)) {
    if (at.rule.kind === 'reading' && (at.rule.notes ?? []).some((n) => spelledToMidi(n) === midi)) return at.level;
  }
  return null;
}

/** Asked and right at the first try, over the given keys, on the given days. */
function count(record: PracticeRecord, keys: ReadonlySet<number>, days: ReadonlySet<string>): { asked: number; right: number; days: Set<string> } {
  let asked = 0, right = 0;
  const seen = new Set<string>();
  for (const midi of keys) {
    const stat = record.items[`note:${midi}`];
    if (!stat) continue;
    for (const [day, [n, missed]] of Object.entries(stat.days)) {
      if (!days.has(day) || n === 0) continue;
      asked += n;
      right += Math.max(0, n - missed);
      seen.add(day);
    }
  }
  return { asked, right, days: seen };
}

/** Whether the record passes reading level `level` (rule 3): its latest twenty answers, a third on its new keys, nine in ten right. */
export function passesReading(ladder: Ladder, record: PracticeRecord, level: number): boolean {
  const allowed = readingKeys(ladder, level);
  const added = new Set(addedKeys(ladder, level));
  const allDays = new Set<string>();
  for (const midi of allowed) for (const day of Object.keys(record.items[`note:${midi}`]?.days ?? {})) allDays.add(day);
  // the newest days back until they hold the level's twenty answers
  const window = new Set<string>();
  for (const day of [...allDays].sort().reverse()) {
    window.add(day);
    if (count(record, allowed, window).asked >= LEVEL_RISE.answers) break;
  }
  const all = count(record, allowed, window);
  if (all.asked < LEVEL_RISE.answers || all.right < LEVEL_RISE.firstTry * all.asked) return false;
  if (added.size > 0 && count(record, added, window).asked < LEVEL_RISE.newShare * all.asked) return false;
  if (level % LEVEL_RISE.secondDayEvery === 0) {
    const onDays = count(record, added.size > 0 ? added : allowed, allDays).days;
    if (onDays.size < 2) return false;
  }
  return true;
}

/** The reading level after the record: from `from` up, one level at a time while the next one passes; never lower than `from`. */
export function riseReading(ladder: Ladder, record: PracticeRecord, from: number): number {
  const top = Math.max(0, ...ladder.levels.map((l) => l.level));
  let level = Math.max(0, from);
  while (level < top && passesReading(ladder, record, level + 1)) level += 1;
  return level;
}

export const GAP_RULE = {
  /** Levels below the student's that still pay in full. */
  freeBelow: 5,
  /** Each further this many levels below halves the pay. */
  halveEvery: 5,
  /** The bonus for each level above the student's ... */
  bonusPerLevel: 0.1,
  /** ... up to this many levels. */
  bonusLevels: 10,
} as const;

/**
 * How an item's or a passage's demand on a ladder weighs against the student's level there (d356, ft_0_10.AC12): above it
 * pays a bonus, a tenth more for each level up to ten; far below it pays less, half for each five levels past the first five
 * below. A demand of 0 or none weighs nothing.
 */
export function gapFactor(studentLevel: number, demand: number | null): number {
  if (demand === null || demand <= 0) return 1;
  const gap = demand - studentLevel;
  if (gap > 0) return 1 + GAP_RULE.bonusPerLevel * Math.min(gap, GAP_RULE.bonusLevels);
  const below = -gap - GAP_RULE.freeBelow;
  return below <= 0 ? 1 : 0.5 ** Math.ceil(below / GAP_RULE.halveEvery);
}
