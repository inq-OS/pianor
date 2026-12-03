import type { ChordRing, ChordWheelLayout } from '../../../core/layout/chordWheel';
import { createBitmap, type Bitmap } from './bitmap';
import { boss, facing, handle, hash, LINE, pixelAt, REACH, tieBow, wobbleAt, wood, type Pixel } from './circleArt';
import { C } from './palette';

/**
 * The chord wheel (ft_1_43): the circle of fifths' helm regrown into three rings of chords with the chosen key at the top.
 * The hub's boss pressed in; a paper disc round it with the key's brass plate under the I; the major ring with the helm's
 * spokes across it; the minor ring in half steps parted by thin lines (no spoke runs through a minor standing between two
 * majors); the wooden rim with a brass plate over each major for its diminished chord, and the helm's handles. A frame in
 * the wood's dark line holds the key's chords at the top, the cells outside it a tone darker; the chords leading into the
 * key's are edged in the bow's red; the chord sounding is gold. Drawn as the helm of `circleArt.ts`, original to this project.
 */

export interface ChordWheelMarks {
  /** The cell whose chord sounds or was played: gold. */
  lit: { kind: ChordRing; offset: number } | null;
  /** Where the piece's key stands from the top, in half steps (a major's even place), for the red bow on the rim; or none. */
  marked: number | null;
}

const SECTOR = Math.PI / 6;
const HALF = Math.PI / 12;
/** The window's cells by ring: where they stand from the top in half steps. */
const WINDOW: Readonly<Record<ChordRing, readonly number[]>> = { major: [-2, 0, 2], minor: [-1, 0, 1], dim: [0] };
/** A diminished chord's plate: its half width, and its half height (the framed one at the top holds three lines). */
const PLATE_HALF_WIDTH = 10.5;
const PLATE_HALF_HEIGHT = 5.5;
const TOP_PLATE_HALF_HEIGHT = 10;
const PLATE_EDGE = -0.5;
/** The key's plate on the paper disc, under the I. */
const KEY_PLATE = { w: 7.5, h: 4.5 };

function wrap(offset: number): number {
  const m = ((offset % 24) + 24) % 24;
  return m > 12 ? m - 24 : m;
}

/** The ring a pixel of the paper is on and where its cell stands from the top, or null off the rings. */
function cellOf(p: Pixel, layout: ChordWheelLayout): { kind: ChordRing; offset: number } | null {
  const { disc, major, minor } = layout.radii;
  if (p.r < disc || p.r > minor) return null;
  const halfSteps = (p.angle > Math.PI ? p.angle - 2 * Math.PI : p.angle) / HALF;
  if (p.r < major) return { kind: 'major', offset: wrap(2 * Math.round(halfSteps / 2)) };
  return { kind: 'minor', offset: wrap(Math.round(halfSteps)) };
}

const isIn = (cell: { kind: ChordRing; offset: number } | null) => cell !== null && WINDOW[cell.kind].includes(cell.offset);

function roleAt(layout: ChordWheelLayout, cell: { kind: ChordRing; offset: number }): 'window' | 'secondary' | null {
  return layout.cells.find((c) => c.kind === cell.kind && c.offset === cell.offset)?.role ?? null;
}

const same = (a: { kind: ChordRing; offset: number } | null, b: { kind: ChordRing; offset: number } | null) => a !== null && b !== null && a.kind === b.kind && a.offset === b.offset;

/** The chord wheel, in art pixels: square, the wheel's middle at its middle, `REACH` past the edge for the handles and the bow. */
export function paintChordWheel(layout: ChordWheelLayout, marks: ChordWheelMarks): Bitmap {
  const { edge, minor } = layout.radii;
  const half = Math.ceil(edge) + REACH + 1;
  const size = half * 2 + 1;
  const b = createBitmap(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = pixelAt(x - half, y - half);
      const outer = wobbleAt(p.angle, edge);
      b.pixels[y * size + x] = p.r > outer + 0.5 ? handle(p, outer) : p.r > minor - 0.5 ? rim(p, layout, outer, marks) : inside(p, layout, marks);
    }
  }
  if (marks.marked !== null && marks.marked % 2 === 0) tieBow(b, half, edge, ((marks.marked / 2) + 12) % 12);
  return b;
}

