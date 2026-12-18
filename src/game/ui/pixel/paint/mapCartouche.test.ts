// Covers ft_1_62.AC8.
import { describe, expect, it } from 'vitest';
import { CORNER, inkCorner } from './mapCartouche';

const MEDAL = { light: 4, mid: 5, dark: 6 } as const;
const WASH = { gilt: { light: 10, mid: 11, dark: 12 }, rose: { light: 13, mid: 14, dark: 15 }, leaf: { light: 16, mid: 17, dark: 18 }, sky: { light: 19, mid: 20, dark: 21 } } as const;
const INKS = { sepia: 1, light: 2, red: 3, medal: { gold: MEDAL, silver: MEDAL, bronze: MEDAL }, wash: WASH } as const;

describe('the big map\'s far left corner (ft_1_62 rule 6)', () => {
  it('ft_1_62.AC8 carries scrollwork matching the legend\'s: gilt, leaves, rose and blue, inside the frame\'s corner and within its reach', () => {
    const marks = new Map<string, number>();
    inkCorner({ ink: (x, y, p) => marks.set(`${Math.round(x)},${Math.round(y)}`, p), darken: () => {} }, INKS, 12, 20);
    const keys = [...marks.keys()].map((k) => k.split(',').map(Number) as [number, number]);
    expect(keys.length).toBeGreaterThan(1500);
    for (const [x, y] of keys) {
      expect(x).toBeGreaterThanOrEqual(12 - 4);
      expect(y).toBeGreaterThanOrEqual(20 - 6);
      expect(x).toBeLessThan(12 + CORNER.reach);
      expect(y).toBeLessThan(20 + CORNER.down + 12);
    }
    for (const w of Object.values(WASH)) expect([...marks.values()].filter((p) => p === w.mid).length).toBeGreaterThan(10);
    expect([...marks.values()].filter((p) => p === INKS.sepia).length).toBeGreaterThan(300);
  });
});
