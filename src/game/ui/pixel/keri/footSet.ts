import { clamp01, smoothstep } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, mul, norm, rayOf, viewFrom, type Corner, type V3, type View } from '../paint/stage.ts';

/**
 * The foot of the lighthouse as a set (`footPicture.ts` paints it): the drum of the old tower, so wide that its wall covers
 * the screen, its iron doors on the side away from the plaza, the rim and the iron gallery high above. The tower keeps its
 * size and everything a person uses is small (`SMALL`), so the wall towers.
 *
 * Metres: the tower's middle is the origin, `y` up from the ground at its foot, `x` east, `z` north. A place on the wall is
 * told by its turn round the tower in radians and its height.
 */

export const FOOT_W = 640, FOOT_H = 1424;
export const DEG = Math.PI / 180;

/** The viewer stands before the doors and looks up: the picture is more than three and a half screens tall and the game shows one at a time. */
const EYE: V3 = [-6.3, 1.75, 12.9], AT: V3 = [-0.3, 8.6, 0.6];
export const footView = (): View => viewFrom(EYE, AT, 492.75, 320, 882);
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
 * tower would hide behind the lip, so it is drawn straight onto the picture as it looks from some way off: `across` pixels
 * to a metre, its foot at row `foot`, looked up at by `look` degrees at its foot and a little more with every metre. It is
 * as stout beside the wall as the real one: its column is about a quarter of the lip's width.
 */
const DRAWN = { across: 46.5, foot: 478, look: 13, more: 1.3, far: 40 } as const;
export const IRON_FROM = 100;
/** The level way from the viewer to the tower. */
export const TO_TOWER = norm([-EYE[0], 0, -EYE[2]]);
/**
 * The tower is crooked, the stone under it is not: the column leans to the right, the lamp room leans back, and the dome
 * sits on it askew like a hat. `out`: how far a height has moved to the right; `tip`: how much its right side hangs. It
 * stays in the middle of the picture as a whole.
 */
function leanAt(up: number): { out: number; tip: number } {
  const y = Math.max(0, up), hat = smoothstep(8.18, 8.24, y);
  return { out: -0.14 + 0.055 * Math.min(y, 5.1) - 0.05 * Math.max(0, y - 5.3) + 0.11 * Math.max(0, y - 8.3), tip: 0.05 * smoothstep(1, 5, y) - 0.075 * smoothstep(5.4, 6.7, y) + 0.12 * hat };
}
function drawn([x, y, z]: V3): V3 {
  const f = TO_TOWER, up = y - IRON_FROM, lean = leanAt(up), along = x * f[2] - z * f[0], back = x * f[0] + z * f[2], look = (DRAWN.look + DRAWN.more * up) * DEG, view = footView();
  // the rows a metre takes shrink as the look steepens; the near side of a floor stands higher on the picture than its far side
  const high = up * Math.cos((DRAWN.look + DRAWN.more * up * 0.5) * DEG) - back * Math.sin(look) - lean.tip * along;
  return add(EYE, mul(rayOf(view, FOOT_W / 2 + DRAWN.across * (along + lean.out), DRAWN.foot - DRAWN.across * high), DRAWN.far + back * Math.cos(look)));
}
/** Where a place of the set stands: the iron tower's metres go through `drawn`; the rest is drawn by a hand and no ruler, so its edges sway a little. */
export function bent(p: V3): V3 {
  if (p[1] > IRON_FROM - 5) return drawn(p);
  const [x, y, z] = p, turn = Math.atan2(z, x), up = clamp01((y - 2.5) / 3), out = 1 + up * (0.012 * Math.sin(y * 0.75 + turn * 2) + 0.012 * (noise2(turn * 5, y * 0.9, 604) - 0.5));
  // the iron lip sits on the wall like a hat's brim: it hangs at the right, and is thicker at the left
  const off = turn - DOOR, brim = smoothstep(14.4, 15.3, y), thick = y > 15.2 && y < 15.95 ? 1 + 0.55 * clamp01(0.3 - off) + 0.5 * (noise2(turn * 3.1, 2, 606) - 0.5) : 1;
  const high = 15.95 - (15.95 - y) * thick - brim * (0.42 * off + 0.12 * Math.sin(off * 4.3 + 1));
  return [x * out, high + up * 0.22 * (noise2(turn * 4.5, y * 0.2, 605) - 0.5), z * out];
}

