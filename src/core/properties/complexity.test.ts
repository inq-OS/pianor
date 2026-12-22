// Covers core_05.AC1, core_08.AC5, ft_1_12.AC17.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { COMPLEXITY_STARS, GRADES, GRADE_INSIGNIA, complexityOf } from './complexity';

describe('complexityOf (d157)', () => {
  it('core_08.AC5 gives five grades of 20 points, four points a star, a grade top its own', () => {
    expect([0, 1, 4, 10, 20, 21, 40, 41, 59, 80, 81, 100].map(complexityOf)).toEqual([
      { grade: 'beginner', stars: 0 },
      { grade: 'beginner', stars: 0.25 },
      { grade: 'beginner', stars: 1 },
      { grade: 'beginner', stars: 2.5 },
      { grade: 'beginner', stars: 5 },
      { grade: 'intermediate', stars: 0.25 },
      { grade: 'intermediate', stars: 5 },
      { grade: 'advanced', stars: 0.25 },
      { grade: 'advanced', stars: 4.75 },
      { grade: 'expert', stars: 5 },
      { grade: 'master', stars: 0.25 },
      { grade: 'master', stars: 5 },
    ]);
    expect(complexityOf(140)).toEqual({ grade: 'master', stars: 5 });
    expect(complexityOf(-3)).toEqual({ grade: 'beginner', stars: 0 });
  });

  it('core_08.AC5 never puts a harder piece lower: a higher grade, or more stars in the same one (property)', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (a, b) => {
        const [low, high] = [complexityOf(Math.min(a, b)), complexityOf(Math.max(a, b))];
        const rank = (c: typeof low) => GRADES.indexOf(c.grade) * 100 + c.stars;
        expect(rank(low)).toBeLessThanOrEqual(rank(high));
        expect(low.stars).toBeGreaterThanOrEqual(0);
        expect(high.stars).toBeLessThanOrEqual(COMPLEXITY_STARS);
      }),
    );
  });
});

describe('the grades\' insignia (ft_1_12 rule 7)', () => {
  const METALS = ['bronze', 'silver', 'gold'];
  const signs = (g: (typeof GRADES)[number]) => METALS.indexOf(GRADE_INSIGNIA[g].metal) + Number(GRADE_INSIGNIA[g].laurel) + Number(GRADE_INSIGNIA[g].wings);

  it('ft_1_12.AC17 each grade up adds exactly one sign: bronze, laurel, silver, wings, gold', () => {
    GRADES.forEach((g, i) => expect(signs(g)).toBe(i));
  });

  it('ft_1_12.AC17 a grade up never takes a sign away', () => {
    for (let i = 1; i < GRADES.length; i++) {
      const lower = GRADE_INSIGNIA[GRADES[i - 1]!], higher = GRADE_INSIGNIA[GRADES[i]!];
      expect(METALS.indexOf(higher.metal)).toBeGreaterThanOrEqual(METALS.indexOf(lower.metal));
      if (lower.laurel) expect(higher.laurel).toBe(true);
      if (lower.wings) expect(higher.wings).toBe(true);
    }
  });
});
