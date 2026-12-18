import type { Inker, Inks } from './mapStages';

/**
 * The map's cartouche (ft_1_62 rule 6, the maintainer's call: in the manner of the engraved maps of the 1700s, kept compact
 * and inked, not coloured): round the legend in the sheet's corner, a C-scroll down its left side and along its foot rolled
 * into volutes, short acanthus leaves curling off them, a scallop shell under the foot's middle. Engraved in the map's sepia and light inks, the light ink on the shaded sides. Pure data, no Phaser.
 *
 * Shapes are laid out in a design space as wide as it is tall and drawn `TALL` times taller on the flat sheet, because the
 * table's view squashes the sheet's rows to half and less: so a volute reads round on the screen.
 */

/** How much taller than wide the shapes are drawn on the flat sheet. */
const TALL = 2.1;

/** How far the cartouche reaches out of the legend's box (fine pixels of the flat sheet): left of it and under it. */
export const CARTOUCHE = { side: 64, foot: 54 } as const;

interface Mark {
  readonly id: number;
  /** Its shading: below 0 lit (from the upper left), above it in shade. */
  readonly tone: number;
  /** A line engraved in it (a rib, a fold, a leaf's vein). */
  readonly line?: boolean;
}

type Pt = { u: number; v: number };

/** The flat pixels the cartouche covers, the front-most shape's mark on each. */
class Sketch {
  readonly marks = new Map<number, Mark & { x: number; y: number }>();
  private next = 1;
  id(): number {
    return this.next++;
  }
  /** Mark the design point (`u`, `v`): the `TALL` flat rows it stands for. */
  put(u: number, v: number, mark: Mark): void {
    const x = Math.round(u), y0 = Math.round(v * TALL);
    for (let k = 0; k < TALL; k++) {
      const y = y0 + k;
      const key = (y + 4096) * 16384 + (x + 4096);
      const was = this.marks.get(key);
      // a later shape lies over an earlier one; an engraved line keeps over its own shape
      if (was && was.id === mark.id && was.line && !mark.line) continue;
      this.marks.set(key, { ...mark, x, y });
    }
  }
}

const LIGHT = { u: -0.6, v: -0.8 };

/**
 * A band along `path` (t from 0 to 1, design space) `width(t)` across: shaded across its breadth, lit on the side toward
 * the upper left. `lines` engraves a line across it every so often (a fold, the scroll's turns).
 */
function band(sketch: Sketch, path: (t: number) => Pt, width: (t: number) => number, lines = 0, twist = 0, groove = false): void {
  const id = sketch.id();
  let length = 0;
  for (let k = 1; k <= 40; k++) {
    const a = path((k - 1) / 40), b = path(k / 40);
    length += Math.hypot(b.u - a.u, b.v - a.v);
  }
  const steps = Math.max(8, Math.ceil(length * 3));
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, c = path(t), d = path(Math.min(1, t + 1 / steps)), e = path(Math.max(0, t - 1 / steps));
    const du = d.u - e.u, dv = d.v - e.v, n = Math.hypot(du, dv) || 1;
    const nu = -dv / n, nv = du / n;
    const half = Math.max(0.6, width(t) / 2);
    const fold = lines > 0 && Math.abs(((t * lines) % 1) - 0.5) < 0.5 / (length / lines);
    // a twisted ribbon turns its other face to the light every so often
    const face = twist > 0 && Math.floor(t * twist) % 2 === 1 ? -1 : 1;
    for (let s = -half; s <= half; s += 0.4) {
      const across = (s / half) * face;
      const tone = -(nu * across * LIGHT.u + nv * across * LIGHT.v) + Math.abs(across) * 0.35;
      // a scroll is a carved moulding: a groove runs along it, a third in from its lit side
      const cut = groove && half > 2.5 && Math.abs(across + 0.3) < 0.4 / half;
      sketch.put(c.u + nu * s, c.v + nv * s, { id, tone, line: fold || cut });
    }
  }
}

/** A volute: a spiral round (`cu`, `cv`) from radius `from` to `to` over `turns`, starting at angle `a0`, `way` round. */
function spiral(cu: number, cv: number, from: number, to: number, turns: number, a0: number, way: 1 | -1): (t: number) => Pt {
  return (t) => {
    const a = a0 + way * t * turns * Math.PI * 2, r = from + (to - from) * t;
    return { u: cu + Math.cos(a) * r, v: cv + Math.sin(a) * r };
  };
}

