/**
 * The note-name trainer on the reading ladder's branches (ft_0_17.AC14, core_22 rules 6 and 19): a round at the student's
 * levels asks every note they have met on any branch and the notes the next level adds, those new ones one time in three
 * (`NOTE_ROUND_RULES.newKeyEvery`), so the answers are what the level-rise rule reads (core_22.AC14). The next level is on the first branch,
 * in teaching order, whose ground is laid (what it grows from is read) and that still adds a note. At the top of every branch
 * it asks every note. With the student's needs (AC15) it goes on ahead of the level reached: while fewer than `NOTE_ROUND_RULES.openNotes`
 * notes are unsure, the level after comes in too, so a quick student does not wait for the level's own proof, and a slow one
 * is given no more than a few new notes at a time. The black keys wait for the level that teaches them: going ahead passes over them. Pure. AX-3 provisional: asking the next level's notes from the start (the
 * stretch), the share, one branch at a time to its top, and `NOTE_ROUND_RULES.openNotes`.
 */
import { branchItems, branchOpen, levelItems, readingBranches, type Ladder } from '../concepts';
import { isWhiteKey } from '../chart/pitch';
import { NOTE_ROUND_RULES, type TrainerRange } from './noteTrainer';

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

/** A reading level's range, and the branch and level it climbs to. */
export type ReadingRange = TrainerRange & { readonly keys: readonly number[]; readonly to: { readonly ladder: string; readonly level: number } | null };
type Unsure = (item: string) => boolean;

/**
 * The range of a round at the student's levels, asked again after each note found: the keys it asks, the new ones among them,
 * the span they cover and where it climbs to. With `unsure`, which tells whether the student has yet to show that they know a
 * note, it goes on ahead of the levels, inside the round too, and never gives a note back (AC15).
 */
export function growingRange(branches: readonly Ladder[], levels: Levels, unsure?: Unsure): () => ReadingRange {
  const known = new Set(keysOf(branchItems(branches, levels)));
  const to = nextNoteLevel(branches, levels);
  const start = to ? { ...levels, [to.ladder]: to.level } : levels;
  const taught = new Set(keysOf(branchItems(branches, start)));
  /** The keys asked at `reached`: a black key only once the student's own level, or the next one, teaches it. */
  const keysAt = (reached: Levels): number[] => keysOf(branchItems(branches, reached)).filter((k) => isWhiteKey(k) || taught.has(k));
  const rangeAt = (reached: Levels): ReadingRange => {
    const keys = keysAt(reached);
    const newKeys = keys.filter((k) => !known.has(k));
    return { low: keys[0]!, high: keys[keys.length - 1]!, keys, ...(newKeys.length > 0 ? { newKeys } : {}), to };
  };
  /** The levels `from`, taken on while fewer than `NOTE_ROUND_RULES.openNotes` of their notes are unsure. */
  const goAhead = (from: Levels, isUnsure: Unsure): Levels => {
    let ahead = from;
    while (keysAt(ahead).filter((k) => isUnsure(`note:${k}`)).length < NOTE_ROUND_RULES.openNotes) {
      const next = nextNoteLevel(branches, ahead);
      if (!next) break;
      ahead = { ...ahead, [next.ladder]: next.level };
    }
    return ahead;
  };
  let reached = start;
  let range = rangeAt(reached);
  return () => {
    const ahead = unsure ? goAhead(reached, unsure) : reached;
    if (ahead !== reached) range = rangeAt((reached = ahead));
    return range;
  };
}

/** The range a round at the student's levels begins with (`growingRange`). */
export const readingRange = (branches: readonly Ladder[], levels: Levels, unsure?: Unsure): ReadingRange => growingRange(branches, levels, unsure)();
