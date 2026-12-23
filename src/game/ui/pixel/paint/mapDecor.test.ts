// Covers ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { CARTOUCHE } from './mapCartouche';
import { DECOR, frameLines, inkFrame, inkLegend, inkTerrain } from './mapDecor';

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
    // the inner rule runs along the top as down the sides: every edge has both rules
    const inner = frameLines(W);
    expect(marks.get(`${W / 4},${inner.top}`)).toBe(INKS.sepia);
    expect(marks.get(`${inner.left},${SEEN - 10}`)).toBe(INKS.sepia);
    expect(marks.get(`${inner.right},${SEEN - 10}`)).toBe(INKS.sepia);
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

  it('ft_1_62.AC8 inks the legend: a ruled box, the swap\'s sheets alone in its first row, its cartouche down its left and along its foot', () => {
    const box = { x: 200, y: 40, w: 180, h: 120 };
    const marks = inked((inker) => inkLegend(inker, INKS, box, ['swap', null, null, null]));
    const at = (x: number, y: number): number | undefined => marks.get(`${x},${y}`);
    // the box's rule along its top and down its left side
    expect(at(box.x + 50, box.y)).toBe(INKS.sepia);
    expect(at(box.x, box.y + 60)).toBe(INKS.sepia);
    const keys = [...marks.keys()].map((k) => k.split(',').map(Number) as [number, number]);
    // the swap's mark: ink in the first row's left, none in the second row's left (it waits empty)
    const rowH = (box.h - 8) / 4;
    const inRow = (i: number) => keys.filter(([x, y]) => x > box.x + 6 && x < box.x + box.w - 6 && y > box.y + 4 + i * rowH + 2 && y < box.y + 4 + (i + 1) * rowH - 2);
    expect(inRow(0).length).toBeGreaterThan(30);
    expect(inRow(1).length).toBeLessThan(inRow(0).length / 4);
    // the student's road has its own mark, clear of the swap's (core_26 rule 12)
    const withRoad = inked((inker) => inkLegend(inker, INKS, box, ['swap', null, 'road', null]));
    expect(withRoad.size).toBeGreaterThan(marks.size + 100);
    // the cartouche, inked not coloured: scrollwork and acanthus left of the box, a festoon and a shell under it
    const left = keys.filter(([x, y]) => x < box.x - 2 && x > box.x - CARTOUCHE.side - 16 && y > box.y && y < box.y + box.h);
    const under = keys.filter(([x, y]) => y > box.y + box.h + 2 && y < box.y + box.h + CARTOUCHE.foot + 4 && x > box.x && x < box.x + box.w);
    expect(left.length).toBeGreaterThan(150);
    expect(under.length).toBeGreaterThan(150);
    expect(new Set(marks.values())).toEqual(new Set([INKS.sepia, INKS.light]));
  });
});
