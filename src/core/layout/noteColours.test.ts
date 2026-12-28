import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../text/language';
import { colourWords } from '../text/colourWords';
import { cleanRunColour, NOTE_COLOURS, NOTE_PALETTES, noteColours, notePalette, showNotePalette, type NotePalette } from './noteColours';
import { STAFF_INK, scoreColour } from './scoreColour';
import { paceColour } from './beatLane';

type Matrix = readonly (readonly [number, number, number])[];
type Eyes = keyof typeof EYES;
/** How each kind of eyes sees linear RGB, at full strength: Machado, Oliveira and Fernandes (2009); `none` sees luminance alone. */
const EYES = {
  usual: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
  none: [[0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722]],
} as const satisfies Record<string, Matrix>;

const times = (m: Matrix, v: readonly number[]) => m.map((row) => row.reduce((sum, k, i) => sum + k * v[i]!, 0));
const linear = (rgb: number) => [16, 8, 0].map((shift) => ((rgb >> shift) & 0xff) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
/** A colour as `eyes` see it, in CIE Lab. */
function lab(rgb: number, eyes: Eyes): [number, number, number] {
  const seen = times(EYES[eyes], linear(rgb)).map((c) => Math.min(1, Math.max(0, c)));
  const xyz = times([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.072175], [0.0193339, 0.119192, 0.9503041]], seen);
  const [x, y, z] = [xyz[0]! / 0.95047, xyz[1]!, xyz[2]! / 1.08883].map((v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)) as [number, number, number];
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const apart = (a: number, b: number, eyes: Eyes) => Math.hypot(...lab(a, eyes).map((v, i) => v - lab(b, eyes)[i]!));

/** What a note may be coloured and what it lies on: every two of these mean different things. */
const PARCHMENT = 0xf6e7bd;
const meanings = (palette: NotePalette) => {
  const { right, retried, mistimed, mistimedWorst, wrong } = NOTE_COLOURS[palette];
  return { waiting: STAFF_INK, paper: PARCHMENT, right, retried, mistimed, mistimedWorst, wrong };
};
/** The two nearest meanings for `eyes`: yellow and orange are one, early or late. */
function nearest(palette: NotePalette, eyes: Eyes): { pair: string; far: number } {
  const all = Object.entries(meanings(palette));
  const pairs = all.flatMap(([a, x], i) => all.slice(i + 1).filter(([b]) => !(a === 'mistimed' && b === 'mistimedWorst')).map(([b, y]) => ({ pair: `${a}/${b}`, far: apart(x, y, eyes) })));
  return pairs.reduce((best, one) => (one.far < best.far ? one : best));
}

afterEach(() => {
  showNotePalette(undefined);
  setLanguage('en');
});

describe('the palettes of the played notes', () => {
  it.each([['redGreen', 'usual'], ['redGreen', 'protan'], ['redGreen', 'deutan'], ['blueYellow', 'usual'], ['blueYellow', 'tritan'], ['lightDark', 'usual'], ['lightDark', 'protan'], ['lightDark', 'deutan'], ['lightDark', 'tritan']] as const)(
    'ft_0_05.AC5 %s keeps every two meanings well apart for %s eyes', (palette, eyes) => {
      const { pair, far } = nearest(palette, eyes);
      expect(far, pair).toBeGreaterThan(24);
    });

  it('ft_0_05.AC5 light to dark tells every two meanings apart with no colour seen at all', () => {
    const { pair, far } = nearest('lightDark', 'none');
    expect(far, pair).toBeGreaterThan(12);
  });

  it('ft_0_05.AC5 the standard palette is not enough for eyes that mix red and green: the simulation sees the fault', () => {
    const { right, wrong } = NOTE_COLOURS.standard;
    expect(apart(right, wrong, 'usual')).toBeGreaterThan(80);
    expect(apart(right, wrong, 'deutan')).toBeLessThan(20);
    expect(apart(NOTE_COLOURS.redGreen.right, NOTE_COLOURS.redGreen.wrong, 'deutan')).toBeGreaterThan(40);
  });

  it('ft_0_05.AC5 the palette shown colours the notes and the lane\'s dots, and none chosen is the standard one', () => {
    expect(notePalette()).toBe('standard');
    for (const palette of NOTE_PALETTES) {
      showNotePalette(palette);
      expect(noteColours()).toBe(NOTE_COLOURS[palette]);
      expect(scoreColour(null, true)).toBe(NOTE_COLOURS[palette].wrong);
      expect(paceColour({ side: 'even', far: false })).toBe(NOTE_COLOURS[palette].right);
    }
  });

  it('ft_0_05.AC5 the boxes of a lesson\'s clean run are won and lost in the palette shown', () => {
    for (const palette of NOTE_PALETTES) {
      showNotePalette(palette);
      const { right, wrong } = NOTE_COLOURS[palette];
      expect([0, 1, 2].map((i) => cleanRunColour(i, 2, 0))).toEqual([right, right, null]);
      expect([0, 1, 2].map((i) => cleanRunColour(i, 0, 2))).toEqual([wrong, wrong, null]);
    }
  });

  it('ft_0_05.AC5 a text names the colours of the palette shown, in both languages', () => {
    expect(colourWords()).toMatchObject({ Right: 'Green', right: 'green', Retried: 'Pale green', Wrong: 'Red' });
    showNotePalette('redGreen');
    expect(colourWords()).toMatchObject({ Right: 'Teal', Wrong: 'Dark red' });
    setLanguage('et');
    expect(colourWords()).toMatchObject({ Right: 'Türkiis', Retried: 'Helesinine', Wrong: 'Tumepunane' });
  });
});
