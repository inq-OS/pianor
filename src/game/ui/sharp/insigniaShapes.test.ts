// Covers ft_1_12.AC17.
import { describe, expect, it } from 'vitest';
import { GRADES } from '../../../core/properties/complexity';
import { C } from '../pixel/palette';
import { INSIGNIA_HEIGHT, INSIGNIA_WIDTH, clipLeftOf, insigniaIcon, starPoints } from './insigniaShapes';
import { partBounds, pt, shapeColours } from './shapes';

describe('the grades\' insignia (ft_1_12 rule 7)', () => {
  it('ft_1_12.AC17 every grade, with any stars, stays in one box, so the cards\' signs line up', () => {
    for (const grade of [...GRADES, null]) {
      for (const stars of [0, 1.25, 2.5, 5]) {
        const icon = insigniaIcon(grade, stars);
        expect([icon.width, icon.height]).toEqual([INSIGNIA_WIDTH, INSIGNIA_HEIGHT]);
        for (const part of icon.parts) {
          const b = partBounds(part);
          expect(b.left, `${grade} ${stars}`).toBeGreaterThanOrEqual(-0.3);
          expect(b.top).toBeGreaterThanOrEqual(-0.3);
          expect(b.right).toBeLessThanOrEqual(INSIGNIA_WIDTH + 0.3);
          expect(b.bottom).toBeLessThanOrEqual(INSIGNIA_HEIGHT + 0.3);
        }
      }
    }
  });

  it('ft_1_12.AC17 shows the grade\'s metal, laurel from Intermediate and wings from Expert', () => {
    const colours = (g: (typeof GRADES)[number]) => shapeColours(insigniaIcon(g, 5));
    expect(colours('beginner').has(C.orangeDark)).toBe(true);
    expect(colours('beginner').has(C.leaf)).toBe(false);
    expect(colours('intermediate').has(C.leaf)).toBe(true);
    expect(colours('advanced').has(C.downShade)).toBe(true);
    expect(colours('advanced').has(C.white)).toBe(false);
    expect(colours('expert').has(C.white)).toBe(true);
    expect(colours('master').has(C.gold)).toBe(true);
  });

  it('ft_1_12.AC17 a star filled in part is cut from the left at that share of its width', () => {
    const star = starPoints(pt(10, 10), 4);
    const half = clipLeftOf(star, 10);
    expect(Math.max(...half.map((p) => p.x))).toBeCloseTo(10);
    expect(Math.min(...half.map((p) => p.x))).toBeCloseTo(Math.min(...star.map((p) => p.x)));
    expect(clipLeftOf(star, 0)).toEqual([]);
    // no stars filled: every star the empty colour
    expect(shapeColours(insigniaIcon('advanced', 0)).has(C.downShade)).toBe(false);
  });
});
