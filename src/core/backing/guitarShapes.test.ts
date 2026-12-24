import { describe, expect, it } from 'vitest';
import progressionsJson from '../../../content/backing/progressions.json';
import { CHORD_TONES, chordInKey, degreeIn, type ChordSuffix } from './degree';
import { trackFrom } from './edit';
import { backingChart, CHORD_TRACK } from './feel';
import { guitarShape, shapeKeys, type Shape } from './guitarShapes';
import { FIGURES } from './figures';
import { FEELS, loadProgressions } from './track';

const C = { fifths: 0, mode: 'major' } as const;
const KINDS = Object.keys(CHORD_TONES) as ChordSuffix[];
const chords = KINDS.flatMap((kind) => Array.from({ length: 12 }, (_, root) => chordInKey(C, degreeIn(C, root, kind))));

describe('a chord as a guitarist holds it (ft_1_81 rule 5)', () => {
  it('ft_1_81.AC14 every chord has a shape one hand can hold: the root lowest, one note to a string, four frets, four fingers', () => {
    for (const chord of chords) {
      const shape = guitarShape(chord, null);
      const keys = shapeKeys(shape);
      const frets = shape.filter((f): f is number => f !== null);
      expect(keys.length).toBeGreaterThanOrEqual(4);
      expect(keys.length).toBeLessThanOrEqual(5);
      expect(keys).toEqual([...new Set(keys)].sort((a, b) => a - b));
      expect(keys[0]! % 12).toBe(chord.tones[0]);
      expect(Math.max(...frets) - Math.min(...frets)).toBeLessThan(4);
      expect(1 + frets.filter((f) => f > Math.min(...frets)).length).toBeLessThanOrEqual(4);
    }
  });

  it('ft_1_81.AC14 a shape has every note that makes the chord what it is, and none besides', () => {
    for (const chord of chords) {
      const heard = new Set(shapeKeys(guitarShape(chord, null)).map((k) => k % 12));
      const plainFifth = (chord.tones[0]! + 7) % 12;
      for (const tone of chord.tones) if (tone !== plainFifth) expect(heard).toContain(tone);
      for (const tone of heard) expect(chord.tones).toContain(tone);
    }
  });

  it('ft_1_81.AC14 the hand goes to the shape near it', () => {
    const [low, high]: Shape[] = [[3, null, 3, 4, 3, null], [null, 10, 10, 9, 10, null]];
    const dominant = chordInKey(C, degreeIn(C, 0, '7'));
    const place = (shape: Shape) => Math.min(...shape.filter((f): f is number => f !== null));
    expect(place(guitarShape(dominant, low!))).toBeLessThan(place(guitarShape(dominant, high!)));
  });

  it('ft_1_81.AC2 a guitar\'s chords stay on its strings and under the student\'s right hand', () => {
    for (const p of loadProgressions(progressionsJson)) for (const feel of FEELS) {
      const chart = backingChart({ ...trackFrom(p), ...(p.feel ? { meter: FIGURES[p.feel].meter } : {}), feel, sound: 'guitar' });
      for (const n of chart.notes.filter((note) => note.track === CHORD_TRACK)) {
        expect(n.midi).toBeGreaterThanOrEqual(40);
        expect(n.midi).toBeLessThanOrEqual(71);
      }
    }
  });
});
