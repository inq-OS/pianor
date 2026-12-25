/**
 * Which song suits a student (ft_1_85 rule 3): the white keys they read on the treble staff, or on the bass staff for the left hand, the note values and the steps
 * between notes they know, by their levels on the concept ladders (core_22). Pure.
 */
import { spellingToMidi, STEPS, type Spelling } from '../chart/pitch.ts';
import { levelsByThing, type Ladder } from '../concepts/index.ts';
import type { Random } from '../random.ts';
import { RHYTHMS } from './rhythms.ts';
import { calledAgain, startOf, WORD, type Line, type SongRequest } from './song.ts';

/** `AX-3 provisional:` a song needs six keys, C4 to A4, or the readers of the blind boards call it weak; it reaches up to E5. */
const REACH = { least: 5, most: 9 } as const;
/** A song of five steps or more above middle C can stand on A as well as on D; one that opens on a bird's call stands on C. */
const HOME = { c: 0, d: 1, a: 5, lowOnA: 2 } as const;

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

/** In white keys: how much lower the left hand has a tune. */
export const OCTAVE = 7;

export type Levels = Readonly<Record<string, number>>;
/** Whether a thing of the ladders is within a student's levels. */
export const knower = (ladders: readonly Ladder[], levels: Levels) => (thing: string): boolean => ladders.some((ladder) => (levelsByThing(ladder).get(thing) ?? Infinity) <= (levels[ladder.id] ?? 0));

/** The highest key up to which a staff is read without a gap from `low` on; under `low` when that one is not read. */
export function readsUpTo(knows: (thing: string) => boolean, clef: 'treble' | 'bass', low: number): number {
  const reads = (step: number) => knows(`${clef} ${nameOf(step)}`);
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

/** A call is known by this many of its first notes. */
const CALL = 5;
/** How the bird tunes in C on white keys begin (`content/band/bird-calls.json`), as a song can: with a word of more than one key. */
export const callsOf = (calls: readonly { readonly fifths: number; readonly notes: readonly (readonly [number | null, number])[] }[]): Line[] =>
  calls.filter(({ fifths }) => fifths === 0)
    .map(({ notes }) => notes.flatMap(([midi]) => (midi === null ? [] : [stepOf(midi)])).slice(0, CALL))
    .filter((call): call is number[] => !call.includes(null) && call.length > WORD && new Set(startOf(call as number[])).size > 1);

export interface SongFor {
  /** For the left hand, an octave lower, on the bass staff. */
  readonly left?: boolean;
  /** The song opens on one of these that suits the student, and is at home on C. */
  readonly calls?: readonly Line[];
}

/** The song to ask of a student with these levels, in the moves of a character's tunes. */
export function songRequest(ladders: readonly Ladder[], levels: Levels, moves: SongRequest['moves'], lines: number, random: Random, { left = false, calls = [] }: SongFor = {}): SongRequest {
  const knows = knower(ladders, levels);
  const top = Math.max(REACH.least, Math.min(REACH.most, left ? readsUpTo(knows, 'bass', -OCTAVE) + OCTAVE : readsUpTo(knows, 'treble', 0)));
  const known = RHYTHMS.filter((r) => r.values.every((value) => knows(`note ${value}`)));
  // the liveliest the student reads come first: half the time one of them, half the time any
  const lively = known.filter((r) => r.values.includes('eighth'));
  const rhythm = known.length === 0 ? RHYTHMS[0]! : random.pick(lively.length > 0 && random.chance(0.5) ? lively : known);
  let widest = 2;
  while (widest < 4 && knows(`interval ${widest + 1}`)) widest += 1;
  const sung = { rhythm, high: top, moves, widest, lines, ...(left ? { left: true as const } : {}) };
  const heads = calls.filter((call) => Math.max(...call) <= top && call.every((step, i) => i === 0 || Math.abs(step - call[i - 1]!) <= widest));
  if (heads.length > 0) {
    // the call comes back in the rhythm it had
    const order = Array.from({ length: lines }, (_, i) => rhythm.order[i === calledAgain(lines) ? 0 : i % rhythm.order.length]!);
    return { ...sung, rhythm: { ...rhythm, order }, home: HOME.c, low: 0, head: random.pick(heads) };
  }
  const onA = top >= REACH.most && random.chance(0.5);
  return { ...sung, home: onA ? HOME.a : HOME.d, low: onA ? HOME.lowOnA : 0 };
}
