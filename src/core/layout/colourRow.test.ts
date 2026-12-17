// Covers ft_1_61.AC7 (the colour row lays out its dots in one row, a page at a time) and ft_1_61.AC12 (Kiur's pointer to the key).
import { describe, expect, it } from 'vitest';
import { clipBelow, colourRowLayout, fillLevel, KEY_POINTER, keyPointer, ROW_LAYOUT, sceneXOfPage, shapePoints } from './colourRow';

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

describe('Kiur points at the key (ft_1_61.AC12)', () => {
  it('ft_1_61.AC12 runs a dashed line from under the bubble to an arrowhead pointing down, its tip on the key', () => {
    const pointer = keyPointer({ x: 100, y: 100 }, 20, { x: 300, y: 400 })!;
    expect(pointer.head.slice(0, 2)).toEqual([300, 400]);
    const [x1, y1] = pointer.dashes[0]!;
    expect(x1).toBe(100);
    expect(y1).toBe(100 + 20 * KEY_POINTER.start);
    // the arrowhead points straight down at the key, and the last dash stops at its base
    const [, , bx, by, cx, cy] = pointer.head;
    expect(by).toBe(cy);
    expect((bx + cx) / 2).toBe(300);
    expect(by).toBe(400 - 20 * KEY_POINTER.head);
    const last = pointer.dashes[pointer.dashes.length - 1]!;
    expect(last[3]).toBeLessThanOrEqual(by + 1e-9);
    expect(pointer.width).toBeGreaterThanOrEqual(2);
  });

  it('ft_1_61.AC12 draws nothing when the key is not below the bubble', () => {
    expect(keyPointer({ x: 100, y: 100 }, 20, { x: 100, y: 120 })).toBeNull();
  });

  it('ft_1_61.AC12 places a page x on the scene when the canvas is drawn smaller or larger', () => {
    expect(sceneXOfPage(150, { left: 50, width: 480 }, 960)).toBe(200);
    expect(sceneXOfPage(150, { left: 50, width: 0 }, 960)).toBe(0);
  });
});
