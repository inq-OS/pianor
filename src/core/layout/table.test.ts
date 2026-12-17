// Covers ft_1_62.AC5, ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { drawnBox, offTable, onTable, paperOnTable, TABLE, tableOf, tableUnder } from './table';

const table = { near: 180, middle: 160 };

describe('the map laid on a table (ft_1_62: flat, seen from above at an angle)', () => {
  it('draws the near edge at its own width, a little lower than tall, and the far rows closer together and narrower', () => {
    expect(onTable(table, 40, 180)).toEqual({ x: 40, y: 180, scale: 1 });
    const one = onTable(table, 160, 179);
    expect(180 - one.y).toBeCloseTo(TABLE.slant, 2);
    const rows = [0, 20, 40, 60, 80].map((d) => onTable(table, 60, 180 - d));
    rows.slice(1).forEach((r, i) => {
      expect(r.scale).toBeLessThan(rows[i]!.scale);
      expect(rows[i]!.y - r.y).toBeLessThan(i === 0 ? 20 : rows[i - 1]!.y - rows[i]!.y);
    });
  });

  it('keeps the paper\'s sides straight: a flat column is a straight line on the screen', () => {
    const points = [0, 30, 60, 90, 120].map((d) => onTable(table, 40, 180 - d));
    const slope = (points[4]!.x - points[0]!.x) / (points[4]!.y - points[0]!.y);
    for (const p of points) expect(points[0]!.x + slope * (p.y - points[0]!.y)).toBeCloseTo(p.x, 6);
  });

  it('finds the flat point back from the screen point', () => {
    for (const [x, y] of [[10, 170], [300, 100], [160, 92]] as const) {
      const flat = offTable(table, x, y);
      const back = onTable(table, flat.x, flat.y);
      expect(back.x).toBeCloseTo(x, 6);
      expect(back.y).toBeCloseTo(y, 6);
    }
  });

  it('lays a flat plan under a drawn paper deeper than its rows, as wide as its foot, and draws it back in that box', () => {
    const drawn = { x: 37, y: 92, w: 246, h: 88 };
    const { table: under, flat } = tableUnder(drawn);
    expect(flat.w).toBe(246);
    expect(flat.h).toBeGreaterThan(drawn.h);
    const box = drawnBox(under, flat);
    expect(box.x).toBeCloseTo(drawn.x, 6);
    expect(box.y).toBeCloseTo(drawn.y, 6);
    expect(box.w).toBeCloseTo(drawn.w, 6);
    expect(box.h).toBeCloseTo(drawn.h, 6);
  });
});

describe('a flat paper on its table', () => {
  it('is drawn as wide as itself at its foot, on fewer whole rows, and its plan comes back at least as deep', () => {
    const flat = { x: 37, y: 92, w: 246, h: 88 };
    const drawn = paperOnTable(flat);
    expect(drawn.x).toBe(flat.x);
    expect(drawn.w).toBe(flat.w);
    expect(drawn.y + drawn.h).toBe(180);
    expect(Number.isInteger(drawn.y)).toBe(true);
    expect(drawn.h).toBeLessThan(flat.h);
    expect(tableUnder(drawn).flat.h).toBeGreaterThanOrEqual(flat.h);
    expect(tableOf(flat)).toEqual(tableUnder(drawn).table);
  });
});
