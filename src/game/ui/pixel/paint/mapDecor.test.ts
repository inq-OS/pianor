// Covers ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { DECOR, inkFrame, inkTerrain } from './mapDecor';

const MEDAL = { light: 4, mid: 5, dark: 6 } as const;
const INKS = { sepia: 1, light: 2, red: 3, medal: { gold: MEDAL, silver: MEDAL, bronze: MEDAL } } as const;
const W = 480, SEEN = 190;

function inked(draw: (inker: { ink: (x: number, y: number, p: number) => void; darken: () => void }) => void): Map<string, number> {
  const out = new Map<string, number>();
  draw({ ink: (x, y, place) => out.set(`${Math.round(x)},${Math.round(y)}`, place), darken: () => {} });
  return out;
}

describe('the room\'s one map\'s ornaments and terrain (ft_1_62)', () => {
  it('frames the sheet: a rule along its top and down both sides, a jewel in red on the top rule\'s middle', () => {
    const marks = inked((inker) => inkFrame(inker, INKS, W, SEEN));
    expect(marks.get(`${W / 2},${DECOR.inset}`)).toBe(INKS.sepia);
    expect(marks.get(`${DECOR.inset},${SEEN - 10}`)).toBe(INKS.sepia);
    expect(marks.get(`${W - 1 - DECOR.inset},${SEEN - 10}`)).toBe(INKS.sepia);
    expect([...marks.entries()].some(([k, p]) => p === INKS.red && Math.abs(Number(k.split(',')[0]) - W / 2) < 6)).toBe(true);
  });

  it('scatters sea and land over the sheet, a coast between, and keeps off every box it is to leave clear', () => {
    const clear = [{ x: 100, y: 90, w: 160, h: 60 }];
    const marks = inked((inker) => inkTerrain(inker, INKS, W, SEEN, clear));
    expect(marks.size).toBeGreaterThan(400);
    const inside = [...marks.keys()].filter((k) => { const [x, y] = k.split(',').map(Number); return x! >= 100 && x! < 260 && y! >= 90 && y! < 150; });
    // only a feature's edge may reach in a pixel or two, never the coast or a feature's body
    expect(inside.length).toBeLessThan(8);
    // the coast crosses the sheet: inked in most columns about its height
    const coastY = Math.round(SEEN * DECOR.sea);
    const columns = new Set([...marks.keys()].map((k) => k.split(',').map(Number)).filter(([, y]) => Math.abs(y! - coastY) <= 8).map(([x]) => x));
    expect(columns.size).toBeGreaterThan(W * 0.5);
  });
});
