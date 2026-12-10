/**
 * The note-name trainer on the reading ladder (ft_0_17.AC14, core_22 rule 6): a round at the student's reading level asks
 * every note the level allows and the notes of the next level that adds any, those new ones one time in three
 * (`NEW_KEY_SHARE`), so the answers are what the level-rise rule reads (core_22.AC14). At the ladder's top it asks every
 * note. Pure. AX-3 provisional: asking the next level's notes from the start (the stretch), and the share.
 */
import { levelItems, type Ladder } from '../concepts';
import type { TrainerRange } from './noteTrainer';

const keysOf = (items: ReadonlySet<string>): number[] =>
  [...items].flatMap((item) => (/^note:(\d+)$/u.exec(item) ? [Number(item.slice(5))] : [])).sort((a, b) => a - b);

/** The level the round climbs to from `level`: the next one that adds a note; null at the top. */
export function nextNoteLevel(ladder: Ladder, level: number): number | null {
  const top = ladder.levels.length;
  for (let next = Math.max(0, level) + 1; next <= top; next++) {
    const before = levelItems(ladder, next - 1);
    if (keysOf(levelItems(ladder, next)).some((k) => !before.has(`note:${k}`))) return next;
  }
  return null;
}

/** The range of a round at reading level `level`: the keys it asks, the new ones among them, and the span they cover. */
export function readingRange(ladder: Ladder, level: number): TrainerRange & { readonly to: number } {
  const next = nextNoteLevel(ladder, level);
  const to = next ?? ladder.levels.length;
  const known = new Set(keysOf(levelItems(ladder, Math.min(level, to))));
  const keys = keysOf(levelItems(ladder, to));
  const newKeys = next === null ? [] : keys.filter((k) => !known.has(k));
  return { low: keys[0]!, high: keys[keys.length - 1]!, keys, ...(newKeys.length > 0 ? { newKeys } : {}), to };
}
