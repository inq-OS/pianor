import { describe, expect, it } from 'vitest';
import { listGrid, dropMenuLayout, rowStep, type DropMenuSpec } from './dropMenu';
import { rectBottom, rectRight, type Rect } from './rect';

const bounds: Rect = { x: 0, y: -20, w: 384, h: 236 };
const spec = (over: Partial<DropMenuSpec> = {}): DropMenuSpec => ({ anchor: { x: 100, y: 16, w: 40, h: 14 }, cell: { w: 20, h: 14 }, count: 3, columns: 3, gap: 2, pad: 3, bounds, ...over });
const inside = (inner: Rect, outer: Rect) => inner.x >= outer.x && inner.y >= outer.y && rectRight(inner) <= rectRight(outer) && rectBottom(inner) <= rectBottom(outer);
const overlap = (a: Rect, b: Rect) => a.x < rectRight(b) && b.x < rectRight(a) && a.y < rectBottom(b) && b.y < rectBottom(a);

describe('dropMenuLayout', () => {
  it('opens under its button, from the button\'s left edge, with the cells in a padded grid', () => {
    const m = dropMenuLayout(spec());
    expect(m.panel).toEqual({ x: 100, y: 31, w: 3 * 20 + 2 * 2 + 2 * 3, h: 14 + 2 * 3 });
    expect(m.cells).toEqual([
      { x: 103, y: 34, w: 20, h: 14 },
      { x: 125, y: 34, w: 20, h: 14 },
      { x: 147, y: 34, w: 20, h: 14 },
    ]);
  });

  it('fills rows left to right and wraps after `columns` cells', () => {
    const m = dropMenuLayout(spec({ count: 15, columns: 8, cell: { w: 40, h: 14 } }));
    expect(m.cells).toHaveLength(15);
    expect(m.cells[8]!.x).toBe(m.cells[0]!.x);
    expect(m.cells[8]!.y).toBe(m.cells[0]!.y + 16);
    expect(m.panel.h).toBe(2 * 14 + 2 + 2 * 3);
  });

  it('moves left to stay on the screen, and opens above its button when there is no room below', () => {
    const right = dropMenuLayout(spec({ anchor: { x: 360, y: 16, w: 20, h: 14 }, count: 8, columns: 8, cell: { w: 40, h: 14 } }));
    expect(rectRight(right.panel)).toBe(rectRight(bounds));
    const low = dropMenuLayout(spec({ anchor: { x: 100, y: 200, w: 20, h: 14 } }));
    expect(rectBottom(low.panel)).toBe(200 - 1);
  });

  it('ft_1_20.AC8 a menu from the band opens above its button (the pointer moves there anyway), and under it when there is no room above', () => {
    const up = dropMenuLayout(spec({ anchor: { x: 100, y: 150, w: 40, h: 14 }, open: 'above' }));
    expect(rectBottom(up.panel)).toBe(150 - 1);
    expect(up.cells[0]!.y).toBe(150 - 1 - up.panel.h + 3);
    const top = dropMenuLayout(spec({ anchor: { x: 100, y: -20, w: 40, h: 14 }, open: 'above' }));
    expect(top.panel.y).toBe(-20 + 14 + 1);
  });

  it('ft_1_81.AC3 sets the rows that begin a group a little apart, and the panel holds them all', () => {
    const plain = dropMenuLayout(spec({ count: 9, columns: 3 }));
    const grouped = dropMenuLayout(spec({ count: 9, columns: 3, groups: [1, 2] }));
    const step = plain.cells[3]!.y - plain.cells[0]!.y;
    const rows = [0, 3, 6].map((i) => grouped.cells[i]!.y - grouped.cells[0]!.y);
    expect(rows[1]!).toBeGreaterThan(step);
    expect(rows[2]! - rows[1]!).toBe(rows[1]!);
    for (const cell of grouped.cells) expect(inside(cell, grouped.panel)).toBe(true);
    expect(grouped.panel.h - plain.panel.h).toBe(rows[2]! - 2 * step);
  });

  it('ft_1_81.AC3 makes its cells lower where it is too tall for either side of its button, and no lower than told', () => {
    const middle = { x: 100, y: 78, w: 60, h: 13 };
    const room = rectBottom(bounds) - rectBottom(middle) - 1;
    const tall = spec({ anchor: middle, cell: { w: 32, h: 25 }, count: 6, columns: 1 });
    const low = dropMenuLayout({ ...tall, least: 10 });
    expect(low.cells[0]!.h).toBeLessThan(25);
    expect(low.cells[0]!.h).toBeGreaterThanOrEqual(10);
    expect(overlap(low.panel, middle)).toBe(false);
    expect(low.panel.h).toBeLessThanOrEqual(room);
    expect(dropMenuLayout({ ...tall, least: 24 }).cells[0]!.h).toBe(25);
    expect(dropMenuLayout({ ...tall, cell: { w: 32, h: 12 }, least: 5 }).cells[0]!.h).toBe(12);
  });

  it('ft_1_81.AC21 sets the last cells in one row of the menu\'s width under a list of one column', () => {
    const { cells, panel } = dropMenuLayout(spec({ count: 9, columns: 1, cell: { w: 96, h: 15 }, groups: [4], foot: 5 }));
    const [list, foot] = [cells.slice(0, 4), cells.slice(4)];
    expect(new Set(list.map((c) => c.x)).size).toBe(1);
    expect(new Set(foot.map((c) => c.y)).size).toBe(1);
    expect(foot[0]!.y).toBeGreaterThan(rectBottom(list[3]!));
    foot.slice(1).forEach((c, i) => expect(c.x).toBeGreaterThan(rectRight(foot[i]!)));
    for (const cell of cells) expect(inside(cell, panel)).toBe(true);
  });

  it('property: every cell is inside the panel, the panel is on the screen and never covers its button', () => {
    for (let ax = 0; ax <= 364; ax += 13) {
      for (let ay = -18; ay <= 200; ay += 17) {
        for (const [count, columns] of [[3, 3], [15, 8], [5, 2]] as const) {
          const anchor = { x: ax, y: ay, w: 20, h: 14 };
          const m = dropMenuLayout(spec({ anchor, count, columns }));
          expect(inside(m.panel, bounds)).toBe(true);
          expect(overlap(m.panel, anchor)).toBe(false);
          for (const cell of m.cells) expect(inside(cell, m.panel)).toBe(true);
        }
      }
    }
  });
});

