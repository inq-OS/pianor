// Covers ft_1_62.AC5, ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { angleOnTable, drawnBox, offTable, onTable, paperOnTable, TABLE, tableOf } from './table';

const square = { near: 180, middle: 160, turn: 0, pivot: { x: 160, y: 140 } };
const turnedTable = { ...square, turn: TABLE.turn };

describe('the map laid on a table (ft_1_62: flat, seen from above at an angle)', () => {
  it('draws the near edge at its own width, a little lower than tall, and the far rows closer together and narrower', () => {
    expect(onTable(square, 40, 180)).toEqual({ x: 40, y: 180, scale: 1 });
    const one = onTable(square, 160, 179);
    expect(180 - one.y).toBeCloseTo(TABLE.slant, 2);
    const rows = [0, 20, 40, 60, 80].map((d) => onTable(square, 60, 180 - d));
    rows.slice(1).forEach((r, i) => {
      expect(r.scale).toBeLessThan(rows[i]!.scale);
      expect(rows[i]!.y - r.y).toBeLessThan(i === 0 ? 20 : rows[i - 1]!.y - rows[i]!.y);
    });
  });

  it('keeps the paper\'s sides straight: a flat column is a straight line on the screen', () => {
    for (const table of [square, turnedTable]) {
      const points = [0, 30, 60, 90, 120].map((d) => onTable(table, 40, 180 - d));
      const slope = (points[4]!.x - points[0]!.x) / (points[4]!.y - points[0]!.y);
      for (const p of points) expect(points[0]!.x + slope * (p.y - points[0]!.y)).toBeCloseTo(p.x, 6);
    }
  });

  it('finds the flat point back from the screen point, turned or not', () => {
    for (const table of [square, turnedTable]) {
      for (const [x, y] of [[10, 170], [300, 100], [160, 92]] as const) {
        const flat = offTable(table, x, y);
        const back = onTable(table, flat.x, flat.y);
        expect(back.x).toBeCloseTo(x, 6);
        expect(back.y).toBeCloseTo(y, 6);
      }
    }
  });

  it('turns the map a little: its far edge rises to the right, and words on it turn with it', () => {
    expect(TABLE.turn).toBeLessThan(0);
    expect(Math.abs(TABLE.turn)).toBeLessThan(0.2);
    const left = onTable(turnedTable, 60, 100), right = onTable(turnedTable, 260, 100);
    expect(right.y).toBeLessThan(left.y);
    expect(angleOnTable(turnedTable, 160, 100)).toBeLessThan(0);
    expect(angleOnTable(square, 160, 100)).toBeCloseTo(0, 6);
  });
});

describe('a flat paper on its table', () => {
  it('is drawn in whole cells down to the screen\'s foot, round all its turned far corners', () => {
    const flat = { x: 37, y: 92, w: 246, h: 88 };
    const drawn = paperOnTable(flat);
    const table = tableOf(flat);
    expect(drawn.y + drawn.h).toBe(180);
    expect(Number.isInteger(drawn.x) && Number.isInteger(drawn.y) && Number.isInteger(drawn.w)).toBe(true);
    const far = drawnBox(table, { ...flat, h: 0 });
    expect(drawn.y).toBeLessThanOrEqual(far.y);
    expect(drawn.x).toBeLessThanOrEqual(far.x);
    expect(drawn.x + drawn.w).toBeGreaterThanOrEqual(far.x + far.w);
    expect(drawn.h).toBeLessThan(flat.h);
  });
});
