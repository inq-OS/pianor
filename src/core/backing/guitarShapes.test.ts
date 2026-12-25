import { describe, expect, it } from 'vitest';
import progressionsJson from '../../../content/backing/progressions.json';
import { CHORD_TONES, chordInKey, degreeIn, numeralOf, type ChordSuffix } from './degree';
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

describe('a chord still told when only some of its notes sound (ft_1_81 rule 4)', () => {
  const played = (sound: 'guitar' | 'piano', feel: 'broken' | 'held', meter: { num: 3 | 4 | 6; den: 4 | 8 }, kind: ChordSuffix, root: number) => {
    const own = trackFrom({ id: 'x', mode: 'major', step: 1, bars: 'I' });
    const track = { ...own, sound, feel, meter, sections: [{ ...own.sections[0]!, bars: numeralOf(degreeIn(C, root, kind)) }] };
    return backingChart(track).notes.filter((n) => n.track === CHORD_TRACK).map((n) => n.midi);
  };

  it('ft_1_81.AC14 a broken chord always has its third, and the note a chord of four is named for', () => {
    for (const meter of [{ num: 4, den: 4 }, { num: 6, den: 8 }] as const) for (const sound of ['guitar', 'piano'] as const) for (const kind of KINDS) for (let root = 0; root < 12; root++) {
      const { tones } = chordInKey(C, degreeIn(C, root, kind));
      const heard = new Set(played(sound, 'broken', meter, kind, root).map((m) => m % 12));
      for (const tone of [tones[1]!, ...tones.slice(3)]) expect(heard.has(tone), `${sound} ${meter.num}/${meter.den} ${root} ${kind}`).toBe(true);
    }
  });

  it('ft_1_81.AC14 no chord on the piano has two notes a half step apart', () => {
    for (const kind of KINDS) for (let root = 0; root < 12; root++) {
      const keys = [...new Set(played('piano', 'held', { num: 4, den: 4 }, kind, root))].sort((a, b) => a - b);
      keys.slice(1).forEach((k, i) => expect(k - keys[i]!, `${root} ${kind}`).toBeGreaterThan(1));
    }
  });
});
