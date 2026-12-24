/**
 * Which song suits a student (ft_1_85 rule 3): the white keys they read on the treble staff, the note values and the steps
 * between notes they know, by their levels on the concept ladders (core_22). Pure.
 */
import { spellingToMidi, STEPS, type Spelling } from '../chart/pitch.ts';
import { levelsByThing, type Ladder } from '../concepts/index.ts';
import type { Random } from '../random.ts';
import { RHYTHMS } from './rhythms.ts';
import type { SongRequest } from './song.ts';

/** `AX-3 provisional:` a song needs six keys, C4 to A4, or the readers of the blind boards call it weak; it reaches up to E5. */
const REACH = { least: 5, most: 9 } as const;
/** A song of five steps or more above middle C can stand on A as well as on D. */
const HOME = { d: 1, a: 5, lowOnA: 2 } as const;

/** The note `step` white keys from middle C. */
export function spellingOf(step: number): Spelling {
  return { step: STEPS[((step % 7) + 7) % 7]!, alter: 0, octave: 4 + Math.floor(step / 7) };
}
export const midiOf = (step: number): number => spellingToMidi(spellingOf(step));
/** The white key `midi` as steps from middle C; null for a black key. */
export function stepOf(midi: number): number | null {
  const near = Math.round(((midi - 60) * 7) / 12);
  return [near - 1, near, near + 1].find((step) => midiOf(step) === midi) ?? null;
}

const nameOf = (step: number) => { const s = spellingOf(step); return `${s.step}${s.octave}`; };

/** The song to ask of a student with these levels, in the moves of a character's tunes. */
export function songRequest(ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, moves: SongRequest['moves'], lines: number, random: Random): SongRequest {
  const knows = (thing: string) => ladders.some((ladder) => (levelsByThing(ladder).get(thing) ?? Infinity) <= (levels[ladder.id] ?? 0));
  let high = -1;
  while (high < REACH.most && knows(`treble ${nameOf(high + 1)}`)) high += 1;
  const top = Math.max(REACH.least, high);
  const known = RHYTHMS.filter((r) => r.values.every((value) => knows(`note ${value}`)));
  // the liveliest the student reads come first: half the time one of them, half the time any
  const lively = known.filter((r) => r.values.includes('eighth'));
  const rhythm = known.length === 0 ? RHYTHMS[0]! : random.pick(lively.length > 0 && random.chance(0.5) ? lively : known);
  let widest = 2;
  while (widest < 4 && knows(`interval ${widest + 1}`)) widest += 1;
  const onA = top >= REACH.most && random.chance(0.5);
  return { rhythm, home: onA ? HOME.a : HOME.d, low: onA ? HOME.lowOnA : 0, high: top, moves, widest, lines };
}
