import { describe, expect, it } from 'vitest';
import { BARS_A_ROW, BAR_ROWS, backingLayout, firstRow } from './backing';
import { rectBottom, rectRight, type Rect } from './rect';

const area = { width: 480, rows: 210, top: 18 };
const inside = (inner: Rect, outer: Rect) => inner.x >= outer.x && inner.y >= outer.y && rectRight(inner) <= rectRight(outer) && rectBottom(inner) <= rectBottom(outer);
const apart = (a: Rect, b: Rect) => rectRight(a) <= b.x || rectRight(b) <= a.x || rectBottom(a) <= b.y || rectBottom(b) <= a.y;

describe('backingLayout (ft_1_81 rule 8)', () => {
  it('ft_1_81.AC3 keeps every box on the card and apart from the others, for the longest form and section', () => {
    for (const width of [320, 480]) for (const rows of [150, 210]) for (const turns of [1, 4, 16]) for (const bars of [1, 4, 7, 12, 64]) for (const bar of [0, bars - 1]) for (const trades of [false, true]) {
      const layout = backingLayout({ width, rows, top: 18 }, { turns, bars, bar, trades });
      const boxes = [...layout.turns, layout.add, ...(layout.pages ? [layout.pages.previous, layout.pages.next] : []), layout.remove, layout.undo, layout.chords, layout.staff, ...(layout.chord ? [layout.chord] : []), ...layout.trade.flatMap((l) => [l.mark, l.staff]), ...layout.bars.map((b) => b.box)];
      for (const box of boxes) expect(inside(box, layout.card)).toBe(true);
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
      expect(layout.pages !== null).toBe(bars > 12 && !trades);
      expect(layout.trade.length).toBe(trades ? 2 : 0);
      expect(layout.bars.some((b) => b.bar === bar)).toBe(true);
      expect(layout.bars.length).toBeLessThanOrEqual(BAR_ROWS * BARS_A_ROW);
    }
  });

  it('turns over a long section a screen at a time, and ends with a full screen', () => {
    expect([0, 11, 12, 16, 19].map((bar) => firstRow(20, bar))).toEqual([0, 0, 2, 2, 2]);
    expect(firstRow(8, 7)).toBe(0);
    expect(backingLayout(area, { turns: 1, bars: 20, bar: 13 }).bars[0]!.bar).toBe(8);
  });
});
