// Covers core_09.AC5: each accidental's shape sits inside the box the layout reserves for it.
import { describe, expect, it } from 'vitest';
import { ACCIDENTAL_BOX, type AccidentalKind } from '../../../core/layout/staff';
import { ACCIDENTAL_STROKES } from './glyphs';

describe('accidental shapes (core_09.AC5)', () => {
  for (const kind of Object.keys(ACCIDENTAL_BOX) as AccidentalKind[]) {
    it(`draws the ${kind} inside its layout box, a stroke's half thickness allowed (core_09.AC5)`, () => {
      const box = ACCIDENTAL_BOX[kind];
      const edge = 0.1;
      for (const stroke of ACCIDENTAL_STROKES[kind]) {
        for (const p of stroke.points) {
          expect(Math.abs(p.x)).toBeLessThanOrEqual(box.width / 2 + edge);
          expect(p.y).toBeGreaterThanOrEqual(-box.up - edge);
          expect(p.y).toBeLessThanOrEqual(box.down + edge);
        }
      }
    });
  }

  it('a natural\'s bars end at its stems, so it never reads as a sharp, whose bars reach past them', () => {
    const reach = (kind: 'natural' | 'sharp') => {
      const upright = ACCIDENTAL_STROKES[kind].filter((st) => st.points[0]!.x === st.points[1]!.x);
      const bars = ACCIDENTAL_STROKES[kind].filter((st) => st.points[0]!.x !== st.points[1]!.x);
      const stems = Math.max(...upright.map((st) => Math.abs(st.points[0]!.x) + st.width / 2));
      return Math.max(...bars.flatMap((st) => st.points.map((pt) => Math.abs(pt.x)))) - stems;
    };
    expect(reach('natural')).toBeLessThanOrEqual(0.001);
    expect(reach('sharp')).toBeGreaterThan(0.15);
  });
});
