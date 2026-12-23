import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, mul, norm, viewFrom, type Corner, type V3, type View } from '../paint/stage.ts';

/**
 * The foot of the lighthouse as a set (`footPicture.ts` paints it): the drum of the old tower, so wide that its wall covers
 * the screen, its iron doors on the side away from the plaza, the rim and the iron gallery high above. The tower keeps its
 * size and everything a person uses is small (`SMALL`), so the wall towers.
 *
 * Metres: the tower's middle is the origin, `y` up from the ground at its foot, `x` east, `z` north. A place on the wall is
 * told by its turn round the tower in radians and its height.
 */

export const FOOT_W = 640, FOOT_H = 1144;
export const DEG = Math.PI / 180;

/** The viewer stands before the doors and looks up: the picture is three screens tall and the game shows one at a time. */
const EYE: V3 = [-6.3, 1.75, 12.9], AT: V3 = [-0.3, 8.6, 0.6];
export const footView = (): View => viewFrom(EYE, AT, 492.75, 320, 630);
/** The sun: high on the right, so the wall's left goes into the shade. */
export const SUN = norm([-1, 0.78, -0.02]);

export const MADE = { none: 0, wall: 1, rim: 2, under: 3, rail: 4, iron: 5, door: 6, jamb: 7, lintel: 8, side: 9, step: 10, sill: 11, pane: 12 } as const;

/** The turn the doors stand at, and the scale of what a person uses. */
export const DOOR = 116 * DEG;
export const SMALL = 0.42;
/** The wall's top, and the iron hoops round it. */
export const TOP = 15.7;
export const HOOPS = [4.3, 7.45, 9.3, 10.75, 13.6] as const;
/** The barred window over the doors: half its width in radians, its foot and its top. */
export const WINDOW = { half: 0.031, from: 3.95, to: 4.64, frame: 0.046, low: 3.8, high: 4.78 } as const;

/** How far out the wall stands at a height: a base course that sticks out, then a slow taper. */
export function reach(y: number): number {
  const s = clamp01(1 - y / TOP);
  return 7.95 + 0.4 * (0.5 * s + 0.5 * s ** 3) + 0.22 * clamp01((1.08 - y) / 0.13);
}

/** The tower's lean, and the iron part on top of the stone, which is drawn larger so that it shows over the rim. */
export function bent(p: V3): V3 {
  let [x, y, z] = p;
  if (y > 16.42 && Math.hypot(x, z) < 5.5) { x *= 1.45; z *= 1.45; y = 16.42 + (y - 16.42) * 1.34; }
  const up = Math.max(0, y), k = 0.4 * (up < 16 ? 1.5 * (up / 16) ** 1.6 : 1.5 + 0.13 * (up - 16) - 0.0105 * (up - 16) ** 2);
  return [x + Math.cos(30 * DEG) * k, y, z + Math.sin(30 * DEG) * k];
}

const corner = (p: V3, u: number, v: number, n: V3): Corner => ({ p, u, v, n });

/** A round thing about the tower's upright: rings of [reach, height]; `u` is the turn, `v` the height. `rough` pushes its face in and out. */
function lathe(b: Build, rings: readonly (readonly [number, number])[], made: number, part: number, rough: (turn: number, y: number) => number = () => 0): void {
  // only the half that faces the viewer
  const from = 10 * DEG, to = 222 * DEG, sides = 260;
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
    const [r0, y0] = rings[i - 1]!, [r1, y1] = rings[i]!;
    const c = (j: number, r: number, y: number): Corner => {
      const a = from + ((to - from) * j) / sides, out = r + rough(a, y);
      return corner([out * Math.cos(a), y, out * Math.sin(a)], a, y, norm([(y1 - y0) * Math.cos(a), r0 - r1, (y1 - y0) * Math.sin(a)]));
    };
    b.quad(c(k, r0, y0), c(k + 1, r0, y0), c(k + 1, r1, y1), c(k, r1, y1), made, part);
  }
}

/** The doorway's own space: `u` across (-1 to 1 between the jambs), `y` up in a person's metres, `out` toward the viewer. */
export const DOORWAY = { half: 0.08, foot: 0.62, spring: 4.35, rise: 0.42 } as const;
export const doorTop = (u: number): number => DOORWAY.spring + DOORWAY.rise * (1 - u * u);
/** The doorway has settled: it narrows upward and leans a little. */
const doorAt = (u: number, y: number, out: number): V3 => {
  const up = Math.max(0, y) / 5, a = DOOR + DOORWAY.half * (u * (1.03 - 0.07 * up) + 0.07 * up ** 1.6), r = reach(0) + 0.08 + out * SMALL;
  return [r * Math.cos(a), y * SMALL, r * Math.sin(a)];
};

