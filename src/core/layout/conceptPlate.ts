/**
 * Where a concept character's level shows over its exchange (ft_1_52 rule 8): a plate at the parchment's top left (the
 * concept's mark on a small staff, the student's level as a number, a dot a level of the ladder), and the oak leaf over the
 * first bar of a made question, with ▲ beside it for one of the next level's. Everything keeps clear of the first line's
 * clef and notes: where they reach high both shrink. Pure; layout pixels of the staff it stands over.
 */
import type { StaffLayout } from './staffTypes.ts';

export interface PlateDot {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** A level reached, the next one, or one after it. */
  readonly state: 'reached' | 'next' | 'ahead';
}

export interface ConceptPlate {
  /** The room the whole plate takes. */
  readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  /** The small staff's lines and the mark's heads on it. */
  readonly lines: readonly { readonly x1: number; readonly x2: number; readonly y: number }[];
  readonly heads: readonly { readonly x: number; readonly y: number; readonly rx: number; readonly ry: number }[];
  /** The level's number: its left edge, its middle and its font size. */
  readonly number: { readonly x: number; readonly y: number; readonly size: number };
  readonly dots: readonly PlateDot[];
}

export interface MadeMark {
  /** The leaf's outline and its rib, and the box they lie in. */
  readonly leaf: readonly { readonly x: number; readonly y: number }[];
  readonly rib: { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number };
  readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  /** ▲ beside it (its tip and foot), only for a question of the next level's. */
  readonly up: { readonly x: number; readonly top: number; readonly bottom: number; readonly half: number } | null;
}

/** Sizes in the plate's unit, a share of the parchment's height, so the plate is the same whatever pair is asked: the plate's height, the leaf's, and the gaps between the edge, the plate, the leaf and the notes. */
const PLATE = { height: 1.3, leaf: 1.4, gap: 0.45, edge: 1.4, unit: 1 / 19 } as const;
/** How far the plate and the leaf may shrink together where the notes reach high. */
const SMALLEST = 0.55;
/** A concept's mark by its ladder: heads on the small staff, by their place on it (0 the bottom line, 1 the space over it). */
export const CONCEPT_MARKS: Readonly<Record<string, readonly number[]>> = { intervals: [0, 1, 4] };

/** The highest ink of a line's first staff between `from` and `to` (every note's head and stem, and the staff's top line). */
function inkTop(layout: StaffLayout, from = -Infinity, to = Infinity): number {
  const line = layout.systems[0]!;
  const tops = layout.notes.filter((n) => n.system === 0 && n.staff === 0 && n.x + n.headRx >= from && n.x - n.headRx <= to)
    .map((n) => Math.min(n.y - n.headRy, n.stem ? Math.min(n.stem.y1, n.stem.y2) : Infinity));
  return Math.min(line.topLineY, ...tops);
}

const clefTop = (layout: StaffLayout): number => Math.min(...layout.clefs.filter((c) => c.system === 0 && c.staff === 0).map((c) => c.y));

/** The unit both are drawn in, less where the room over the clef and the first line's notes is too low. */
function unitOf(layout: StaffLayout, height: number): number {
  const full = height * PLATE.unit;
  const plate = PLATE.edge + PLATE.height + PLATE.gap;
  return Math.max(SMALLEST * full, Math.min(full, clefTop(layout) / plate, inkTop(layout) / (plate + PLATE.leaf + PLATE.gap)));
}

/** The plate over `layout`, a staff in a parchment `height` tall, for `level` of a ladder of `top` levels. */
export function conceptPlate(layout: StaffLayout, height: number, ladder: string, level: number, top: number): ConceptPlate {
  const u = unitOf(layout, height);
  const left = layout.staffLines[0]!.x1;
  const h = PLATE.height * u;
  // two lines of two staves leave the least room: there the plate moves up to the parchment's edge
  const y = Math.max(0, Math.min(PLATE.edge * u, clefTop(layout) - h - PLATE.gap * u, inkTop(layout) - h - (PLATE.leaf + 2 * PLATE.gap) * u));
  const step = h / 8;
  const heads = CONCEPT_MARKS[ladder] ?? [];
  const w = heads.length * 0.85 * u + 0.4 * u;
  const middle = y + h / 2;
  const number = { x: left + w + 0.6 * u, y: middle, size: Math.round(1.7 * u) };
  // room for two digits, so the dots stand still from level 9 to 10
  const dotsFrom = number.x + 2.7 * u;
  const pitch = 0.95 * u;
  const dots = Array.from({ length: top }, (_, i): PlateDot => ({
    x: dotsFrom + i * pitch, y: middle, r: 0.3 * u, state: i < level ? 'reached' : i === Math.max(0, Math.floor(level)) ? 'next' : 'ahead',
  }));
  return {
    box: { x: left, y, w: dotsFrom + (top - 1) * pitch + 0.3 * u - left, h },
    lines: Array.from({ length: 5 }, (_, i) => ({ x1: left, x2: left + w, y: y + (i * h) / 4 })),
    heads: heads.map((at, i) => ({ x: left + 0.6 * u + i * 0.85 * u, y: y + h - at * step, rx: step * 1.6, ry: step * 1.05 })),
    number,
    dots,
  };
}

/** Half an oak leaf's outline, foot to tip: how far along the rib and how far out from it, in shares of its length. */
const LOBES: readonly (readonly [number, number])[] = [[0.14, 0.05], [0.24, 0.2], [0.36, 0.22], [0.42, 0.12], [0.52, 0.29], [0.66, 0.28], [0.7, 0.15], [0.8, 0.22], [0.92, 0.1]];

/** The leaf over the question's first note, clear of the notes under it. */
export function madeMark(layout: StaffLayout, height: number, up: boolean): MadeMark {
  const u = unitOf(layout, height);
  const size = PLATE.leaf * u;
  const first = layout.notes.filter((n) => n.system === 0 && n.staff === 0).reduce((x, n) => Math.min(x, n.x), layout.bars[0]!.x + layout.bars[0]!.width);
  const x = first - size;
  const width = size * (up ? 1.9 : 1);
  const y = inkTop(layout, x, x + width) - PLATE.gap * u - size;
  const foot = { x: x + 0.08 * size, y: y + 0.94 * size };
  const tip = { x: x + 0.9 * size, y: y + 0.08 * size };
  const along = { x: tip.x - foot.x, y: tip.y - foot.y };
  // a point `at` along the rib and `out` to one side of it
  const point = (at: number, out: number) => ({ x: foot.x + along.x * at - along.y * out, y: foot.y + along.y * at + along.x * out });
  const leaf = [point(0.1, 0), ...LOBES.map(([at, out]) => point(at, out)), point(1, 0), ...[...LOBES].reverse().map(([at, out]) => point(at, -out))];
  return {
    leaf,
    rib: { x1: foot.x, y1: foot.y, x2: point(0.86, 0).x, y2: point(0.86, 0).y },
    box: { x, y, w: width, h: size },
    up: up ? { x: x + size * 1.5, top: y + 0.3 * size, bottom: y + 0.8 * size, half: 0.3 * size } : null,
  };
}