const corner = (p: V3, u: number, v: number, n: V3): Corner => ({ p, u, v, n });

/** A round thing about the tower's upright: rings of [reach, height]; `u` is the turn, `v` the height. */
export function lathe(b: Build, rings: readonly (readonly [number, number])[], made: number, part: number, whole = false): void {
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
/** The arch over the doors: its top has moved to the left of the middle. */
export const doorTop = (u: number): number => { const at = Math.max(-1, Math.min(1, u)), x = (at + 0.2) / (at < -0.2 ? 0.8 : 1.2); return DOORWAY.spring + (at < 0 ? 0 : -0.07 * at) + DOORWAY.rise * 1.1 * (1 - x * x); };
/** The doorway has settled: it narrows upward and leans a little. */
const doorAt = (u: number, y: number, out: number): V3 => {
  const up = Math.max(0, y) / 5, a = DOOR + DOORWAY.half * (u * (1.03 - 0.07 * up) + 0.07 * up ** 1.6), r = reach(0) + 0.08 + out * SMALL;
  return [r * Math.cos(a), y * SMALL, r * Math.sin(a)];
};

/** The stones of the surround: the jambs' blocks, wide and narrow by turns, and the lintel of three. */
export const JAMBS = 5, LINTEL = [-1.6, -0.58, 0.36, 1.48] as const;
/** How far out the `k`th stone of a jamb reaches, up from the ground; `g` is -1 for the left jamb, 1 for the right. */
export const jambWide = (k: number, g: number): number => (k % 2 ? 1.46 : 1.24) + 0.2 * (hash2(k, g, 601) - 0.5);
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
  face(-1.05, 1.05, () => 0.2, (u) => doorTop(u) + 0.1, 0.05, MADE.door, 100);
  for (const g of [-1, 1]) for (let k = 0; k < JAMBS; k++) {
    const y = 0.12 + k * 0.86, wide = jambWide(k, g), a = g * 1.0, c = g * wide;
    stone(Math.min(a, c), Math.max(a, c), () => y, y + 0.845, 0.4 + 0.14 * hash2(k, g, 602), MADE.jamb, 110 + k * 2 + (g > 0 ? 1 : 0));
  }
  for (let k = 0; k < 3; k++) stone(LINTEL[k]! + 0.01, LINTEL[k + 1]! - 0.01, (u) => Math.max(4.42, doorTop(u) + 0.02), k === 1 ? 5.78 : 5.42 + 0.06 * k, k === 1 ? 0.6 : 0.48, MADE.lintel, 130 + k);
  for (let i = 0; i < 3; i++) step(b, i);
}

/**
 * A step, worn by feet: a slab with round corners that dips in the middle and lies askew on the one below; the lowest is the
 * fattest and juts out to one side. On its front `v` runs from 0 to 1, on its tread from 1 to 2; `u` is metres across.
 */
