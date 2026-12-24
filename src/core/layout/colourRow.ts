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

/** The page that holds `focus` (or the last dot): its first dot, how many it has, and how many places it is laid out for. */
export function rowPage(dots: number, focus: number): { first: number; count: number; shown: number } {
  const per = ROW_LAYOUT.perPage;
  const first = Math.floor(Math.max(0, Math.min(dots - 1, focus)) / per) * per;
  return { first, count: Math.max(0, Math.min(per, dots - first)), shown: Math.min(per, Math.max(1, dots)) };
}

/** The page of `dots` that holds `focus` (the awaited dot, or the last one when every dot is played), laid out in `area`. */
export function colourRowLayout(dots: number, focus: number, area: { x: number; y: number; width: number; height: number }): ColourRowLayout {
  const per = ROW_LAYOUT.perPage;
  const { first, count, shown } = rowPage(dots, focus);
  const cell = area.width / Math.min(per, Math.max(1, dots));
  const radius = Math.max(4, Math.min((cell * ROW_LAYOUT.dotOfCell) / 2, (area.height * ROW_LAYOUT.dotOfHeight) / 2));
  const left = area.x + (area.width - cell * shown) / 2;
  const lineY = area.y + area.height * 0.42;
  return {
    radius, first, count, lineY, markY: lineY + radius * 1.45, left: left + cell * 0.2, right: left + cell * (shown - 0.2),
    dots: Array.from({ length: count }, (_, i) => ({ x: left + cell * (i + 0.5), y: lineY })),
  };
}

/** A bead of the line over the row: one for each phrase of a song (ft_1_61 rule 12). */
export interface BeadPlace { readonly x: number; readonly y: number; readonly r: number }
/** The share of the sheet's height the beads take from the row at its top. */
export const BEADS_SHARE = 0.12;

/** The beads of `count` phrases in the middle of the sheet's top, the one played now (`current`) bigger. */
export function beadPlaces(count: number, current: number, area: { x: number; y: number; width: number; height: number }): BeadPlace[] {
  const r = Math.min(area.width * 0.0125, area.height * BEADS_SHARE * 0.25);
  const step = r * 4;
  const y = area.y + area.height * BEADS_SHARE * 0.6;
  return Array.from({ length: count }, (_, i) => ({ x: area.x + area.width / 2 + (i - (count - 1) / 2) * step, y, r: i === current ? r * 1.6 : r }));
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
    case 'square': return ring(4, r * Math.SQRT2 * 0.9, Math.PI / 4);
    case 'triangle': return ring(3, r * 1.15, up).map(([x, y]) => [x, y + r * 0.2] as const);
    case 'diamond': return ring(4, r, up);
    case 'pentagon': return ring(5, r, up);
    case 'hexagon': return ring(6, r, 0);
    case 'star': return ring(10, 1, up).map((_, i) => {
      const a = up + (i * Math.PI) / 5;
      const radius = i % 2 === 0 ? r : r * 0.5;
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

/** The pointer from the awaited bubble down to its key: dash segments [x1, y1, x2, y2], the arrowhead's three corners, a line width. */
export interface KeyPointer {
  readonly dashes: readonly (readonly [number, number, number, number])[];
  readonly head: readonly [number, number, number, number, number, number];
  readonly width: number;
}

/** Dash and gap lengths, the arrowhead's length (its half width over that) and the line's width, in bubble radii; the pointer starts this far under the bubble's centre. */
export const KEY_POINTER = { dash: 0.35, gap: 0.25, head: 0.55, headHalf: 0.5, width: 0.12, start: 1.3 } as const;

/**
 * Kiur's pointer from the awaited bubble (centre `from`, radius `r`) to the key it asks for, whose top middle is at `to` (ft_1_61
 * rule 9, the on-screen keys shown): a dashed line, then an arrowhead pointing straight down, its tip on `to`, so it reads as
 * "press here" wherever the key is. Null when `to` is not below the bubble.
 */
export function keyPointer(from: { x: number; y: number }, r: number, to: { x: number; y: number }): KeyPointer | null {
  const start = { x: from.x, y: from.y + r * KEY_POINTER.start };
  const head = r * KEY_POINTER.head;
  const base = { x: to.x, y: to.y - head };
  const dx = base.x - start.x;
  const dy = base.y - start.y;
  const line = Math.hypot(dx, dy);
  if (dy <= 0 || line <= 0) return null;
  const ux = dx / line;
  const uy = dy / line;
  const dashes: [number, number, number, number][] = [];
  for (let at = 0; at < line; at += r * (KEY_POINTER.dash + KEY_POINTER.gap)) {
    const end = Math.min(line, at + r * KEY_POINTER.dash);
    dashes.push([start.x + ux * at, start.y + uy * at, start.x + ux * end, start.y + uy * end]);
  }
  const half = head * KEY_POINTER.headHalf;
  return { dashes, head: [to.x, to.y, base.x - half, base.y, base.x + half, base.y], width: Math.max(2, r * KEY_POINTER.width) };
}

/** A page x (the on-screen keys are page elements) as a scene x, for a canvas at `canvas` on the page drawn `sceneWidth` wide. */
export function sceneXOfPage(pageX: number, canvas: { left: number; width: number }, sceneWidth: number): number {
  return canvas.width <= 0 ? 0 : ((pageX - canvas.left) * sceneWidth) / canvas.width;
}