/** The stones of the surround: the jambs' blocks, wide and narrow by turns, and the lintel of three. */
export const JAMBS = 5, LINTEL = [-1.52, -0.44, 0.44, 1.52] as const;
/** How far out the `k`th stone of a jamb reaches, up from the ground; `g` is -1 for the left jamb, 1 for the right. */
export const jambWide = (k: number, g: number): number => (k % 2 ? 1.44 : 1.24) + 0.1 * (hash2(k, g, 601) - 0.5);
function doorway(b: Build): void {
  const n: V3 = [Math.cos(DOOR), 0, Math.sin(DOOR)];
  const face = (u0: number, u1: number, y0: (u: number) => number, y1: (u: number) => number, out: number, made: number, part: number): void => {
    for (let i = 0; i < 10; i++) {
      const p = u0 + ((u1 - u0) * i) / 10, q = u0 + ((u1 - u0) * (i + 1)) / 10, c = (u: number, y: number): Corner => corner(doorAt(u, y, out), u, y, n);
      b.quad(c(p, y0(p)), c(q, y0(q)), c(q, y1(q)), c(p, y1(p)), made, part);
    }
  };
  /** A stone of the surround: its face and the sides that show how far it stands out of the wall. */
  const stone = (u0: number, u1: number, y0: (u: number) => number, y1: number, out: number, made: number, part: number): void => {
    face(u0, u1, y0, () => y1, out, made, part);
    const edge = (u: number, way: number): void => {
      const side = mul([-Math.sin(DOOR), 0, Math.cos(DOOR)], way), c = (y: number, o: number): Corner => corner(doorAt(u, y, o), o, y, side);
      b.quad(c(y0(u), out), c(y0(u), -0.6), c(y1, -0.6), c(y1, out), MADE.side, part);
    };
    edge(u0, -1);
    edge(u1, 1);
    for (const [y, up] of [[y0, -1], [() => y1, 1]] as const) for (let i = 0; i < 6; i++) {
      const p = u0 + ((u1 - u0) * i) / 6, q = u0 + ((u1 - u0) * (i + 1)) / 6, c = (u: number, o: number): Corner => corner(doorAt(u, y(u), o), u, o, [0, up, 0]);
      b.quad(c(p, out), c(q, out), c(q, -0.6), c(p, -0.6), up > 0 ? MADE.sill : MADE.side, part);
    }
  };
  face(-1.05, 1.05, () => 0.2, (u) => doorTop(Math.min(1, Math.abs(u))) + 0.1, 0.05, MADE.door, 100);
  for (const g of [-1, 1]) for (let k = 0; k < JAMBS; k++) {
    const y = 0.12 + k * 0.86, wide = jambWide(k, g), a = g * 1.0, c = g * wide;
    stone(Math.min(a, c), Math.max(a, c), () => y, y + 0.845, 0.4 + 0.14 * hash2(k, g, 602), MADE.jamb, 110 + k * 2 + (g > 0 ? 1 : 0));
  }
  for (let k = 0; k < 3; k++) stone(LINTEL[k]! + 0.01, LINTEL[k + 1]! - 0.01, (u) => Math.max(4.42, doorTop(Math.min(1, Math.abs(u))) + 0.02), k === 1 ? 5.78 : 5.42 + 0.06 * k, k === 1 ? 0.6 : 0.48, MADE.lintel, 130 + k);
  // three worn steps
  const t: V3 = [-Math.sin(DOOR), 0, Math.cos(DOOR)];
  for (let i = 0; i < 3; i++) {
    const e = 0.2 * (3 - i), at = add(mul(n, reach(0) + e * 0.5 + 0.12), [0, 0.084 * i + 0.01 * i, 0]);
    b.box(at, mul(t, 0.83 + 0.12 * (2 - i)), [0.004 * (i - 1), 0.088, 0], mul(n, e * 0.5 + 0.16), MADE.step, 140 + i);
  }
}

/** A rail round the tower: its posts and its two bars. */
function rail(b: Build, r: number, y: number, high: number, posts: number, part: number, thick: number): void {
  const at = (a: number, up: number): V3 => [r * Math.cos(a), y + up, r * Math.sin(a)];
  for (let i = 0; i < posts; i++) { const a = (i / posts) * Math.PI * 2; b.pole([at(a, 0), at(a + 0.006 * (hash2(i, 1, 603) - 0.5), high)], () => thick, MADE.rail, part, 6); }
  for (const up of [high * 0.5, high]) b.pole(Array.from({ length: 97 }, (_, i) => at((i / 96) * Math.PI * 2, up)), () => thick, MADE.rail, part, 6, false);
}

export function buildFoot(): Build {
  const b = new Build();
  b.bend = bent;
  // the face of the old wall is not true: its stones stand in and out
  const rough = (a: number, y: number): number => 0.07 * (noise2(a * 14, y * 2.6, 604) - 0.5) + 0.05 * (noise2(a * 40, y * 5, 605) - 0.5);
  lathe(b, Array.from({ length: 160 }, (_, i) => { const y = -0.3 + ((TOP + 0.3) * i) / 159; return [reach(Math.max(0, y)), y] as const; }), MADE.wall, 1, rough);
  lathe(b, [[reach(TOP) - 0.02, 15.55], [8.25, 15.75], [8.62, 15.9]], MADE.under, 2);
  lathe(b, [[8.4, 15.84], [8.72, 15.96], [8.72, 16.4], [8.6, 16.42]], MADE.rim, 3, (a) => 0.05 * (noise2(a * 30, 1, 606) - 0.5));
  rail(b, 8.5, 16.4, 1.1, 50, 4, 0.05);
  // the iron tower: its foot, its brackets and the gallery they carry
  lathe(b, [[2.7, 16.43], [1.9, 18.2], [1.6, 20], [1.5, 26], [1.7, 27.2], [3.3, 28.4]], MADE.iron, 5);
  lathe(b, [[3.3, 28.4], [3.42, 28.42], [3.42, 28.8]], MADE.iron, 6);
  for (let i = 0; i < 12; i++) { const a = (i + 0.3) * 30 * DEG, c = Math.cos(a), s = Math.sin(a); b.pole([[1.62 * c, 26.2, 1.62 * s], [2.5 * c, 27.0, 2.5 * s], [3.25 * c, 28.36, 3.25 * s]], () => 0.09, MADE.iron, 20 + i, 6); }
  rail(b, 3.36, 28.8, 1.1, 18, 7, 0.045);
  lathe(b, [[2.0, 28.8], [2.0, 30], [1.75, 30], [1.75, 32.6], [2.5, 32.6], [2.3, 33], [1.7, 34.1], [0.7, 34.9], [0.3, 35.1]], MADE.iron, 8);
  doorway(b);
  return b;
}
