// Covers ft_1_62.AC8.
import { describe, expect, it } from 'vitest';
import { CORNER, inkCorner } from './mapCartouche';

const MEDAL = { light: 4, mid: 5, dark: 6 } as const;
const INKS = { sepia: 1, light: 2, red: 3, medal: { gold: MEDAL, silver: MEDAL, bronze: MEDAL } } as const;

describe('the big map\'s far left corner (ft_1_62 rule 6)', () => {
  it('ft_1_62.AC8 carries inked scrollwork matching the legend\'s, inside the frame\'s corner and within its reach', () => {
    const marks = new Map<string, number>();
    inkCorner({ ink: (x, y, p) => marks.set(`${Math.round(x)},${Math.round(y)}`, p), darken: () => {} }, INKS, 12, 20);
    const keys = [...marks.keys()].map((k) => k.split(',').map(Number) as [number, number]);
    expect(keys.length).toBeGreaterThan(400);
    for (const [x, y] of keys) {
      expect(x).toBeGreaterThanOrEqual(12 - 4);
      expect(y).toBeGreaterThanOrEqual(20 - 6);
      expect(x).toBeLessThan(12 + CORNER.reach);
      expect(y).toBeLessThan(20 + CORNER.deep);
    }
    // inked, not coloured (the maintainer's call): the map's sepia and light inks only
    expect(new Set(marks.values())).toEqual(new Set([INKS.sepia, INKS.light]));
    expect([...marks.values()].filter((p) => p === INKS.sepia).length).toBeGreaterThan(150);
  });
});