/** The rim: wood lit on its upper left, a stud on each spoke, a brass plate over each major for its diminished chord. */
function rim(p: Pixel, layout: ChordWheelLayout, outer: number, marks: ChordWheelMarks): number {
  const { minor, edge } = layout.radii;
  if (p.r > outer - 0.5 || p.r < minor + 0.5) return LINE;
  const middle = (minor + edge) / 2;
  const step = Math.round(p.angle / SECTOR) % 12;
  const offset = wrap(2 * step);
  const sx = Math.sin(step * SECTOR) * middle;
  const sy = -Math.cos(step * SECTOR) * middle;
  const halfHeight = offset === 0 ? TOP_PLATE_HALF_HEIGHT : PLATE_HALF_HEIGHT;
  const inset = Math.min(PLATE_HALF_WIDTH - Math.abs(p.dx - sx), halfHeight - Math.abs(p.dy - sy), p.r - minor - PLATE_EDGE, edge - PLATE_EDGE - p.r);
  if (inset > -0.5) {
    if (inset < 0.5) return LINE;
    const lit = same(marks.lit, { kind: 'dim', offset });
    const framed = offset === 0;
    const [light, face, shade] = lit ? [C.goldLight, C.gold, C.goldDark] : framed ? [C.white, C.cream, C.buffLight] : [C.buffLight, C.buff, C.buffDark];
    if (inset < 1.5) return p.dy - sy > 1 || p.dx - sx > 2 ? shade : light;
    return face;
  }
  const stud = Math.hypot(p.off, p.along - middle);
  if (stud < 1.1) return stud < 0.5 ? C.goldLight : C.gold;
  if (stud < 1.8) return C.goldDark;
  const lit = facing(p.angle);
  let colour = p.r > middle ? wood(lit + 0.25) : wood(-lit - 0.15);
  if (hash(Math.round(p.angle * 20), Math.round(p.r)) > 0.88) colour = colour === C.brownLight ? C.brown : C.brownDark;
  return colour;
}

/** Inside the rim: the paper rings and their frame, the disc with the key's plate, the boss pressed in. */
function inside(p: Pixel, layout: ChordWheelLayout, marks: ChordWheelMarks): number {
  const { hub, disc, major, minor } = layout.radii;
  if (p.r < hub + 0.5) return boss(p, hub, true);
  const cell = cellOf(p, layout);
  // the frame: a pixel of a framed cell within a pixel and a half of one outside it (or of the disc under the frame)
  if (isIn(cell)) {
    const out = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([ox, oy]) => {
      const q = pixelAt(p.dx + ox!, p.dy + oy!);
      return q.r <= minor && !isIn(cellOf(q, layout));
    });
    if (out) return LINE;
  }
  if (p.r < disc - 0.5) {
    // the key's plate on the disc, under the I, and the helm's spokes across the rest of the disc
    const kx = layout.keyPlateAt.x - layout.cx;
    const ky = layout.keyPlateAt.y - layout.cy;
    const inset = Math.min(KEY_PLATE.w - Math.abs(p.dx - kx), KEY_PLATE.h - Math.abs(p.dy - ky));
    if (inset > -0.5) {
      if (inset < 0.5) return LINE;
      if (inset < 1.5) return p.dy - ky > 1 || p.dx - kx > 2 ? C.goldDark : C.goldLight;
      return C.gold;
    }
    if (p.along > 0 && Math.abs(p.off) < 1) return facing(p.spoke + (Math.sign(p.off) * Math.PI) / 2) > 0 ? C.brownLight : C.brown;
    return p.r < hub + 2 ? C.buffDark : C.buff;
  }
  if (Math.abs(p.r - disc) < 0.5 || Math.abs(p.r - major) < 0.5) return C.ink;
  if (!cell) return C.buff;
  // the spokes cross the major ring; the minor ring's cells are parted by thin lines halfway between two minors
  if (cell.kind === 'major' && p.along > 0 && Math.abs(p.off) < 1) return facing(p.spoke + (Math.sign(p.off) * Math.PI) / 2) > 0 ? C.brownLight : C.brown;
  if (cell.kind === 'minor') {
    const edgeAngle = (Math.round(p.angle / HALF - 0.5) + 0.5) * HALF;
    if (Math.abs(p.dx * Math.cos(edgeAngle) + p.dy * Math.sin(edgeAngle)) < 0.5) return C.buffDeep;
  }
  const role = roleAt(layout, cell);
  const edgeNear = cellEdge(p, cell, layout);
  if (same(marks.lit, cell)) return edgeNear ? C.goldDark : C.gold;
  // a chord leading into the key's: its cell edged in the bow's red
  if (role === 'secondary') return edgeNear ? C.red : C.cream;
  if (role !== 'window') return C.buffDark;
  return cell.kind === 'minor' ? C.buffLight : C.cream;
}

/** Whether a pixel of a cell lies within two pixels of its edge. */
function cellEdge(p: Pixel, cell: { kind: ChordRing; offset: number }, layout: ChordWheelLayout): boolean {
  const { disc, major, minor } = layout.radii;
  const [inner, outer, width] = cell.kind === 'major' ? [disc, major, SECTOR] : [major, minor, HALF];
  const centre = cell.offset * HALF;
  const off = Math.abs(p.dx * Math.cos(centre + width / 2) + p.dy * Math.sin(centre + width / 2));
  const off2 = Math.abs(p.dx * Math.cos(centre - width / 2) + p.dy * Math.sin(centre - width / 2));
  return p.r - inner < 2 || outer - p.r < 2 || off < 2.6 || off2 < 2.6;
}
