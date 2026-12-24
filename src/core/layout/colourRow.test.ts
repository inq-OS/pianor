// Covers ft_1_61.AC7 (the colour row lays out its dots in one row, a page at a time) and ft_1_61.AC14 (Kiur's pointer to the key).
import { describe, expect, it } from 'vitest';
import { clipBelow, colourRowLayout, fillLevel, KEY_POINTER, keyPointer, ROW_LAYOUT, type RowDotPlace, sceneXOfPage, shapePoints, stripesOf } from './colourRow';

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

describe('the stripes of the notes\' lengths (ft_1_61 rule 16)', () => {
  it('ft_1_61.AC21 each note takes as much of the row as it lasts, its stripe ending before the next bubble', () => {
    const beats = [0.5, 0.5, 1, 2];
    const row = colourRowLayout(4, 0, area, { beats, least: 1 });
    const [a, b, c, d] = row.dots as [RowDotPlace, RowDotPlace, RowDotPlace, RowDotPlace];
    expect(b.x - a.x).toBeCloseTo((c.x - b.x));
    expect(d.x - c.x).toBeCloseTo(2 * (c.x - b.x));
    expect(c.end).toBeLessThan(d.x - row.radius);
    // the shortest note is its bubble alone; a longer one's stripe grows with its length
    expect([a.end, b.end]).toEqual([undefined, undefined]);
    expect(d.end! - d.x - row.radius).toBeCloseTo(3 * (c.end! - c.x - row.radius));
    expect(d.end).toBeLessThanOrEqual(1600);
  });

  it('ft_1_61.AC21 notes all alike stand as they do without stripes', () => {
    const plain = colourRowLayout(6, 0, area), striped = colourRowLayout(6, 0, area, { beats: [1, 1, 1, 1, 1, 1], least: 1 });
    expect(striped.radius).toBeCloseTo(plain.radius);
    striped.dots.forEach((dot, i) => expect(dot.x).toBeCloseTo(plain.dots[i]!.x));
    expect(striped.dots.every((dot) => dot.end === undefined)).toBe(true);
  });

  it('ft_1_61.AC21 a phrase of beats alone shows a stripe to each, all alike, when the song has shorter notes', () => {
    const beats = [1, 1, 1, 1, 1, 1, 1, 1].map((b) => ({ beats: b }));
    const song = [beats, [1, 1, 1, 1, 1.5, 0.5, 2].map((b) => ({ beats: b }))];
    const row = colourRowLayout(8, 0, area, stripesOf(beats, song));
    const lengths = row.dots.map((dot) => dot.end! - dot.x - row.radius);
    expect(Math.min(...lengths)).toBeGreaterThan(row.radius * 0.5);
    expect(Math.max(...lengths)).toBeCloseTo(Math.min(...lengths));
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

describe('Kiur points at the key (ft_1_61.AC14)', () => {
  it('ft_1_61.AC14 runs a dashed line from under the bubble to an arrowhead pointing down, its tip on the key', () => {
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

  it('ft_1_61.AC14 draws nothing when the key is not below the bubble', () => {
    expect(keyPointer({ x: 100, y: 100 }, 20, { x: 100, y: 120 })).toBeNull();
  });

  it('ft_1_61.AC14 places a page x on the scene when the canvas is drawn smaller or larger', () => {
    expect(sceneXOfPage(150, { left: 50, width: 480 }, 960)).toBe(200);
    expect(sceneXOfPage(150, { left: 50, width: 0 }, 960)).toBe(0);
  });

  it('ft_1_61.AC24 in a song with two notes at once the second bubble hangs under the first, touching it, and all fits with Kiur\'s room over it', () => {
    const area = { x: 70, y: 100, width: 1760, height: 660 };
    for (const count of [3, 5, 8]) {
      const { dots, radius, lineY, markY } = colourRowLayout(count, 0, area, undefined, Array.from({ length: count }, (_, i) => i === 1));
      expect(dots.map((d) => d.y)).toEqual(dots.map(() => lineY));
      expect(dots.map((d) => d.under)).toEqual(dots.map((_, i) => (i === 1 ? lineY + 2 * radius : undefined)));
      expect(lineY - 2.2 * radius).toBeGreaterThan(area.y);
      expect(markY - lineY).toBeGreaterThan(3 * radius);
      expect(markY + 0.5 * radius).toBeLessThan(area.y + area.height * 0.9);
    }
  });
});
