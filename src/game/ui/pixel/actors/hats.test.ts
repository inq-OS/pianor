import { describe, expect, it } from 'vitest';
import student from '../../../../../content/actors/student.json';
import { FEATURE_SET, lookFromFeatures } from './features';
import { figureFrames, type FigureFrame, type FigureOptions } from './figure';
import { STUDENT_HATS } from '../../../../core/character/studentLook';

const STUDENT = { age: 'child', top: 'striped', topColour: 'sail', trimColour: 'moss', accentColour: 'cherry', hairColour: 'blond' };
const VIEWS: readonly FigureOptions[] = [{}, { facing: 'toward' }, { facing: 'away' }];
const cast = (more: Record<string, string>, view: FigureOptions = {}): FigureFrame => figureFrames({ ...STUDENT, ...more }, 'idle', { scale: 2, ...view })[0]!;
const colourAt = (f: FigureFrame, i: number): number | null => (f.rgba[i * 4 + 3] ? (f.rgba[i * 4]! << 16) | (f.rgba[i * 4 + 1]! << 8) | f.rgba[i * 4 + 2]! : null);
const outline = (f: FigureFrame): string => Array.from({ length: f.w * f.h }, (_, i) => (f.rgba[i * 4 + 3] ? 1 : 0)).join('');
/** The first row, from the top, with a colour of `tones`. */
const top = (f: FigureFrame, tones: readonly number[]): number => {
  for (let i = 0; i < f.w * f.h; i++) if (tones.includes(colourAt(f, i) ?? -1)) return Math.floor(i / f.w);
  return Infinity;
};

describe('the student\'s hats and stripes (d154)', () => {
  it('has every hat among the features, each with an outline of its own from the side', () => {
    for (const hat of STUDENT_HATS) expect(FEATURE_SET.headwear).toContain(hat);
    expect(new Set(STUDENT_HATS.map((headwear) => outline(cast({ headwear })))).size).toBe(STUDENT_HATS.length);
  });

  it('shows no hair over the top of a hat, whatever the hair and from every side', () => {
    const { hair, accent } = lookFromFeatures(STUDENT).ramps;
    for (const headwear of STUDENT_HATS) for (const style of ['short', 'long', 'curly', 'plaits']) for (const view of VIEWS) {
      const f = cast({ headwear, hair: style }, view);
      expect(top(f, accent), `${headwear} ${style} ${view.facing ?? 'side'}`).toBeLessThan(top(f, hair));
    }
  });

  it('has broad stripes, each band of the colour broader than the pale one under it', () => {
    const { trim, top: pale } = lookFromFeatures(STUDENT).ramps;
    for (const scale of [1, 2]) {
      const f = cast({}, { facing: 'toward', scale }), runs: { colour: boolean; rows: number }[] = [];
      for (let y = 0; y < f.h; y++) {
        const c = colourAt(f, y * f.w + f.anchor.x) ?? -1, colour = trim.includes(c);
        if (!colour && !pale.includes(c)) continue;
        if (runs.at(-1)?.colour === colour) runs.at(-1)!.rows++; else runs.push({ colour, rows: 1 });
      }
      const from = runs.findIndex((r) => !r.colour && r.rows >= 4);
      expect(from, `size ${scale}: a broad pale band`).toBeGreaterThanOrEqual(0);
      const [first, second, third] = runs.slice(from);
      expect(second?.colour).toBe(true);
      expect(second!.rows).toBeGreaterThan(first!.rows);
      expect(third?.colour).toBe(false);
    }
  });

  it('gives the student light skin', () => {
    expect(student.template.features.skin).toBe('fair');
  });

  it('runs the stripes down the sleeves to the wrists', () => {
    for (const view of VIEWS) {
      const f = cast({ headwear: 'none' }, view), { trim, skin } = lookFromFeatures(STUDENT).ramps;
      let last = 0, hand = 0;
      for (let i = 0; i < f.w * f.h; i++) { const c = colourAt(f, i) ?? -1; if (trim.includes(c)) last = Math.floor(i / f.w); if (skin.includes(c)) hand = Math.floor(i / f.w); }
      expect(hand - last, view.facing ?? 'side').toBeLessThan(16);
    }
  });
});
