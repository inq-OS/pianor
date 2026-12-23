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

export const FOOT_W = 640, FOOT_H = 1352;
export const DEG = Math.PI / 180;

/** The viewer stands before the doors and looks up: the picture is more than three and a half screens tall and the game shows one at a time. */
const EYE: V3 = [-6.3, 1.75, 12.9], AT: V3 = [-0.3, 8.6, 0.6];
export const footView = (): View => viewFrom(EYE, AT, 492.75, 320, 810);
/** The sun: high on the right, so the wall's left goes into the shade. */
export const SUN = norm([-1, 0.78, -0.02]);

export const MADE = { none: 0, wall: 1, rim: 2, under: 3, rail: 4, iron: 5, door: 6, jamb: 7, lintel: 8, side: 9, step: 10, sill: 11, glass: 12, lamp: 13 } as const;

/** The turn the doors stand at, and the scale of what a person uses. */
export const DOOR = 116 * DEG;
export const SMALL = 0.42;
/** The wall's top. */
export const TOP = 15.7;
/** How far out the iron lip on the wall's top reaches. */
export const LIP = 8.34;
/** The thin steel hoops round the wall, and the row of dark field stones under one of them. */
export const HOOPS = [3.3, 5.7, 8.3] as const;
export const FIELD_STONES = { from: 5.22, to: 5.48 } as const;
/** The arched window high over the doors, clear of every hoop: half its width in radians, its sill, where its arch springs, how far that rises. */
export const WINDOW = { half: 0.056, from: 10.0, spring: 11.35, rise: 0.22 } as const;

/** How far out the wall stands at a height: a base course that sticks out, then a slow taper. */
export function reach(y: number): number {
  const s = clamp01(1 - y / TOP);
  return 7.95 + 0.4 * (0.5 * s + 0.5 * s ** 3) + 0.22 * clamp01((1.08 - y) / 0.13);
}

/**
 * The iron tower stands on the stone, metres of its own from its foot (`x`, `z` across, `y` up). From under the wall a true
 * tower would hide behind the lip, so it is drawn as it looks from some way off: set back on the sight line over the lip and
 * tipped toward the viewer, until its gallery, its lamp room and its dome all show. It is as stout beside the wall as the real
 * one: about a quarter of the lip's width.
 */
const LIFT = { far: 27, rise: 61.2 * DEG, tip: 36 * DEG, size: 1.42, stout: 1.4 } as const;
export const IRON_FROM = 100;
function lifted([x, y, z]: V3): V3 {
  const f = norm([-EYE[0], 0, -EYE[2]]), side: V3 = [-f[2], 0, f[0]], along = x * side[0] + z * side[2], back = x * f[0] + z * f[2], up = LIFT.size * (y - IRON_FROM), wide = LIFT.size * LIFT.stout, c = Math.cos(LIFT.tip), s = Math.sin(LIFT.tip);
  const foot = add(EYE, add(mul(f, LIFT.far * Math.cos(LIFT.rise)), [0, LIFT.far * Math.sin(LIFT.rise), 0]));
  return add(foot, add(mul(side, wide * along), add(mul(f, wide * back * c - up * s), [0, up * c + wide * back * s, 0])));
}
/** Where a place of the set stands: the iron tower's metres go through `lifted`; the rest is drawn by a hand and no ruler, so its edges sway a little. */
export function bent(p: V3): V3 {
  if (p[1] > IRON_FROM - 5) return lifted(p);
  const [x, y, z] = p, turn = Math.atan2(z, x), up = clamp01((y - 2.5) / 3), out = 1 + up * (0.012 * Math.sin(y * 0.75 + turn * 2) + 0.012 * (noise2(turn * 5, y * 0.9, 604) - 0.5));
  return [x * out, y + up * 0.22 * (noise2(turn * 4.5, y * 0.2, 605) - 0.5), z * out];
}

const corner = (p: V3, u: number, v: number, n: V3): Corner => ({ p, u, v, n });

