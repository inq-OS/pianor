/** Which round tune suits a student (ft_1_86 rule 2): the white keys they read on the treble staff and whether they read eighths, by their levels on the concept ladders (core_22). Pure. */
import { levelsByThing, type Ladder } from '../concepts/index.ts';
import { spellingOf } from '../lastword/index.ts';
import type { TuneRequest } from './tune.ts';

/** `AX-3 provisional:` six keys at least, C4 to A4: with fewer the two voices have no room; up to E5. */
const REACH = { least: 5, most: 9 } as const;

export function tuneRequest(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>): TuneRequest {
  const knows = (thing: string) => ladders.some((ladder) => (levelsByThing(ladder).get(thing) ?? Infinity) <= (levels[ladder.id] ?? 0));
  const reads = (step: number) => { const { step: letter, octave } = spellingOf(step); return knows(`treble ${letter}${octave}`); };
  let high = -1;
  while (high < REACH.most && reads(high + 1)) high += 1;
  return { low: 0, high: Math.max(REACH.least, high), eighths: knows('note eighth') };
}