/** A smooth curve through the points `p` (Catmull-Rom), t from 0 to 1. */
function curve(p: readonly Pt[]): (t: number) => Pt {
  return (t) => {
    const n = p.length - 1, f = Math.min(n - 1e-9, Math.max(0, t * n)), i = Math.floor(f), s = f - i;
    const p0 = p[Math.max(0, i - 1)]!, p1 = p[i]!, p2 = p[i + 1]!, p3 = p[Math.min(n, i + 2)]!;
    const cr = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (-a + 3 * b - 3 * c + d) * s * s * s);
    return { u: cr(p0.u, p1.u, p2.u, p3.u), v: cr(p0.v, p1.v, p2.v, p3.v) };
  };
}

/** An acanthus leaf along `path`: widest past its middle, its edge cut into lobes, a vein down its middle. */
function leaf(sketch: Sketch, path: (t: number) => Pt, wide: number, lobes = 3): void {
  band(sketch, path, (t) => wide * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.6) * (0.5 + 0.5 * Math.abs(Math.cos(t * lobes * Math.PI))));
  const id = sketch.id();
  for (let k = 0; k <= 60; k++) {
    const t = 0.08 + (k / 60) * 0.75, c = path(t);
    sketch.put(c.u, c.v, { id, tone: 0, line: true });
  }
}

/** A scallop shell hinged at (`cu`, `cv`), fanning `r` out about the angle `toward`: ribs alternately lit and shaded. */
function shell(sketch: Sketch, cu: number, cv: number, r: number, toward: number): void {
  const id = sketch.id(), ribs = 7, spread = Math.PI * 0.75;
  for (let a = -spread / 2; a <= spread / 2; a += 0.02) {
    const rib = ((a + spread / 2) / spread) * ribs, along = rib % 1;
    const rim = r * (0.9 + 0.1 * Math.sin(along * Math.PI));
    for (let d = 1.2; d <= rim; d += 0.35) {
      const ang = toward + a;
      const groove = along < 0.1 || along > 0.9;
      sketch.put(cu + Math.cos(ang) * d, cv + Math.sin(ang) * d, { id, tone: along < 0.5 ? -0.6 : 0.2, line: groove && d > rim * 0.25 });
    }
  }
}

/** An acanthus leaf out of (`u`, `v`) toward the angle `a`, `long` and `wide`, its tip curling `curl` round. */
function fronds(sketch: Sketch): (u: number, v: number, a: number, long: number, wide: number, curl: number, lobes?: number) => void {
  return (u, v, a, long, wide, curl, lobes = 4) => {
    const pts: Pt[] = [{ u, v }];
    for (let k = 1; k <= 5; k++) {
      const s = k / 5, ang = a + curl * s * s * s, prev = pts[k - 1]!;
      pts.push({ u: prev.u + (Math.cos(ang) * long) / 5, v: prev.v + (Math.sin(ang) * long) / 5 });
    }
    leaf(sketch, curve(pts), wide, lobes);
  };
}

/**
 * Engrave the cartouche round the legend whose box runs from (`l`, `t`) to (`r`, `b`) on the flat sheet (fine
 * pixels); its swag ends at `right` (the frame's inner rule, or the box's side).
 */
