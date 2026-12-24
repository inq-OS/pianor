/** Which round tune suits a student (ft_1_86 rule 2): the white keys they read on the treble staff and whether they read eighths, by their levels on the concept ladders (core_22). Pure. */
import type { Ladder } from '../concepts/index.ts';
import { knower, readsUpTo, type Levels } from '../lastword/index.ts';
import { OCTAVE, type TuneRequest } from './tune.ts';

/** `AX-3 provisional:` six keys at least, C4 to A4: with fewer the two voices have no room; up to E5. */
const REACH = { least: 5, most: 9 } as const;

/** `AX-3 provisional:` with both hands on it at once a tune goes no higher than B4, so they never want one key. */
const APART = OCTAVE - 1;

/** `lower`: the left hand plays it too, so it stays where it is read an octave lower as well; `apart`: at the same time as the right. */
export function tuneRequest(ladders: readonly Ladder[], levels: Levels, { lower = false, apart = false }: { readonly lower?: boolean; readonly apart?: boolean } = {}): TuneRequest {
  const knows = knower(ladders, levels);
  const high = Math.min(apart ? APART : REACH.most, readsUpTo(knows, 'treble', 0), lower ? readsUpTo(knows, 'bass', -OCTAVE) + OCTAVE : REACH.most);
  return { low: 0, high: Math.max(REACH.least, high), eighths: knows('note eighth') };
}
