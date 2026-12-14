/**
 * Where the dots of the colour row sit (ft_1_61 rule 9): one row across the middle of the area, as big as the area allows
 * and at most `ROW_LAYOUT.perPage` to a page; the page turns when the awaited dot is on the next. Pure: the screen draws
 * what this places, in screen pixels.
 */
import type { DotShape } from '../young/colours';
export const ROW_LAYOUT = {
  /** At most this many dots on a page. */
  perPage: 8,
  /** A dot's width over its cell's, and its height at most over the area's. */
  dotOfCell: 0.72,
  dotOfHeight: 0.32,
} as const;

export interface RowDotPlace {
  readonly x: number;
  readonly y: number;
}

export interface ColourRowLayout {
  readonly radius: number;
  /** The first dot of the page shown and how many it shows. */
  readonly first: number;
  readonly count: number;
  /** Places of the page's dots, `first` onwards. */
  readonly dots: readonly RowDotPlace[];
  /** The line the dots sit on, and where the ticks go under them. */
  readonly lineY: number;
  readonly markY: number;
  readonly left: number;
  readonly right: number;
}

/** The page of `dots` that holds `focus` (the awaited dot, or the last one when every dot is played), laid out in `area`. */
export function colourRowLayout(dots: number, focus: number, area: { x: number; y: number; width: number; height: number }): ColourRowLayout {
  const per = ROW_LAYOUT.perPage;
  const at = Math.max(0, Math.min(dots - 1, focus));
  const first = Math.floor(at / per) * per;
  const count = Math.max(0, Math.min(per, dots - first));
  const cell = area.width / Math.min(per, Math.max(1, dots));
  const radius = Math.max(4, Math.min((cell * ROW_LAYOUT.dotOfCell) / 2, (area.height * ROW_LAYOUT.dotOfHeight) / 2));
  const shown = Math.min(per, Math.max(1, dots));
  const left = area.x + (area.width - cell * shown) / 2;
  const lineY = area.y + area.height * 0.42;
  return {
    radius, first, count, lineY, markY: lineY + radius * 1.7, left: left + cell * 0.2, right: left + cell * (shown - 0.2),
    dots: Array.from({ length: count }, (_, i) => ({ x: left + cell * (i + 0.5), y: lineY })),
  };
}

export type Point = readonly [number, number];

/** The outline of a dot's shape (the colour-blind set's, or a circle) round its centre, `r` its radius, as points. */
export function shapePoints(shape: DotShape, cx: number, cy: number, r: number): Point[] {
  const ring = (n: number, radius: number, turn: number): Point[] =>
    Array.from({ length: n }, (_, i) => {
      const a = turn + (i * 2 * Math.PI) / n;
      return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)] as const;
    });
  const up = -Math.PI / 2;
  switch (shape) {
    case 'circle': return ring(48, r, 0);
    case 'square': return ring(4, r * 1.12, Math.PI / 4);
    case 'triangle': return ring(3, r * 1.25, up).map(([x, y]) => [x, y + r * 0.2] as const);
    case 'diamond': return ring(4, r * 1.15, up);
    case 'pentagon': return ring(5, r * 1.08, up);
    case 'hexagon': return ring(6, r * 1.05, 0);
    case 'star': return ring(10, 1, up).map((_, i) => {
      const a = up + (i * Math.PI) / 5;
      const radius = i % 2 === 0 ? r * 1.2 : r * 0.55;
      return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)] as const;
    });
  }
}

/** The part of a closed outline below the level `y` (screen y grows down): what a bubble filled up to `y` shows. */
export function clipBelow(points: readonly Point[], y: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const aIn = a[1] >= y;
    const bIn = b[1] >= y;
    if (aIn) out.push(a);
    if (aIn !== bIn) {
      const t = (y - a[1]) / (b[1] - a[1]);
      out.push([a[0] + t * (b[0] - a[0]), y]);
    }
  }
  return out;
}

/** The level a bubble of this outline is filled to, `fill` 0 (empty) to 1 (full), from its lowest point up. */
export function fillLevel(points: readonly Point[], fill: number): number {
  const ys = points.map((p) => p[1]);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return bottom - (bottom - top) * Math.min(1, Math.max(0, fill));
}