export function inkCartouche(inker: Inker, inks: Inks, l: number, t: number, r: number, b: number): void {
  const sketch = new Sketch();
  const T = t / TALL, B = b / TALL, h = B - T;
  const col = l - 9, floor = B + 8, mid = (l + r) / 2;
  const frond = fronds(sketch);
  // short acanthus leaves curling back off the head and the corner volutes, one off the scroll's end
  frond(col - 13, T + 15, Math.PI * 1.15, 30, 17, -1.6, 3);
  frond(col - 13, floor - 6, Math.PI * 0.88, 30, 17, 1.6, 3);
  frond(col - 4, floor + 3, Math.PI * 0.62, 20, 12, 1.4, 2);
  frond(r - 11, floor + 2, Math.PI * 0.35, 18, 11, 1.4, 2);
  // the scallop shell under the foot's middle, opening down: the cartouche's keystone
  shell(sketch, mid, floor + 2, 14, Math.PI * 0.5);
  // the C-scroll down the legend's left side and along its foot, rolled into volutes at its head, its corner and its end
  const head = spiral(col - 9, T + 12, 1.5, 13, 1.2, Math.PI * 0.2, -1);
  const corner = spiral(col - 5, floor - 9, 11, 1.5, 1.1, Math.PI * 0.6, -1);
  const end = spiral(r - 11, floor - 6, 9, 1.5, 1.1, Math.PI * 0.5, -1);
  const thick = 9;
  band(sketch, (s) => head(s), (s) => 1.5 + s * (thick - 1.5), 0, 0, true);
  band(sketch, curve([head(1), { u: col + 1, v: T + h * 0.4 }, { u: col - 1, v: T + h * 0.7 }, corner(0)]), (s) => thick + Math.sin(Math.PI * s), 0, 0, true);
  band(sketch, (s) => corner(s), (s) => thick - s * (thick - 1.5), 0, 0, true);
  band(sketch, curve([corner(0.12), { u: l + (r - l) * 0.3, v: floor + 1 }, { u: l + (r - l) * 0.65, v: floor }, end(0)]), (s) => thick - Math.sin(Math.PI * s), 0, 0, true);
  band(sketch, (s) => end(s), (s) => thick - s * (thick - 1.5), 0, 0, true);
  engrave(sketch, inker, inks);
}

/** How far the corner piece's scroll runs along the frame's top and down its left side, and how far all of it reaches across and down (fine pixels of the flat sheet). */
export const CORNER = { along: 52, down: 48, reach: 64, deep: 70 } as const;

/**
 * The same work in the sheet's far left corner, the one that curls up (the maintainer asked for it to match the
 * legend's, kept small): a gilded volute in the frame's corner, its scroll running a short way along the top rule and
 * down the left one into small volutes, an acanthus leaf off it toward the sheet's middle.
 * (`l`, `t`) is the corner of the frame's inner rules (fine pixels).
 */
export function inkCorner(inker: Inker, inks: Inks, l: number, t: number): void {
  const sketch = new Sketch();
  const T = t / TALL, D = CORNER.down / TALL;
  fronds(sketch)(l + 12, T + 9, Math.PI * 0.22, 26, 14, 1.4, 3);
  const heart = spiral(l + 10, T + 6, 5, 1.5, 1, Math.PI * 1.2, 1);
  const top = spiral(l + CORNER.along - 7, T + 4, 1.5, 6, 1.1, Math.PI * 0.6, 1);
  const side = spiral(l + 5, T + D - 5, 1.5, 6, 1.1, Math.PI * 1.9, -1);
  const thick = 5;
  band(sketch, (s) => heart(s), (s) => thick - s * (thick - 1.5), 0, 0, true);
  band(sketch, curve([heart(0), { u: l + 30, v: T + 2 }, top(1)]), (s) => thick - s * 1.5, 0, 0, true);
  band(sketch, (s) => top(s), (s) => 1.5 + s * 2, 0, 0, true);
  band(sketch, curve([heart(0.05), { u: l + 3, v: T + D * 0.5 }, side(1)]), (s) => thick - s * 1.5, 0, 0, true);
  band(sketch, (s) => side(s), (s) => 1.5 + s * 2, 0, 0, true);
  engrave(sketch, inker, inks);
}

/** Engrave what `sketch` holds in the map's own two inks: every shape's edge in sepia (two rows where it runs across, as
 * the view squashes the rows) and its lines, its shaded side in the light ink, as the map's hills are; the rest bare
 * paper. */
function engrave(sketch: Sketch, inker: Inker, inks: Inks): void {
  const at = (x: number, y: number) => sketch.marks.get((y + 4096) * 16384 + (x + 4096));
  for (const m of sketch.marks.values()) {
    const { x, y } = m;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 2], [0, -2]].some(([dx, dy]) => at(x + dx!, y + dy!)?.id !== m.id);
    if (edge || m.line) inker.ink(x, y, inks.sepia);
    else if (m.tone > 0.3) inker.ink(x, y, inks.light);
  }
}
