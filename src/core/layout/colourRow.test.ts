// Covers ft_1_61.AC7 (the colour row lays out its dots in one row, a page at a time).
import { describe, expect, it } from 'vitest';
import { clipBelow, colourRowLayout, fillLevel, ROW_LAYOUT, shapePoints } from './colourRow';

const area = { x: 0, y: 0, width: 1600, height: 600 };

describe('the colour row\'s layout (ft_1_61)', () => {
  it('ft_1_61.AC7 the dots sit in one row, evenly, inside the area, and do not touch', () => {
    const row = colourRowLayout(5, 0, area);
    expect(row.count).toBe(5);
    const xs = row.dots.map((d) => d.x);
    expect(new Set(row.dots.map((d) => d.y)).size).toBe(1);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeGreaterThan(2 * row.radius);
    expect(xs[0]! - row.radius).toBeGreaterThanOrEqual(0);
    expect(xs.at(-1)! + row.radius).toBeLessThanOrEqual(1600);
  });

  it('ft_1_61.AC7 a long tune shows a page at a time: the page that holds the awaited dot', () => {
    expect(colourRowLayout(12, 3, area)).toMatchObject({ first: 0, count: ROW_LAYOUT.perPage });
    expect(colourRowLayout(12, 9, area)).toMatchObject({ first: 8, count: 4 });
    // the same size of dot on both pages
    expect(colourRowLayout(12, 9, area).radius).toBe(colourRowLayout(12, 0, area).radius);
  });
});

describe('a bubble fills from the bottom up (ft_1_61)', () => {
  const area = (pts: readonly (readonly [number, number])[]) => Math.abs(pts.reduce((s, [x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length]!;
    return s + x * y2 - x2 * y;
  }, 0)) / 2;

  it('ft_1_61.AC9 half filled shows half a square, empty nothing, full all of it', () => {
    const square = shapePoints('square', 0, 0, 10);
    const whole = area(square);
    expect(area(clipBelow(square, fillLevel(square, 0.5)))).toBeCloseTo(whole / 2);
    expect(clipBelow(square, fillLevel(square, 0)).length < 3 || area(clipBelow(square, fillLevel(square, 0))) < 1e-9).toBe(true);
    expect(area(clipBelow(square, fillLevel(square, 1)))).toBeCloseTo(whole);
  });

  it('ft_1_61.AC8 every shape of the colour-blind set is a closed outline round its centre', () => {
    for (const shape of ['circle', 'square', 'triangle', 'diamond', 'pentagon', 'hexagon', 'star'] as const) {
      const pts = shapePoints(shape, 50, 50, 10);
      expect(pts.length).toBeGreaterThanOrEqual(3);
      expect(area(pts)).toBeGreaterThan(100);
    }
  });
});
