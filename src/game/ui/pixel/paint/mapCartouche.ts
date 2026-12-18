import type { Inker, Inks } from './mapStages';

/**
 * The map's cartouche (ft_1_62 rule 6, the maintainer's call: as lavish as the engraved maps of the 1700s, after a hand-coloured
 * one the maintainer showed): round the legend in the sheet's corner, a gilded C-scroll down its left side rolled into volutes
 * at both ends, acanthus leaves curling off them, a scallop shell on the scroll, and under the legend a rose swag hung from
 * the scroll to the frame, a spray of leaves dropping from its middle. Engraved in the sepia ink with hatching on the shaded
 * sides, then washed in the old colourists' tints: gilt, rose, leaf green. Pure data, no Phaser.
 *
 * Shapes are laid out in a design space as wide as it is tall and drawn `TALL` times taller on the flat sheet, because the
 * table's view squashes the sheet's rows to half and less: so a volute reads round on the screen.
 */

/** The washes' names, and their places: light, middle, dark. */
export type Wash = 'gilt' | 'rose' | 'leaf' | 'sky';
export type Washes = Readonly<Record<Wash, { readonly light: number; readonly mid: number; readonly dark: number }>>;

/** How much taller than wide the shapes are drawn on the flat sheet. */
const TALL = 2.4;

/** How far the cartouche reaches out of the legend's box (fine pixels of the flat sheet): left of it and under it. */
export const CARTOUCHE = { side: 88, foot: 58 } as const;

interface Mark {
  readonly id: number;
  readonly wash: Wash;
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
      // a later shape lies over an earlier one; an engraved line keeps over its own shape's wash
      if (was && was.id === mark.id && was.line && !mark.line) continue;
      this.marks.set(key, { ...mark, x, y });
    }
  }
}

const LIGHT = { u: -0.6, v: -0.8 };

/**
 * A band along `path` (t from 0 to 1, design space) `width(t)` across: shaded across its breadth, lit on the side toward
 * the upper left; `wash` its tint. `lines` engraves a line across it every so often (a fold, the scroll's turns).
 */
function band(sketch: Sketch, path: (t: number) => Pt, width: (t: number) => number, wash: Wash, lines = 0, twist = 0): void {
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
      // a gilded scroll is a carved moulding: a groove runs along it, a third in from its lit side
      const groove = wash === 'gilt' && half > 2.5 && Math.abs(across + 0.3) < 0.4 / half;
      sketch.put(c.u + nu * s, c.v + nv * s, { id, wash, tone, line: fold || groove });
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
  band(sketch, path, (t) => wide * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.6) * (0.5 + 0.5 * Math.abs(Math.cos(t * lobes * Math.PI))), 'leaf');
  const id = sketch.id();
  for (let k = 0; k <= 60; k++) {
    const t = 0.08 + (k / 60) * 0.75, c = path(t);
    sketch.put(c.u, c.v, { id, wash: 'leaf', tone: 0, line: true });
  }
}

