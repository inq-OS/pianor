/**
 * The note-name trainer on the reading ladder's branches (ft_0_17.AC14, core_22 rules 6 and 19): a round at the student's
 * levels asks every note they have met on any branch and the notes the next level adds, those new ones one time in three
 * (`NEW_KEY_SHARE`), so the answers are what the level-rise rule reads (core_22.AC14). The next level is on the first branch,
 * in teaching order, whose ground is laid (what it grows from is read) and that still adds a note. At the top of every branch
 * it asks every note. Pure. AX-3 provisional: asking the next level's notes from the start (the stretch), the share, and one
 * branch at a time to its top.
 */
import { branchItems, branchOpen, levelItems, readingBranches, type Ladder } from '../concepts';
import type { TrainerRange } from './noteTrainer';

type Levels = Readonly<Record<string, number>>;

const keysOf = (items: ReadonlySet<string>): number[] =>
  [...items].flatMap((item) => (/^note:(\d+)$/u.exec(item) ? [Number(item.slice(5))] : [])).sort((a, b) => a - b);

/** The branch and level the round climbs to: the next one that adds a note not met yet; null at the top of them all. */
export function nextNoteLevel(branches: readonly Ladder[], levels: Levels): { readonly ladder: string; readonly level: number } | null {
  const met = branchItems(branches, levels);
  for (const ladder of readingBranches(branches)) {
    if (!branchOpen(ladder, levels)) continue;
    for (let level = (levels[ladder.id] ?? 0) + 1; level <= ladder.levels.length; level++) {
      if (keysOf(levelItems(ladder, level)).some((k) => !met.has(`note:${k}`))) return { ladder: ladder.id, level };
    }
  }
  return null;
}

/** The range of a round at the student's levels: the keys it asks, the new ones among them, the span they cover and where it climbs to. */
export function readingRange(branches: readonly Ladder[], levels: Levels): TrainerRange & { readonly to: { readonly ladder: string; readonly level: number } | null } {
  const to = nextNoteLevel(branches, levels);
  const known = new Set(keysOf(branchItems(branches, levels)));
  const keys = keysOf(branchItems(branches, to ? { ...levels, [to.ladder]: to.level } : levels));
  const newKeys = keys.filter((k) => !known.has(k));
  return { low: keys[0]!, high: keys[keys.length - 1]!, keys, ...(newKeys.length > 0 ? { newKeys } : {}), to };
}
