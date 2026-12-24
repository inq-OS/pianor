/** Which round tune suits a student (ft_1_86 rule 2): the white keys they read on the treble staff and whether they read eighths, by their levels on the concept ladders (core_22). Pure. */
import { levelsByThing, type Ladder } from '../concepts/index.ts';
import { spellingOf } from '../lastword/index.ts';
import { OCTAVE, type TuneRequest } from './tune.ts';

/** `AX-3 provisional:` six keys at least, C4 to A4: with fewer the two voices have no room; up to E5. */
const REACH = { least: 5, most: 9 } as const;

type Levels = Readonly<Record<string, number>>;
const knower = (ladders: readonly Ladder[], levels: Levels) => (thing: string): boolean => ladders.some((ladder) => (levelsByThing(ladder).get(thing) ?? Infinity) <= (levels[ladder.id] ?? 0));

/** The highest key up to which a staff is read without a gap from `low` on; under `low` when that one is not read. */
function readsUpTo(knows: (thing: string) => boolean, clef: 'treble' | 'bass', low: number): number {
  const reads = (step: number) => { const { step: letter, octave } = spellingOf(step); return knows(`${clef} ${letter}${octave}`); };
  let high = low - 1;
  while (reads(high + 1)) high += 1;
  return high;
}

/** What the left hand can do in these games: play a tune an octave lower from the bass staff, and, reading both staves, play by turns with the right, and against it. */
export interface LeftHand { readonly alone: boolean; readonly byTurns: boolean; readonly together: boolean }

export function leftHand(ladders: readonly Ladder[], levels: Levels): LeftHand {
  const knows = knower(ladders, levels), alone = knows('left hand') && readsUpTo(knows, 'bass', -OCTAVE) >= REACH.least - OCTAVE;
  const byTurns = alone && knows('both staves') && knows('hands by turns');
  return { alone, byTurns, together: byTurns && knows('hands contrary') };
}

/** `AX-3 provisional:` with both hands on it at once a tune goes no higher than B4, so they never want one key. */
const APART = OCTAVE - 1;

/** `lower`: the left hand plays it too, so it stays where it is read an octave lower as well; `apart`: at the same time as the right. */
export function tuneRequest(ladders: readonly Ladder[], levels: Levels, { lower = false, apart = false }: { readonly lower?: boolean; readonly apart?: boolean } = {}): TuneRequest {
  const knows = knower(ladders, levels);
  const high = Math.min(apart ? APART : REACH.most, readsUpTo(knows, 'treble', 0), lower ? readsUpTo(knows, 'bass', -OCTAVE) + OCTAVE : REACH.most);
  return { low: 0, high: Math.max(REACH.least, high), eighths: knows('note eighth') };
}