/** A scallop shell hinged at (`cu`, `cv`), fanning `r` out about the angle `toward`: ribs alternately lit and shaded. */
function shell(sketch: Sketch, cu: number, cv: number, r: number, toward: number): void {
  const id = sketch.id(), ribs = 9, spread = Math.PI * 0.75;
  for (let a = -spread / 2; a <= spread / 2; a += 0.02) {
    const rib = ((a + spread / 2) / spread) * ribs, along = rib % 1;
    const rim = r * (0.9 + 0.1 * Math.sin(along * Math.PI));
    for (let d = 1.2; d <= rim; d += 0.35) {
      const ang = toward + a;
      const groove = along < 0.14 || along > 0.86;
      sketch.put(cu + Math.cos(ang) * d, cv + Math.sin(ang) * d, { id, wash: 'gilt', tone: along < 0.5 ? -0.6 : 0.2, line: groove && d > rim * 0.25 });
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

/** A rosette at (`cu`, `cv`), `r` across: five rose petals round a gilt bead. */
function rosette(sketch: Sketch, cu: number, cv: number, r: number): void {
  const id = sketch.id(), bead = sketch.id();
  for (let d = 0; d <= r; d += 0.35) {
    for (let a = 0; a < Math.PI * 2; a += 0.08) {
      const petal = Math.abs(Math.cos((a * 5) / 2));
      if (d > r * (0.55 + 0.45 * petal)) continue;
      const tone = (Math.cos(a) * LIGHT.u + Math.sin(a) * LIGHT.v) * (d / r);
      sketch.put(cu + Math.cos(a) * d, cv + Math.sin(a) * d, { id, wash: 'rose', tone: -tone, line: petal < 0.12 && d > r * 0.4 });
    }
  }
  for (let d = 0; d <= r * 0.32; d += 0.3) for (let a = 0; a < Math.PI * 2; a += 0.2) sketch.put(cu + Math.cos(a) * d, cv + Math.sin(a) * d, { id: bead, wash: 'gilt', tone: -0.5 });
}

/**
 * Engrave and wash the cartouche round the legend whose box runs from (`l`, `t`) to (`r`, `b`) on the flat sheet (fine
 * pixels); its swag ends at `right` (the frame's inner rule, or the box's side).
 */
export function inkCartouche(inker: Inker, inks: Inks & { readonly wash: Washes }, l: number, t: number, r: number, b: number): void {
  const sketch = new Sketch();
  const T = t / TALL, B = b / TALL, h = B - T;
  const col = l - 10, floor = B + 8;
  const frond = fronds(sketch);
  // the drapery: a blue cloth hung from the scroll's head, falling outside it in folds, gathered at the corner and its tail
  // blowing out and down
  band(sketch, curve([{ u: col - 16, v: T + 8 }, { u: col - 44, v: T + h * 0.3 }, { u: col - 36, v: T + h * 0.62 }, { u: col - 50, v: B }, { u: col - 24, v: floor - 4 }]), (s) => 18 - s * 6, 'sky', 8);
  band(sketch, curve([{ u: col - 24, v: floor - 4 }, { u: col - 46, v: floor + 6 }, { u: col - 40, v: floor + 18 }, { u: col - 58, v: floor + 26 }]), (s) => 11 - s * 6, 'sky', 4, 3);
  // acanthus at the head, fanning up and out, the tips curling over
  frond(col - 18, T + 12, Math.PI * 1.1, 42, 22, -1.5, 5);
  frond(col - 10, T + 6, Math.PI * 1.35, 30, 16, -1.2);
  frond(col - 4, T + 4, Math.PI * 1.6, 20, 11, 0.9, 3);
  // the big spray at the corner under the legend's left side, fanning out and down
  frond(col - 14, floor - 2, Math.PI * 0.95, 48, 24, 1.6, 6);
  frond(col - 8, floor + 3, Math.PI * 0.7, 38, 20, 1.4, 5);
  frond(col, floor + 5, Math.PI * 0.48, 26, 15, 1.0);
  // a rose festoon hung under the foot, from the corner to the shell and from the shell to the scroll's end, a rosette at
  // each hook
  const mid = (l + r) / 2 - 4;
  band(sketch, curve([{ u: col + 4, v: floor + 2 }, { u: (col + mid) / 2, v: floor + 10 }, { u: mid - 6, v: floor + 3 }]), (s) => 5 + Math.sin(Math.PI * s) * 4, 'rose', 6);
  band(sketch, curve([{ u: mid + 6, v: floor + 3 }, { u: (mid + r - 12) / 2, v: floor + 9 }, { u: r - 14, v: floor + 2 }]), (s) => 5 + Math.sin(Math.PI * s) * 4, 'rose', 5);
  // leaves off the scroll's end
  frond(r - 12, floor + 2, Math.PI * 0.3, 22, 12, 1.0, 3);
  frond(r - 8, floor - 14, Math.PI * 1.7, 16, 9, 0.9, 3);
  // the scallop shell under the foot's middle, opening down: the cartouche's keystone
  shell(sketch, mid, floor + 1, 15, Math.PI * 0.5);
  // the gilded C-scroll down the legend's left side and along its foot, rolled into volutes at its head, its corner and its end
  const head = spiral(col - 12, T + 15, 1.5, 14, 1.3, Math.PI * 0.2, -1);
  const corner = spiral(col - 6, floor - 11, 12, 1.5, 1.2, Math.PI * 0.6, -1);
  const end = spiral(r - 12, floor - 8, 10, 1.5, 1.25, Math.PI * 0.5, -1);
  const thick = 8;
  band(sketch, (s) => head(s), (s) => 1.5 + s * (thick - 1.5), 'gilt');
  band(sketch, curve([head(1), { u: col + 1, v: T + h * 0.38 }, { u: col - 2, v: T + h * 0.66 }, { u: col - 6, v: floor - 3 }, corner(0)]), (s) => thick + Math.sin(Math.PI * s) * 1.5, 'gilt');
  band(sketch, (s) => corner(s), (s) => thick - s * (thick - 1.5), 'gilt');
  band(sketch, curve([corner(0.12), { u: l + (r - l) * 0.25, v: floor + 2 }, { u: l + (r - l) * 0.62, v: floor }, { u: r - 14, v: floor + 1 }, end(0)]), (s) => thick - Math.sin(Math.PI * s), 'gilt');
  band(sketch, (s) => end(s), (s) => thick - s * (thick - 1.5), 'gilt');
  // rosettes where the festoon hangs, over the scroll
  for (const [u, v] of [[col + 4, floor + 1], [mid, floor - 1], [r - 14, floor + 1]] as const) rosette(sketch, u, v, 6.5);

  engrave(sketch, inker, inks);
}

/** How far the corner piece reaches along the frame's top and down its left side (fine pixels of the flat sheet). */
export const CORNER = { along: 76, down: 150, reach: 112 } as const;

/**
 * The same work in the sheet's far left corner, the one that curls up (the maintainer asked for it to match the
 * legend's): a gilded volute in the frame's corner, its scroll running out along the top rule and down the left one into
 * small volutes, a blue ribbon twisting down beside the left one, acanthus fanning out of the corner toward the sheet's
 * middle (past the curl, onto the flat), rosettes where the scrolls meet. (`l`, `t`) is the corner of the frame's inner
 * rules (fine pixels).
 */
export function inkCorner(inker: Inker, inks: Inks & { readonly wash: Washes }, l: number, t: number): void {
  const sketch = new Sketch();
  const T = t / TALL, D = CORNER.down / TALL;
  const frond = fronds(sketch);
  // the spray out of the corner toward the sheet's middle (under the title), and leaves off the side scroll
  frond(l + 10, T + 9, Math.PI * 0.03, 84, 26, 1.1, 7);
  frond(l + 8, T + 14, Math.PI * 0.1, 66, 24, 1.4, 6);
  frond(l + 6, T + D * 0.45, Math.PI * 0.02, 56, 22, -1.0, 5);
  frond(l + 6, T + D * 0.7, Math.PI * 0.08, 36, 16, 1.2, 4);
  // the ribbon, tied at the corner, twisting down inside the left rule over the leaves
  band(sketch, curve([{ u: l + 12, v: T + 10 }, { u: l + 20, v: T + D * 0.3 }, { u: l + 12, v: T + D * 0.55 }, { u: l + 22, v: T + D * 0.8 }, { u: l + 16, v: T + D - 2 }]), (s) => 12 - s * 6, 'sky', 6, 4);
  const heart = spiral(l + 15, T + 9, 9, 1.5, 1.25, Math.PI * 1.2, 1);
  const top = spiral(l + CORNER.along - 8, T + 4, 1.5, 5, 1.1, Math.PI * 0.6, 1);
  const side = spiral(l + 6, T + D - 6, 1.5, 6, 1.1, Math.PI * 1.9, -1);
  const thick = 7;
  band(sketch, (s) => heart(s), (s) => thick - s * (thick - 1.5), 'gilt');
  band(sketch, curve([heart(0), { u: l + 34, v: T + 3 }, { u: l + 56, v: T + 5 }, top(1)]), (s) => thick - s * 2.5, 'gilt');
  band(sketch, (s) => top(s), (s) => 1.5 + s * 3, 'gilt');
  band(sketch, curve([heart(0.05), { u: l + 4, v: T + D * 0.35 }, { u: l + 7, v: T + D * 0.7 }, side(1)]), (s) => thick - s * 2, 'gilt');
  band(sketch, (s) => side(s), (s) => 1.5 + s * 4, 'gilt');
  rosette(sketch, l + 15, T + 9, 6);
  rosette(sketch, l + 5, T + D * 0.55, 5);
  engrave(sketch, inker, inks);
}

/** Engrave and wash what `sketch` holds: every shape's edge in sepia (two rows where it runs across, as the view squashes
 * the rows), its lines, hatching on its shaded side; then the wash, lighter on the lit side. */
function engrave(sketch: Sketch, inker: Inker, inks: Inks & { readonly wash: Washes }): void {
  const at = (x: number, y: number) => sketch.marks.get((y + 4096) * 16384 + (x + 4096));
  for (const m of sketch.marks.values()) {
    const { x, y } = m;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 2], [0, -2]].some(([dx, dy]) => at(x + dx!, y + dy!)?.id !== m.id);
    const wash = inks.wash[m.wash];
    if (edge || m.line) inker.ink(x, y, inks.sepia);
    else if (m.tone > 0.45 && (x + Math.floor(y / TALL)) % 3 === 0) inker.ink(x, y, inks.sepia);
    else inker.ink(x, y, m.tone < -0.3 ? wash.light : m.tone > 0.3 ? wash.dark : wash.mid);
  }
}