describe('listGrid: a list of names too long for one column', () => {
  const space = { gap: 2, pad: 3, room: 142, width: 320 };

  it('ft_1_12.AC15 a short list stays one column of whole cells', () => {
    expect(listGrid(6, { w: 70, h: 13 }, space)).toEqual({ columns: 1, cell: { w: 70, h: 13 } });
  });

  it('ft_1_12.AC15 every choice of a long list is on the screen, in more columns and at last narrower cells', () => {
    for (const count of [9, 10, 24, 33, 45]) {
      const { columns, cell } = listGrid(count, { w: 70, h: 13 }, space);
      const { panel } = dropMenuLayout({ anchor: { x: 40, y: 18, w: 16, h: 20 }, cell, count, columns, gap: 2, pad: 3, bounds: { x: 0, y: 0, w: 320, h: 180 }, open: 'below' });
      expect(panel.y + panel.h, `${count}`).toBeLessThanOrEqual(180);
      expect(panel.x, `${count}`).toBeGreaterThanOrEqual(0);
      expect(panel.x + panel.w, `${count}`).toBeLessThanOrEqual(320);
    }
  });
});

describe('rowStep', () => {
  it('core_09.AC119 moves a row down or up in its column, onto the last choice of a short last row, and stops at the ends', () => {
    expect([0, 4, 13, 14, 15].map((at) => rowStep(at, 5, 19))).toEqual([5, 9, 18, 18, 15]);
    expect([0, 5, 18].map((at) => rowStep(at, -5, 19))).toEqual([0, 0, 13]);
  });
});
