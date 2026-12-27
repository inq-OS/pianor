/**
 * A chord as a guitarist's hand holds it (ft_1_81 rule 5): one note to a string, the root under the others, the hand over four
 * frets, the strings between and above it damped. Three close notes, a pianist's chord, sound like no guitar. Pure.
 */
import { pitchClass } from '../chart/pitch.ts';
import type { KeyedChord } from './degree.ts';

/** The open strings, lowest first: E A D G B E. */
const STRINGS = [40, 45, 50, 55, 59, 64] as const;
/** The hand lies over this many frets, and goes up the neck to this one at most. */
const HAND = 4;
const TOP_FRET = 11;
/** How many strings sound: fewer is thin, all six too much under a tune. */
const SOUNDING = { least: 4, most: 5 } as const;

/** The fret of each string, null where it is damped. */
export type Shape = readonly (number | null)[];

export const shapeKeys = (shape: Shape): number[] => shape.flatMap((fret, i) => (fret === null ? [] : [STRINGS[i]! + fret]));

const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const place = (shape: Shape) => mean(shape.filter((f): f is number => f !== null));

/** The fingers a shape takes: one may lie across every string at its lowest fret. */
function fingers(shape: Shape): number {
  const pressed = shape.filter((f): f is number => f !== null && f > 0);
  const lowest = Math.min(...pressed);
  return 1 + pressed.filter((f) => f > lowest).length;
}

/** The shapes found, by the chord's notes: looking for them takes about a millisecond, and a long form names a chord often. */
const known = new Map<string, readonly Shape[]>();

/** Every shape of the chord a hand can hold, its lowest note on one of the lowest two strings. */
function shapesOf(chord: KeyedChord): readonly Shape[] {
  const key = chord.tones.join();
  const shapes = known.get(key) ?? findShapes(chord);
  known.set(key, shapes);
  return shapes;
}

function findShapes(chord: KeyedChord): Shape[] {
  const root = chord.tones[0]!;
  const fifth = pitchClass(root + 7);
  // the plain fifth is what the ear misses least
  const needed = chord.tones.filter((t) => t !== fifth);
  const found = new Map<string, Shape>();
  for (let from = 1; from <= TOP_FRET - HAND + 1; from++) {
    const held = STRINGS.map((open) => [null, ...Array.from({ length: HAND }, (_, i) => from + i).filter((f) => chord.tones.includes(pitchClass(open + f)))]);
    const grow = (shape: (number | null)[]): void => {
      if (shape.length < STRINGS.length) {
        for (const fret of held[shape.length]!) grow([...shape, fret]);
        return;
      }
      const sounding = shape.flatMap((f, i) => (f === null ? [] : [i]));
      if (sounding.length < SOUNDING.least || sounding.length > SOUNDING.most || sounding[0]! > 1) return;
      // one string may be damped by the finger on the bass, none among the others
      const inner = sounding.slice(1);
      if (inner.at(-1)! - inner[0]! !== inner.length - 1 || inner[0]! - sounding[0]! > 2) return;
      const pcs = shapeKeys(shape).map(pitchClass);
      if (pcs[0] !== root || !needed.every((t) => pcs.includes(t)) || fingers(shape) > 4) return;
      found.set(shape.join(), shape);
    };
    grow([]);
  }
  return [...found.values()];
}

/** The shape the hand goes to from `before`: near where it is, the top note moving little, no third or seventh doubled. */
export function guitarShape(chord: KeyedChord, before: Shape | null): Shape {
  const root = chord.tones[0]!;
  const plain = [root, pitchClass(root + 7)];
  const cost = (shape: Shape): number => {
    const keys = shapeKeys(shape);
    const pcs = keys.map(pitchClass);
    const doubled = pcs.filter((pc, i) => !plain.includes(pc) && pcs.indexOf(pc) !== i).length;
    const moved = before ? Math.abs(place(shape) - place(before)) + Math.abs(keys.at(-1)! - shapeKeys(before).at(-1)!) / 2 : Math.abs(place(shape) - 5);
    return moved + doubled * 2 + fingers(shape) / 4 + (shape[5] === null ? 0 : 1.5);
  };
  return shapesOf(chord).reduce((best, shape) => (cost(shape) < cost(best) ? shape : best));
}
