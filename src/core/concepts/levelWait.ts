/**
 * Why a level waits although the student has answered enough to be judged on it (core_22 rule 23): the one key that holds it
 * back, missed too often or read too slowly, for the note trainer to show as numbers. Pure: no DOM, no engine.
 */
import { median } from '../median.ts';
import type { PracticeRecord } from '../trainer/noteBook.ts';
import type { Ladder } from './ladder.ts';
import { addedItems, answerWindow, count, grownFrom, knownItems, latestAnswers, LEVEL_RISE, levelItems, mostlyMissed, passesLevel, readByItself, TIMED, usualTime } from './studentLevel.ts';

export type LevelWait =
  /** The key's latest answers, right of asked, and how many of so many would do. */
  | { readonly why: 'missed'; readonly item: string; readonly right: number; readonly asked: number; readonly goal: number }
  /** The key's usual time beside the student's own on the keys known before; `pieces`: the times are those of played pieces. */
  | { readonly why: 'slow'; readonly item: string; readonly ms: number; readonly ownMs: number; readonly pieces: boolean };

/** The key read worst by its own latest answers: of those that fall short, or, where the keys fall short `together` of that share, of all with a miss; null with none. */
function worstMissed(record: PracticeRecord, items: ReadonlySet<string>, together: number | null): LevelWait | null {
  const rows = [...items].filter((item) => together !== null || !readByItself(record, item)).map((item) => ({ item, ...latestAnswers(record, item, LEVEL_RISE.ownAnswers) })).filter((r) => r.asked >= LEVEL_RISE.itemAnswers && r.right < r.asked);
  const worst = rows.sort((a, b) => a.right / a.asked - b.right / b.asked)[0];
  return worst ? { why: 'missed', ...worst, goal: Math.max(worst.right + 1, Math.ceil((together ?? LEVEL_RISE.ownFirstTry) * worst.asked)) } : null;
}

/** A new key whose very latest answers are mostly wrong, however many were right before. */
function justMissed(record: PracticeRecord, items: ReadonlySet<string>): LevelWait | null {
  const item = [...items].find((i) => mostlyMissed(record, i));
  if (item === undefined) return null;
  const { asked, right } = latestAnswers(record, item, LEVEL_RISE.itemAnswers);
  return { why: 'missed', item, right, asked, goal: Math.ceil(LEVEL_RISE.itemFirstTry * asked) };
}

/** The slowest of the new keys, where they are too slow for the level. */
function slowest(record: PracticeRecord, added: ReadonlySet<string>, known: ReadonlySet<string>): LevelWait | null {
  for (const kind of TIMED) {
    const [now, own] = [usualTime(record, added, kind), usualTime(record, known, kind)];
    if (now === null || own === null || now <= LEVEL_RISE.speedFactor * own) continue;
    const times = [...added].map((item) => ({ item, ms: median((record.items[item.replace('note:', `${kind}:`)]?.times ?? []).map(([, ms]) => ms)) ?? 0 }));
    const { item, ms } = times.sort((a, b) => b.ms - a.ms)[0]!;
    return { why: 'slow', item, ms, ownMs: own, pieces: kind === 'reach' };
  }
  return null;
}

/**
 * What holds level `level` back: a new key missed too often, else the new key read slowest where speed holds it, else the
 * key missed most. Null when the level passes, when there are too few answers to judge it, and when only
 * more play is missing.
 */
export function levelWait(ladder: Ladder, record: PracticeRecord, level: number, ladders: readonly Ladder[] = []): LevelWait | null {
  const allowed = new Set([...grownFrom(ladder, ladders), ...levelItems(ladder, level)]);
  const added = new Set(addedItems(ladder, level));
  const { window, enough } = answerWindow(record, allowed, added);
  if (level > ladder.levels.length || !enough || passesLevel(ladder, record, level, ladders)) return null;
  const short = (items: ReadonlySet<string>, share: number) => {
    const { asked, right } = count(record, items, window);
    return right < share * asked;
  };
  const newShort = short(added, LEVEL_RISE.newFirstTry);
  // a level's only new key is judged with the level's answers, several each by their own too (rule 14)
  const missed = newShort || added.size > 1 ? worstMissed(record, added, newShort ? LEVEL_RISE.newFirstTry : null) : null;
  return missed ?? justMissed(record, added) ?? slowest(record, added, knownItems(ladder, level, ladders)) ?? (short(allowed, LEVEL_RISE.firstTry) ? worstMissed(record, allowed, LEVEL_RISE.firstTry) : null);
}