/** A round thing about the tower's upright: rings of [reach, height]; `u` is the turn, `v` the height. */
function lathe(b: Build, rings: readonly (readonly [number, number])[], made: number, part: number, whole = false): void {
  // only the half that faces the viewer, but for a floor one sees the far side of
  const from = whole ? 0 : 10 * DEG, to = whole ? 360 * DEG : 222 * DEG, sides = 260;
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
    const [r0, y0] = rings[i - 1]!, [r1, y1] = rings[i]!;
    const c = (j: number, r: number, y: number): Corner => {
      const a = from + ((to - from) * j) / sides;
      return corner([r * Math.cos(a), y, r * Math.sin(a)], a, y, norm([(y1 - y0) * Math.cos(a), r0 - r1, (y1 - y0) * Math.sin(a)]));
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

/** The red iron tower: a round column, a gallery on brackets, the watch room, the lamp room with its own small rail, the dome; the fog bell hangs at its side. */
function ironTower(b: Build): void {
  const o = IRON_FROM, up = (rings: readonly (readonly [number, number])[]): (readonly [number, number])[] => rings.map(([r, y]) => [r, y + o] as const);
  lathe(b, up([[1.9, 0], [1.5, 0.7], [1.34, 1.6], [1.3, 5.2]]), MADE.iron, 5);
  lathe(b, up([[1.3, 5.2], [2.16, 5.22]]), MADE.iron, 9, true);
  lathe(b, up([[2.16, 5.2], [2.2, 5.22], [2.2, 5.44], [2.1, 5.46]]), MADE.iron, 6, true);
  for (let i = 0; i < 12; i++) {
    const a = (i + 0.35) * 30 * DEG, c = Math.cos(a), s = Math.sin(a), at = (r: number, y: number): V3 => [r * c, y + o, r * s];
    b.pole([at(1.32, 3.95), at(1.42, 4.5), at(1.7, 4.95), at(2.1, 5.2)], () => 0.055, MADE.iron, 20 + i, 6);
  }
  rail(b, 2.12, o + 5.44, 0.95, 26, 7, 0.024);
  lathe(b, up([[1.36, 5.44], [1.36, 7.3], [1.6, 7.34], [1.6, 7.46], [1.2, 7.48]]), MADE.iron, 8);
  rail(b, 1.56, o + 7.46, 0.75, 18, 10, 0.02);
  lathe(b, up([[1.14, 7.48], [1.14, 9.6]]), MADE.glass, 11);
  for (let i = 0; i < 10; i++) { const a = (i + 0.2) * 36 * DEG, c = 1.16 * Math.cos(a), s = 1.16 * Math.sin(a); b.pole([[c, o + 7.48, s], [c, o + 9.3, s]], () => 0.035, MADE.iron, 40 + i, 6); }
  lathe(b, up([[1.36, 9.24], [1.38, 9.36], [1.22, 9.62], [0.9, 9.98], [0.5, 10.22], [0.2, 10.3], [0.17, 10.56], [0.3, 10.6], [0.12, 10.78], [0.02, 10.9]]), MADE.iron, 12);
  // the bell on its arm, toward the picture's left
  const f = norm([-EYE[0], 0, -EYE[2]]), left: V3 = [-f[2], 0, f[0]], at = (out: number, y: number): V3 => add(mul(left, out), add(mul(f, -0.5), [0, o + y, 0]));
  b.pole([at(1.2, 4.0), at(2.6, 4.0)], () => 0.05, MADE.iron, 60, 6);
  b.pole([at(1.2, 4.6), at(2.3, 4.03)], () => 0.035, MADE.iron, 61, 6);
  b.pole([at(2.3, 4), at(2.3, 3.78), at(2.3, 3.6), at(2.3, 3.28), at(2.3, 3.12)], (t) => [0.05, 0.14, 0.21, 0.25, 0.35][Math.round(t * 4)]!, MADE.lamp, 62, 12);
}

export function buildFoot(): Build {
  const b = new Build();
  b.bend = bent;
  lathe(b, Array.from({ length: 160 }, (_, i) => { const y = -0.3 + ((TOP + 0.3) * i) / 159; return [reach(Math.max(0, y)), y] as const; }), MADE.wall, 1);
  // the iron lip that throws the rain clear of the wall, and the rail on it
  lathe(b, [[reach(TOP) - 0.04, 15.5], [LIP - 0.04, 15.72]], MADE.under, 2);
  lathe(b, [[LIP - 0.04, 15.72], [LIP, 15.76], [LIP, 15.96], [LIP - 0.1, 15.98]], MADE.rim, 3);
  rail(b, LIP - 0.16, 15.96, 0.8, 64, 4, 0.034);
  ironTower(b);
  doorway(b);
  return b;
}