const STEPS = [{ left: 1.17, right: 0.98, out: 0.76, low: -0.02, high: 0.105, skew: 0.016 }, { left: 0.86, right: 0.99, out: 0.53, low: 0.09, high: 0.19, skew: -0.02 }, { left: 0.84, right: 0.77, out: 0.32, low: 0.18, high: 0.272, skew: 0.014 }] as const;
function step(b: Build, i: number): void {
  const s = STEPS[i]!, part = 140 + i, across: V3 = [-Math.sin(DOOR), 0, Math.cos(DOOR)], ahead: V3 = [Math.cos(DOOR), 0, Math.sin(DOOR)], sides = 40;
  const at = (x: number, out: number, y: number): V3 => add(add(mul(across, x), mul(ahead, reach(0) + out)), [0, y, 0]);
  const spot = (k: number): { x: number; out: number; y: number } => {
    const t = (k / sides) * 2 - 1, x = t < 0 ? t * s.left : t * s.right;
    return { x, out: s.out * (1 - 0.34 * Math.abs(t) ** 7) + 0.03 * (noise2(x * 3, i, 607) - 0.5), y: s.high + s.skew * t - 0.034 * Math.exp(-((x / 0.42) ** 2)) - 0.03 * Math.abs(t) ** 9 };
  };
  for (let k = 0; k < sides; k++) {
    const p = spot(k), q = spot(k + 1);
    b.quad(corner(at(p.x, p.out + 0.012, s.low), p.x, 0, ahead), corner(at(q.x, q.out + 0.012, s.low), q.x, 0, ahead), corner(at(q.x, q.out, q.y), q.x, 1, ahead), corner(at(p.x, p.out, p.y), p.x, 1, ahead), MADE.step, part);
    b.quad(corner(at(p.x, p.out, p.y), p.x, 1, [0, 1, 0]), corner(at(q.x, q.out, q.y), q.x, 1, [0, 1, 0]), corner(at(q.x, -0.1, q.y), q.x, 2, [0, 1, 0]), corner(at(p.x, -0.1, p.y), p.x, 2, [0, 1, 0]), MADE.step, part);
  }
  for (const k of [0, sides]) { const p = spot(k), way = mul(across, k ? 1 : -1); b.quad(corner(at(p.x, p.out, s.low), p.x, 0, way), corner(at(p.x, -0.1, s.low), p.x, 0, way), corner(at(p.x, -0.1, p.y), p.x, 1, way), corner(at(p.x, p.out, p.y), p.x, 1, way), MADE.step, part); }
}

/** A rail round the tower, drawn where one looks at it and not where it runs on behind: its posts and its two bars. */
export function rail(b: Build, r: number, y: number, high: number, posts: number, part: number, thick: number): void {
  const at = (a: number, up: number): V3 => [r * Math.cos(a), y + up, r * Math.sin(a)];
  for (let i = 0; i < posts; i++) {
    // set by hand: no two gaps alike, and here and there a bent one
    const gap = (Math.PI * 2) / posts, a = DOOR + (i - posts / 2 + 0.5 * (hash2(i, 0, 603) - 0.5)) * gap, lean = (hash2(i, 3, 603) > 0.88 ? 0.7 : 0.24) * gap * (hash2(i, 1, 603) - 0.5), bow = hash2(i, 2, 603) > 0.84 ? 0.28 * gap : 0;
    if (Math.abs(a - DOOR) > 1.62 && hash2(i, 4, 603) > 0.12) continue;
    b.pole([at(a, 0), at(a + lean * 0.5 + bow, high * 0.5), at(a + lean, high)], () => thick, MADE.rail, part, 6);
  }
  for (const up of [high * 0.5, high]) b.pole(Array.from({ length: 65 }, (_, i) => at(DOOR + (i / 32 - 1) * 1.62, up - 0.03 * high * noise2(i / 5, up, 608))), (t) => thick * (0.85 + 0.5 * noise2(t * 14, up, 609)), MADE.rail, part, 6, false);
}

export function buildFoot(): Build {
  const b = new Build();
  b.bend = bent;
  lathe(b, Array.from({ length: 160 }, (_, i) => { const y = -0.3 + ((TOP + 0.3) * i) / 159; return [reach(Math.max(0, y)), y] as const; }), MADE.wall, 1);
  // the iron lip that throws the rain clear of the wall: a hollow curve, a face, a plate laid over it; and the rail on it
  lathe(b, [[reach(TOP) - 0.04, 15.36], [LIP - 0.2, 15.52], [LIP - 0.04, 15.72]], MADE.under, 2);
  lathe(b, [[LIP - 0.04, 15.72], [LIP, 15.74], [LIP, 15.92], [LIP + 0.07, 15.93], [LIP + 0.07, 16], [LIP - 0.2, 16.02]], MADE.rim, 3);
  // taller than a true one, or from down here it would hardly show
  rail(b, LIP - 0.1, 15.98, 1.9, 78, 4, 0.034);
  doorway(b);
  return b;
}
