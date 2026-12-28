/**
 * The template character (d142, d144): one body, every person in the game. A person is the body with chosen
 * layers (hair, headwear, beard, nose, top, bottom, feet, neckwear, a held thing, a pocket) and colour ramps, in a pose.
 * The body is a puppet: a few joints (arms and legs by two-bone IK), each layer a few simple shapes (capsules, ellipses,
 * polygons) in fine pixels. It is cast to pixels the way the 1991 game's people are drawn: sampled on MI2's own grid
 * (2 x 2 fine pixels, locked in), no line round the figure, flat bands of a material's own
 * tones lit from the upper front, the shaded edge in its darkest tone, a contact shadow where one thing lies on another,
 * and a face set by hand (one pixel for an eye, one for a mouth).
 *
 * Pure TypeScript (no Phaser, no DOM). The numbers were set by eye in review (passes in projects/painter/notes/
 * characters.md); change one and look at the sheet: `npm run art:render -- figures`.
 */
import { isSmall, nearTone } from './nearFigure';
import type { StudentHat } from '../../../../core/character/studentLook';
import { hatOn, underHat } from './hats';

/** A point in fine pixels: x toward where the figure faces, y up, the feet on y = 0. */
export type P = [number, number];
/** deep (the shaded edge), dark, mid, light, high */
export type Ramp = readonly [number, number, number, number, number];

type Clip = (x: number, y: number) => boolean;
export interface Base {
  z: number;
  mat: Mat;
  clip?: Clip;
  /** a fixed band */
  band?: number;
  /** move the band by this many tones (the far limbs lie in shade) */
  shift?: number;
  /** may show the highest tone */
  gloss?: boolean;
  /** its `band` as it is, with no shaded edge: a thing too thin or small to be shaded */
  flat?: boolean;
  /** a sleeve's part: how far down the arm it begins, in fine pixels, so stripes go across the arm however it is held */
  run?: number;
  /** no contact shadow cast onto this shape */
  flatContact?: boolean;
}
export type Shape =
  | (Base & { kind: 'cap'; a: P; b: P; r1: number; r2: number })
  | (Base & { kind: 'ell'; c: P; rx: number; ry: number })
  | (Base & { kind: 'poly'; pts: P[] });
export type Mat = 'skin' | 'hair' | 'top' | 'bottom' | 'feet' | 'accent' | 'held' | 'trim' | 'legwear' | 'pale';

export interface Body {
  head: number;
  neck: number;
  torso: number;
  leg: number;
  foot: number;
  shoulder: number;
  hip: number;
  upperArm: number;
  foreArm: number;
  hand: number;
  thigh: number;
  arm: number;
  footLen: number;
  headW: number;
}
/** Body A, the picked one: about four and a half heads, the head low between falling shoulders, as the 1991 game's people. */
export const BODY_A: Body = { head: 19, neck: 1, torso: 26, leg: 36, foot: 3.5, shoulder: 19, hip: 16, upperArm: 14, foreArm: 13, hand: 3.2, thigh: 4.4, arm: 3.8, footLen: 12.5, headW: 0.86 };
/**
 * The student's body (d154), in the proportions of the boy at the end of the 1991 game, measured beside his father: three and
 * a half heads, four fifths of body A's height, the belt a little under the middle, a trunk as broad as the head.
 */
export const BODY_CHILD: Body = { head: 19, neck: 1, torso: 21, leg: 24.5, foot: 3, shoulder: 17, hip: 14, upperArm: 11.5, foreArm: 10.5, hand: 2.9, thigh: 3.9, arm: 3.3, footLen: 10.5, headW: 0.9 };

export interface Look {
  name: string;
  ramps: Record<'skin' | 'hair' | 'top' | 'bottom' | 'feet' | 'accent' | 'held' | 'trim', Ramp>;
  hair: 'none' | 'short' | 'bun' | 'long' | 'bald' | 'curly' | 'plaits';
  headwear: 'none' | 'cap' | 'brimhat' | 'beanie' | StudentHat | 'papercap';
  beard: 'none' | 'full' | 'moustache';
  nose: 'button' | 'long' | 'bulb';
  top: 'shirt' | 'coat' | 'longcoat' | 'jacket' | 'sweater' | 'vest' | 'striped';
  bottom: 'trousers' | 'skirt' | 'longskirt';
  feet: 'boots' | 'shoes';
  neckwear: 'none' | 'scarf';
  held: 'none' | 'folder' | 'sax' | 'lantern' | 'rod' | 'reel' | 'cone' | 'fish' | 'guitar' | 'accordion';
  /** girth: 0.85 thin to 1.3 stout */
  build?: number;
  /** height: 0.9 short to 1.08 tall (legs and torso) */
  tall?: number;
  /** a belly, 0 to 1 */
  belly?: number;
  /** a stoop, 0 to 1 */
  stoop?: number;
  /** what peeks out of a pocket */
  pocket?: 'none' | 'metronome';
  lips?: boolean;
  ghost?: boolean;
  /** a child's face (d154): a snub nose whatever `nose` says, a thick fringe down to the brow */
  child?: boolean;
}

export interface Hand {
  /** where the hand is, relative to its shoulder; undefined hangs it */
  at?: P;
  /** the elbow bends back (-1) or forward (1) */
  bend?: number;
}
export interface Pose {
  bob?: number;
  lean?: number;
  headFwd?: number;
  headDy?: number;
  near?: Hand;
  /** Seated with a rod: where the far hand holds it, from the near one. */
  grip?: P;
  /** A rod held up, its line falling straight: how high over y = 0 (the ledge) its float hangs. */
  float?: number;
  far?: Hand;
  /** the ankles, relative to the hip's middle */
  nearFoot?: P;
  farFoot?: P;
  /** the toe of a foot lifted off the ground, for walking */
  nearToe?: number;
  farToe?: number;
  mouth?: 'shut' | 'open' | 'round';
  eyes?: 'open' | 'shut' | 'down';
  brows?: 'flat' | 'up';
  /** how the held thing sits: 'play' for an instrument at the mouth */
  holding?: 'carry' | 'play';
  sway?: number;
  /** hands clasped in front (listening) */
  clasp?: boolean;
  /** sitting: how high the hip's middle is above the feet's row (y = 0), instead of the legs' length */
  seat?: number;
  /** what the seated hands do with a rod or a stick: how far below y = 0 the float hangs (the water under a ledge) */
  line?: number;
  /** more room in the frame, in fine pixels: to the right (what is held out) and below the anchor (legs over a ledge); less of it over the head */
  room?: { readonly right?: number; readonly below?: number; readonly less?: number };
}

/** A fishing line keeps its colour whoever holds the rod. */
const PALE: Ramp = [0x2a2838, 0x5a6480, 0x98a4b0, 0xc8d0cc, 0xf4f0e0];
export const INK = 0x1a100c;
export const MOUTH = 0x4a1612;
export const LIPS = 0xa83a34;

function inPoly(x: number, y: number, pts: P[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Where the light comes from: above and in front of a figure facing right. */
const LV: readonly [number, number, number] = (() => {
  const n = Math.hypot(0.38, 0.62, 0.62);
  return [0.38 / n, 0.62 / n, 0.62 / n] as const;
})();
function lit(nx: number, ny: number): number {
  const d = nx * nx + ny * ny;
  const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d)));
  return nx * LV[0] + ny * LV[1] + nz * LV[2];
}
function hit(s: Shape, x: number, y: number): number | null {
  if (s.clip && !s.clip(x, y)) return null;
  if (s.kind === 'cap') {
    const dx = s.b[0] - s.a[0];
    const dy = s.b[1] - s.a[1];
    const l2 = dx * dx + dy * dy || 1e-6;
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (y - s.a[1]) * dy) / l2));
    const ox = x - (s.a[0] + t * dx);
    const oy = y - (s.a[1] + t * dy);
    const r = s.r1 + (s.r2 - s.r1) * t;
    const d = Math.hypot(ox, oy);
    return d > r ? null : lit(ox / r, oy / r);
  }
  if (s.kind === 'ell') {
    const ox = (x - s.c[0]) / s.rx;
    const oy = (y - s.c[1]) / s.ry;
    return ox * ox + oy * oy > 1 ? null : lit(ox, oy);
  }
  if (!inPoly(x, y, s.pts)) return null;
  let lo = x;
  let hi = x;
  while (lo > x - 40 && inPoly(lo - 0.5, y, s.pts)) lo -= 0.5;
  while (hi < x + 40 && inPoly(hi + 0.5, y, s.pts)) hi += 0.5;
  const u = hi > lo ? ((x - lo) / (hi - lo)) * 2 - 1 : 0;
  return lit(u * 0.92, 0.1);
}
function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function ik(S: P, T: P, l1: number, l2: number, bend: number): { e: P; w: P } {
  const dx = T[0] - S[0];
  const dy = T[1] - S[1];
  const d = Math.max(0.5, Math.min(Math.hypot(dx, dy), l1 + l2 - 0.05));
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const th = Math.atan2(dy, dx) + bend * a;
  const e: P = [S[0] + l1 * Math.cos(th), S[1] + l1 * Math.sin(th)];
  const t2 = Math.atan2(T[1] - e[1], T[0] - e[0]);
  return { e, w: [e[0] + l2 * Math.cos(t2), e[1] + l2 * Math.sin(t2)] };
}
export const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export interface Figure {
  w: number;
  h: number;
  rgba: Uint8Array;
  ox: number;
  oy: number;
}

export type Put = (px: number, py: number, c: number, a?: number) => void;

export function rigOf(B0: Body, k: Look, pose: Pose, g: number) {
  const b = k.build ?? 1;
  const tall = k.tall ?? 1;
  const B: Body = { ...B0, leg: B0.leg * tall, torso: B0.torso * (0.5 + tall * 0.5) };
  const stoop = k.stoop ?? 0;
  // geometry is in fine pixels; it is sampled on a grid of g x g fine pixels (2: MI2's own 320-wide grid)
  // the frame grows with the body's size (`StandingPlace.scale`), on whole grid blocks, with a margin for the held
  // things, which keep their size; 72 x 104 at size 1
  const size = B0.head / BODY_A.head;
  const below = Math.ceil((pose.room?.below ?? 0) / g) * g;
  const W = Math.ceil((56 * size + 16 + Math.max(pose.room?.right ?? 0, k.held === 'fish' ? FISH_ROOM : k.held === 'guitar' ? GUITAR_ROOM : k.held === 'accordion' ? ACCORDION_ROOM * size : 0)) / g) * g;
  // seated, the frame is as much lower as the person is
  const sunk = (pose.seat === undefined ? 0 : B.foot + B.leg - pose.seat) + (pose.room?.less ?? 0);
  const H = Math.ceil((96 * size + 8 - sunk) / g) * g + below;
  const ox = Math.round(26 * size + 8);
  const oy = H - 3 - below;
  const w = Math.round(W / g);
  const h = Math.round(H / g);
  const shapes: Shape[] = [];
  const add = (s: Shape): void => void shapes.push(s);

  const bob = pose.bob ?? 0;
  const lean = (pose.lean ?? 0.6) + stoop * 2.5;
  const hipY = (pose.seat ?? B.foot + B.leg) + bob;
  const shY = hipY + B.torso;
  const sx = (y: number) => lean * Math.max(0, (y - hipY) / B.torso); // the torso's lean at height y
  const sh = (B.shoulder * b) / 2;
  const hp = (B.hip * b) / 2;
  const waistY = hipY + B.torso * 0.36;
  const neckTop: P = [sx(shY) * 1.25 + 0.6, shY + B.neck];
  const hr = B.head / 2;
  const hw = hr * B.headW;
  const head: P = [neckTop[0] + (pose.headFwd ?? 0.6) + stoop * 1.8, neckTop[1] + hr - 1.5 + (pose.headDy ?? 0) - stoop * 1.4];

  const skirt = k.bottom !== 'trousers';
  const legMat: Mat = skirt ? 'legwear' : 'bottom';
  const T = (x: number, y: number): P => [x + sx(y), y];
  const coat = k.top === 'coat' || k.top === 'longcoat';
  const topMat: Mat = k.top === 'vest' ? 'accent' : 'top';
  // --- the held thing's place, so the hands can find it
  const playing = pose.holding === 'play';
  const sway = pose.sway ?? 0;
  const mouth: P = [head[0] + hw * 0.66, head[1] - hr * 0.58];
  const sxN: P = [mouth[0] + 2.6, mouth[1] - 2.8];
  const sxB: P = [hp * 0.7 + 3 + sway, hipY + 3];
  const sxU: P = [hp * 0.7 + 4 + sway, hipY - 3.5];
  const sxBell: P = [hp * 0.7 + 9.5 + sway * 1.5, hipY + 4.5];

  return { B, k, pose, g, b, stoop, lean, hipY, shY, sx, sh, hp, waistY, neckTop, hr, hw, head, skirt, legMat, T, coat, topMat, playing, sway, mouth, sxN, sxB, sxU, sxBell, add, shapes, w, h, ox, oy };
}
export type Rig = ReturnType<typeof rigOf>;

/** A boot's folded top round a shin from `ankle` to `knee`: broad and square, a little broader below the middle. */
export function bootTop(ankle: P, knee: P, thigh: number): P[] {
  const dx = knee[0] - ankle[0], dy = knee[1] - ankle[1], long = Math.hypot(dx, dy) || 1;
  const at = (along: number, across: number): P => [ankle[0] + dx * along - (dy / long) * across * thigh, ankle[1] + dy * along + (dx / long) * across * thigh];
  return [at(0.28, -0.84), at(0.36, -1.08), at(0.68, -1), at(0.72, -0.86), at(0.72, 0.86), at(0.68, 1), at(0.36, 1.08), at(0.28, 0.84)];
}

function legShapes(r: Rig): void {
  const { B, k, pose, b, hipY, legMat, add } = r;
  // --- legs (IK, knees forward), with boots or shoes
  // seated, the thighs lie before the belly and the coat's hem
  const lap = pose.seat === undefined ? 0 : 3.7;
  // boot tops are as broad on a slim person as on another, so slim legs in boots stand no closer
  const stance = k.feet === 'boots' ? Math.max(1.05, b) : b;
  const legs = [
    { key: 'far', hipAt: [-2.3 * b, hipY] as P, foot: pose.farFoot ?? ([-5.2 * stance, 0] as P), toe: pose.farToe ?? 0, z: 1 + lap, shift: -1 },
    { key: 'near', hipAt: [2.4 * b, hipY] as P, foot: pose.nearFoot ?? ([5.8 * stance, 0] as P), toe: pose.nearToe ?? 0, z: 3 + lap, shift: 0 },
  ];
  for (const l of legs) {
    const ankle: P = [l.foot[0], B.foot + 0.5 + l.foot[1]];
    const { e: knee } = ik(l.hipAt, ankle, B.leg * 0.5, B.leg * 0.5 - 0.5, 1);
    add({ kind: 'cap', z: l.z, mat: legMat, shift: l.shift, a: l.hipAt, b: knee, r1: B.thigh * b, r2: B.thigh * 0.78 });
    add({ kind: 'cap', z: l.z, mat: legMat, shift: l.shift, a: knee, b: ankle, r1: B.thigh * 0.78, r2: B.thigh * 0.6 });
    const gy = l.foot[1];
    const lift = l.toe;
    const fl = k.feet === 'boots' ? B.footLen : B.footLen * 0.8;
    // the foot: heel at the ankle, toe forward; a lifted toe tips it up
    add({ kind: 'poly', z: l.z + 0.4, mat: 'feet', shift: l.shift, gloss: true, pts: [
      [ankle[0] - 2.8, gy + 4.4], [ankle[0] + 2.4, gy + 4.8], [ankle[0] + fl * 0.68, gy + 3 + lift], [ankle[0] + fl * 0.82, gy + 1.7 + lift], [ankle[0] + fl * 0.82, gy + 0.2 + lift],
      [ankle[0] + fl * 0.5, gy + lift * 0.6], [ankle[0] - 2.8, gy],
    ] });
    if (k.feet === 'boots') {
      // narrow at the ankle, with the top folded down in a fat cuff
      add({ kind: 'cap', z: l.z + 0.5, mat: 'feet', shift: l.shift, a: ankle, b: lerp(ankle, knee, 0.4), r1: B.thigh * 0.66, r2: B.thigh * 0.7 });
      add({ kind: 'poly', z: l.z + 0.6, mat: 'feet', shift: l.shift, pts: bootTop(ankle, knee, B.thigh) });
    }
  }

}

function bodyShapes(r: Rig): void {
  const { B, k, b, hipY, shY, sh, hp, waistY, skirt, T, topMat, add } = r;
  // --- torso, leaning
  const torso: P[] = [
    // the shoulders fall from the neck, as the 1991 game's people's do: full breadth only at the armpit
    T(-sh * 0.34, shY + 1), T(-sh * 0.72, shY - 2.4), T(-sh * 0.94, shY - 8), T(-hp * 0.98, waistY), T(-hp * 1.04, hipY - 1),
    T(hp * 1.04, hipY - 1), T(hp * 1.0 + (b - 1) * 5, waistY - 1), T(sh * 0.82 + (b - 1) * 2, shY - 9), T(sh * 0.62, shY - 3),
    T(sh * 0.4, shY + 1),
  ];
  add({ kind: 'poly', z: 4, mat: topMat, pts: torso });
  if (k.top === 'vest') {
    add({ kind: 'poly', z: 4.2, mat: 'top', pts: [T(-sh * 0.9, shY - 2.5), T(sh * 0.15, shY - 1), T(sh * 0.45, waistY - 2), T(hp * 0.7, hipY + 1), T(-hp * 1.04, hipY - 0.5), T(-hp * 0.98, waistY)] });
    add({ kind: 'cap', z: 4.3, mat: 'trim', band: 3, a: T(hp * 0.55, hipY + 3.5), b: T(hp * 0.55, shY - 6), r1: 0.45, r2: 0.45 });
  }
  if ((k.belly ?? 0) > 0) {
    const be = k.belly ?? 0;
    add({ kind: 'ell', z: 4.05, mat: topMat, c: T(hp * 0.55, waistY - 2.5), rx: hp * 0.75 + be * 2.5, ry: 4 + be * 2.2 });
  }
  if (!skirt) {
    add({ kind: 'poly', z: 4.1, mat: 'bottom', pts: [T(-hp * 1.04, hipY + 2.5), T(hp * 1.04, hipY + 2.5), T(hp * 1.08, hipY - 3), T(-hp * 1.08, hipY - 3)] });
  } else if (r.pose.seat !== undefined) {
    // seated, the skirt lies over the thighs and falls from the knees
    const knee = Math.max(r.pose.nearFoot?.[0] ?? 0, hp + 6);
    const fall = hipY - B.leg * (k.bottom === 'skirt' ? 0.2 : 0.34);
    add({ kind: 'poly', z: 6.9, mat: 'bottom', pts: [T(-hp * 1.05, hipY + 3), T(hp, hipY + 3), [knee + 1, hipY + 4.4], [knee + 3.6, hipY + 1], [knee + 2.6, fall], [knee - 9, fall - 0.6], [knee - 8, hipY - 4.4], [-hp - 2, hipY - 4.4]] });
    for (const f of [-2, 1]) add({ kind: 'cap', z: 6.95, mat: 'bottom', band: 1, a: [knee + f - 1, hipY - 1], b: [knee + f - 1.6, fall + 1], r1: 0.4, r2: 0.6 });
  } else {
    const hem = k.bottom === 'skirt' ? B.foot + B.leg * 0.4 : B.foot + 5;
    add({ kind: 'poly', z: 4.1, mat: 'bottom', pts: [T(-hp * 1.05, hipY + 3), T(hp * 1.05, hipY + 3), [hp + 4.5, hem + 1], [hp + 3, hem - 0.5], [-hp - 2.5, hem - 0.5], [-hp - 3.2, hem + 1]] });
    // folds
    for (const f of [-0.35, 0.3, 0.75]) add({ kind: 'cap', z: 4.15, mat: 'bottom', band: 1, a: [hp * f, hipY - 3], b: [hp * f * 1.4 + 0.8, hem + 1], r1: 0.4, r2: 0.6 });
  }
}

function topShapes(r: Rig): void {
  const { B, k, hipY, shY, sh, hp, waistY, skirt, T, coat, add } = r;
  if (k.top === 'shirt' || k.top === 'vest' || k.top === 'jacket' || k.top === 'sweater' || k.top === 'striped') {
    // belt
    if (!skirt || k.top !== 'sweater') add({ kind: 'cap', z: 4.5, mat: 'trim', a: T(-hp * 1.04, hipY + 1.6), b: T(hp * 1.06, hipY + 1.6), r1: 1.0, r2: 1.0 });
    add({ kind: 'ell', z: 4.6, mat: 'held', gloss: true, c: T(hp * 0.55, hipY + 1.6), rx: 1.3, ry: 1.2 });
  }
  if (k.top === 'sweater') add({ kind: 'cap', z: 4.4, mat: 'top', band: 1, a: T(-hp * 1.05, hipY + 0.5), b: T(hp * 1.08, hipY + 0.5), r1: 1.3, r2: 1.3 });
  if (k.top === 'jacket') {
    add({ kind: 'poly', z: 4.3, mat: 'top', pts: [T(-hp - 1, hipY + 3), T(hp + 1.4, hipY + 3), [hp + 2.2, hipY - 4.5], [-hp - 1.6, hipY - 4.5]] });
    add({ kind: 'poly', z: 4.35, mat: 'accent', pts: [T(sh * 0.2, shY - 0.5), T(sh * 0.62, shY - 1), T(hp * 0.92, waistY - 3), T(hp * 0.62, hipY - 4), T(hp * 0.36, hipY - 4)] });
    add({ kind: 'cap', z: 4.36, mat: 'top', band: 3, a: T(sh * 0.62, shY - 1.2), b: T(hp * 0.95, hipY - 4), r1: 0.5, r2: 0.5 });
    for (let i = 0; i < 3; i++) add({ kind: 'ell', z: 4.4, mat: 'held', gloss: true, c: T(hp * 0.25, shY - 5 - i * 5), rx: 0.6, ry: 0.6 });
  }
  if (coat && r.pose.seat !== undefined) {
    // seated, the coat's tails lie spread behind, the lining along the open front
    add({ kind: 'poly', z: 4.3, mat: 'top', pts: [T(-hp - 0.8, hipY + 3), T(hp + 1, hipY + 3), [hp + 2, hipY - 2], [hp - 2, hipY - 4.4], [-hp - 6, hipY - 4.4], [-hp - 4.4, hipY - 1.6]] });
    add({ kind: 'poly', z: 4.35, mat: 'accent', pts: [T(sh * 0.22, shY - 0.2), T(sh * 0.55, shY - 0.5), T(hp * 0.78, waistY - 4), T(hp * 0.85, hipY), T(hp * 0.45, hipY), T(hp * 0.32, waistY - 3)] });
    add({ kind: 'cap', z: 4.37, mat: 'top', band: 3, a: T(sh * 0.58, shY - 0.6), b: T(hp * 0.92, waistY - 4), r1: 0.6, r2: 0.6 });
  } else if (coat) {
    const hem = k.top === 'longcoat' ? B.foot + B.leg * 0.25 : B.foot + B.leg * 0.48;
    add({ kind: 'poly', z: 4.3, mat: 'top', pts: [T(-hp - 0.8, hipY + 3), T(hp + 1, hipY + 3), [hp + 5.5, hem + 1.5], [hp + 3.5, hem], [-hp - 1, hem - 0.6], [-hp - 4, hem + 1]] });
    // the open front: the lining in the accent, the lit edge of the lapel, buttons
    add({ kind: 'poly', z: 4.35, mat: 'accent', pts: [T(sh * 0.22, shY - 0.2), T(sh * 0.55, shY - 0.5), T(hp * 0.78, waistY - 4), T(hp * 0.85, hipY), [hp + 2.4, hem + 3], [hp + 1.2, hem + 3], T(hp * 0.45, hipY), T(hp * 0.32, waistY - 3)] });
    add({ kind: 'cap', z: 4.37, mat: 'top', band: 3, a: T(sh * 0.58, shY - 0.6), b: T(hp * 0.92, waistY - 4), r1: 0.6, r2: 0.6 });
    add({ kind: 'cap', z: 4.37, mat: 'top', band: 3, a: T(hp * 0.92, waistY - 4), b: [hp + 3.3, hem + 2], r1: 0.5, r2: 0.5 });
    for (let i = 0; i < 3; i++) add({ kind: 'ell', z: 4.4, mat: 'held', gloss: true, c: T(hp * 0.2, shY - 6 - i * 5), rx: 0.6, ry: 0.6 });
    for (const f of [-0.5, 0.15]) add({ kind: 'cap', z: 4.36, mat: 'top', band: 1, a: [hp * f, hipY - 2], b: [hp * f * 1.5 - 0.4, hem + 1.5], r1: 0.4, r2: 0.6 });
  }

}

/** How far over the middle of the head the hair begins, in head radii: a child's thick fringe hangs lower, unless a hat holds it. */
export const fringeOf = (k: Look): number => (k.child && k.headwear === 'none' ? 0.26 : 0.42);
/** How far a child's eye, nose and mouth sit below a grown-up's, in head radii. */
export const CHILD_FACE_LOW = 0.06;
/**
 * The noses, as the 1991 game's people have them: small, right under the eye on a flat face, one or two of its pixels out and
 * as many high, never hooked or drooping over the mouth. `out` is how far past the face, `high` how far down from the eye.
 */
const NOSES = { button: { out: 2, high: 2.4 }, long: { out: 2.6, high: 4 }, bulb: { out: 3.2, high: 3.6 } } as const;
const CHILD_NOSE = { out: 1.6, high: 2 };

function headShapes(r: Rig): P {
  const { k, b, shY, neckTop, hr, hw, head, add } = r;
  // --- neck, head, face shapes
  add({ kind: 'cap', z: 5, mat: 'skin', a: [neckTop[0] - 0.6, shY - 1], b: [neckTop[0] - 0.2, neckTop[1] + 1.5], r1: 2.0 * Math.min(b, 1.2), r2: 1.8 });
  add({ kind: 'ell', z: 6, mat: 'skin', gloss: true, c: head, rx: hw, ry: hr });
  add({ kind: 'ell', z: 6.05, mat: 'skin', gloss: true, c: [head[0] + hw * 0.24, head[1] - hr * 0.42], rx: hw * 0.72, ry: hr * 0.56 });
  add({ kind: 'ell', z: 6.1, mat: 'skin', shift: -1, c: [head[0] - hw * 0.3, head[1] - hr * 0.06], rx: 1.1, ry: 1.7 });
  // a child's face sits a little lower (d154)
  const low = k.child ? hr * CHILD_FACE_LOW : 0;
  const nose = k.child ? CHILD_NOSE : NOSES[k.nose], front = head[0] + hw * 0.94, top = head[1] - hr * 0.06 - low;
  const tip: P = [front + nose.out, top - nose.high];
  add({ kind: 'poly', z: 6.5, mat: 'skin', gloss: true, pts: [[front - 2.4, top + 0.6], [front - 0.2, top + 0.6], [tip[0], tip[1] + nose.high * 0.55], [tip[0], tip[1] + 0.2], [front - 2.4, tip[1]]] });
  if (k.nose === 'bulb' && !k.child) add({ kind: 'ell', z: 6.55, mat: 'skin', gloss: true, c: [front + nose.out * 0.42, tip[1] + 1.7], rx: nose.out * 0.62, ry: 1.9 });

  return tip;
}

function hairShapes(r: Rig, tip: P): void {
  const { k, shY, neckTop, hr, hw, head, add } = r;
  // hair: a cap over the skull that leaves the face, with styles
  // the hairline: over the brow in front, down the sideburn in front of the ear, the whole back of the head
  const faceFree: Clip = (x, y) => y > head[1] + hr * fringeOf(k) - Math.max(0, head[0] - hw * 0.2 - x) * 0.6 || x < head[0] - hw * 0.5;
  const hairCap = (extra: number, z = 6.8) =>
    add({ kind: 'ell', z, mat: 'hair', gloss: true, c: [head[0] - hw * 0.12, head[1] + hr * 0.14], rx: hw * (1.06 + extra), ry: hr * (1.04 + extra * 0.6), clip: faceFree });
  if (k.hair === 'short') hairCap(0.02);
  if (k.hair === 'bun') {
    hairCap(0.04);
    add({ kind: 'ell', z: 6.75, mat: 'hair', gloss: true, c: [head[0] - hw * 0.98, head[1] + hr * 0.62], rx: hw * 0.55, ry: hr * 0.46 });
  }
  if (k.hair === 'long') {
    hairCap(k.headwear === 'none' ? 0.12 : 0.02);
    add({ kind: 'poly', z: 3.6, mat: 'hair', pts: [[head[0] - hw * 1.2, head[1] + hr * 0.3], [head[0] + hw * 0.1, head[1] + hr * 0.1], [head[0] + hw * 0.0, shY - 5], [head[0] - hw * 0.6, shY - 8], [head[0] - hw * 1.35, shY - 5]] });
  }
  if (k.hair === 'curly') {
    for (const [dx, dy, r] of [[-0.9, 0.5, 0.42], [-0.4, 0.95, 0.42], [0.25, 0.95, 0.4], [-1.0, -0.1, 0.38], [0.6, 0.65, 0.34]] as const)
      if (!underHat(k, dy)) add({ kind: 'ell', z: 6.8, mat: 'hair', gloss: true, c: [head[0] + hw * dx, head[1] + hr * dy], rx: hw * r * 1.1, ry: hr * r, clip: faceFree });
  }
  if (k.hair === 'plaits') {
    // the near plait hangs from behind the ear over the shoulder, knot by knot, its end tied in the shirt's second colour
    hairCap(0.04);
    for (let i = 0; i < 4; i++) add({ kind: 'ell', z: 6.86 + i * 0.01, mat: 'hair', band: i % 2 ? 2 : 3, c: [head[0] - hw * (0.74 + i * 0.05), head[1] - hr * (0.42 + i * 0.34)], rx: 2.2, ry: hr * 0.24 });
    add({ kind: 'ell', z: 6.95, mat: 'trim', band: 3, c: [head[0] - hw * 0.92, head[1] - hr * 1.72], rx: 1.7, ry: 1 });
    add({ kind: 'ell', z: 6.9, mat: 'hair', band: 2, c: [head[0] - hw * 0.94, head[1] - hr * 1.94], rx: 1.7, ry: 1.7 });
  }
  if (k.hair === 'bald') {
    // the fringe hangs down the nape to the collar, as it does seen from behind
    add({ kind: 'poly', z: 5.5, mat: 'hair', gloss: true, pts: [[head[0] - hw * 1.12, head[1]], [head[0] - hw * 0.3, head[1] - hr * 0.2], [neckTop[0] - 0.6, shY + 0.6], [neckTop[0] - 3, shY - 1.2], [head[0] - hw * 1.08, shY + 0.8]] });
    add({ kind: 'ell', z: 6.8, mat: 'hair', c: [head[0] - hw * 0.4, head[1] - hr * 0.02], rx: hw * 0.78, ry: hr * 0.48, clip: (x, y) => x < head[0] - hw * 0.12 && y < head[1] + hr * 0.3 });
  }
  if (k.beard === 'full')
  {
    add({ kind: 'ell', z: 6.6, mat: 'hair', gloss: true, c: [head[0] + hw * 0.12, head[1] - hr * 0.78], rx: hw * 0.72, ry: hr * 0.52, clip: (x, y) => y < head[1] - hr * 0.42 && x > head[0] - hw * 0.5 && x < head[0] + hw * 0.78 });
    // the whiskers run up to the hair, so no neck shows between them
    add({ kind: 'ell', z: 6.55, mat: 'hair', gloss: true, c: [head[0] - hw * 0.46, head[1] - hr * 0.56], rx: hw * 0.46, ry: hr * 0.46 });
    add({ kind: 'cap', z: 6.6, mat: 'hair', gloss: true, a: [head[0] + hw * 0.15, head[1] - hr * 0.9], b: [head[0] + hw * 0.25, head[1] - hr * 1.45], r1: hw * 0.5, r2: 1.0 });
  }
  if (k.beard === 'full' || k.beard === 'moustache')
    add({ kind: 'cap', z: 6.7, mat: 'hair', gloss: true, a: [head[0] + hw * 0.42, tip[1] - 1], b: [head[0] + hw * 1.04, tip[1] - 1.1], r1: 1.2, r2: 1 });
}

function wearShapes(r: Rig): void {
  const { k, b, shY, sh, neckTop, hr, hw, head, T, add } = r;
  if (k.headwear === 'cap') {
    add({ kind: 'ell', z: 7, mat: 'top', c: [head[0] - hw * 0.05, head[1] + hr * 0.66], rx: hw * 1.12, ry: hr * 0.44 });
    add({ kind: 'cap', z: 7.1, mat: 'trim', a: [head[0] - hw * 1.02, head[1] + hr * 0.38], b: [head[0] + hw * 0.92, head[1] + hr * 0.38], r1: 1.1, r2: 1.1 });
    add({ kind: 'poly', z: 7.2, mat: 'feet', gloss: true, pts: [[head[0] + hw * 0.4, head[1] + hr * 0.44], [head[0] + hw * 1.5, head[1] + hr * 0.26], [head[0] + hw * 1.46, head[1] + hr * 0.04], [head[0] + hw * 0.4, head[1] + hr * 0.2]] });
  }
  if (k.headwear === 'beanie') {
    add({ kind: 'ell', z: 7, mat: 'accent', c: [head[0] - hw * 0.12, head[1] + hr * 0.5], rx: hw * 1.1, ry: hr * 0.62, clip: (_x, y) => y > head[1] + hr * 0.18 });
    add({ kind: 'cap', z: 7.1, mat: 'accent', band: 1, a: [head[0] - hw * 1.12, head[1] + hr * 0.3], b: [head[0] + hw * 0.95, head[1] + hr * 0.3], r1: 1.3, r2: 1.3 });
  }
  if (k.headwear === 'stocking') {
    // a knitted stocking cap, the student's (a red hat): a snug crown, a ribbed cuff, and the long
    // tip flopped back and down behind the head, our own shape (no brim, no bobble)
    add({ kind: 'ell', z: 7, mat: 'accent', c: [head[0] - hw * 0.12, head[1] + hr * 0.5], rx: hw * 1.08, ry: hr * 0.72, clip: (_x, y) => y > head[1] + hr * 0.2 });
    add({ kind: 'cap', z: 7.1, mat: 'accent', band: 2, a: [head[0] - hw * 1.1, head[1] + hr * 0.26], b: [head[0] + hw * 0.62, head[1] + hr * 0.3], r1: 1.5, r2: 1.4 });
    add({ kind: 'cap', z: 6.95, mat: 'accent', a: [head[0] - hw * 0.55, head[1] + hr * 0.7], b: [head[0] - hw * 1.55, head[1] - hr * 0.45], r1: hw * 0.42, r2: 1.2 });
    add({ kind: 'ell', z: 7.06, mat: 'accent', band: 1, c: [head[0] - hw * 1.6, head[1] - hr * 0.55], rx: 1.4, ry: 1.6 });
  }
  if (k.headwear === 'papercap') {
    // a folded paper cap of the coat's cloth, worn low and long front to back, a crease along it (an ice cream seller's, ft_Y_17)
    add({ kind: 'poly', z: 7, mat: 'top', gloss: true, pts: [[head[0] - hw * 1.05, head[1] + hr * 0.3], [head[0] + hw * 0.95, head[1] + hr * 0.3], [head[0] + hw * 0.62, head[1] + hr * 1.02], [head[0] - hw * 0.78, head[1] + hr * 1.02]] });
    add({ kind: 'cap', z: 7.1, mat: 'top', band: 1, a: [head[0] - hw * 0.95, head[1] + hr * 0.52], b: [head[0] + hw * 0.85, head[1] + hr * 0.52], r1: 0.6, r2: 0.6 });
  }
  if (k.headwear === 'brimhat') {
    add({ kind: 'ell', z: 7, mat: 'accent', c: [head[0] - hw * 0.1, head[1] + hr * 0.75], rx: hw * 0.95, ry: hr * 0.5 });
    add({ kind: 'ell', z: 7.1, mat: 'accent', gloss: true, c: [head[0] + hw * 0.05, head[1] + hr * 0.42], rx: hw * 1.9, ry: 1.4 });
  }
  hatOn(k, { c: head, w: hw, h: hr }, 'side', add);
  if (k.neckwear === 'scarf') {
    add({ kind: 'ell', z: 5.5, mat: 'trim', c: [neckTop[0] - 0.2, shY + 0.6], rx: 4.4 * b, ry: 2.6 });
    add({ kind: 'cap', z: 5.6, mat: 'trim', a: T(sh * 0.3, shY), b: T(sh * 0.42, shY - 11), r1: 1.8, r2: 1.5 });
    add({ kind: 'cap', z: 5.6, mat: 'trim', band: 1, a: T(sh * 0.42, shY - 11.5), b: T(sh * 0.48, shY - 12.5), r1: 1.4, r2: 1.4 });
  }

}

/** The gaps between the fingers of a hand at the end of an arm from `from`: only a near person's hand is big enough for them. */
export function fingers(r: Rig, from: P, hand: P, z: number): void {
  const { B, add } = r, dx = hand[0] - from[0], dy = hand[1] - from[1], long = Math.hypot(dx, dy) || 1;
  const along: P = [dx / long, dy / long];
  for (const side of [-0.42, 0.3]) {
    const at = (d: number): P => [hand[0] + (along[0] * d - along[1] * side) * B.hand, hand[1] + (along[1] * d + along[0] * side) * B.hand];
    add({ kind: 'cap', z, mat: 'skin', band: 1, flat: true, a: at(0.35), b: at(0.95), r1: 0.4, r2: 0.4 });
  }
}

/** How much further than an empty hand a guitar's neck reaches. */
const GUITAR_ROOM = 14;
/** Where a guitar lies on the lap of one who sits: a place `d` along its neck from the middle of its body and `up` over that line, its sound hole, and the neck where the far hand is. */
function guitarOf({ B, hipY, hp }: Rig): { along: P; at: (d: number, up?: number) => P; hole: P; neck: P } {
  const size = B.head / BODY_A.head, slope = 0.5, along: P = [Math.cos(slope), Math.sin(slope)], c: P = [hp * 0.55 + 4 * size, hipY + 9.5 * size];
  const at = (d: number, up = 0): P => [c[0] + along[0] * d - along[1] * up, c[1] + along[1] * d + along[0] * up];
  return { along, at, hole: at(3.4 * size), neck: at(19 * size, -1 * size) };
}

/** How much further than an empty hand an accordion drawn wide open reaches. */
const ACCORDION_ROOM = 6;
/**
 * An accordion before the chest of whoever wears it, on its straps: the box with the keys against the body, the bellows and the outer box, `open` as far as `Pose.sway` draws it.
 * `at` is a place in it, `d` out from the body (0 to 1 over its whole width) and `up` over its middle; drawn open, it hangs down a little at its outer end. Seen from the front, `middle` is where its middle is.
 */
function accordionOf({ B, shY, sh, sway }: Rig, middle?: number): { size: number; keys: number; bass: number; at: (d: number, up?: number) => P } {
  const size = B.head / BODY_A.head, wide = 21 * size + sway * 2.2 * size, from = middle === undefined ? sh * 0.28 : middle - wide / 2, mid = shY - 14.5 * size;
  return { size, keys: 0.36, bass: 0.72, at: (d, up = 0) => [from + d * wide, mid + up * size - d * d * (1.5 + sway) * size] };
}

/** Where the hands are on a guitar: the near one at the strings, the far one round the neck. */
function guitarHands(r: Rig): { strings: P; neck: P } {
  const { hole, neck } = guitarOf(r), size = r.B.head / BODY_A.head, [dx, dy] = r.pose.grip ?? [0, 0];
  return { strings: [hole[0] - 4 * size, hole[1] + 1.5 - r.sway * 1.6 * size], neck: [neck[0] + dx, neck[1] + dy] };
}

/** Where the hands are on an accordion: the near one on the keys, but for a word it goes with; the far one in the strap of the outer box. */
function accordionHands(r: Rig): { keys: P | null; strap: P } {
  const { at } = accordionOf(r), keys = at(0.24, r.sway * 0.6 - 2.5);
  return { keys: r.pose.mouth === undefined ? [keys[0] - 1, keys[1]] : null, strap: at(0.84, -1) };
}

/** A rod goes through the near fist: before the sleeve and the far hand, behind the near hand and its fingers. */
export const ROD_Z = 9.15;

function armShapes(r: Rig): P {
  const { B, k, pose, b, hipY, shY, sh, hp, T, coat, topMat, playing, sxN, sxB, g, add } = r;
  // --- arms
  const ua = B.upperArm;
  const fa = B.foreArm;
  // seen from the side the near arm hangs over the middle of the body, and the far one is behind it but for its hand
  const shN: P = T(-sh * 0.22, shY - 4.6);
  const shF: P = T(sh * 0.1, shY - 4.6);
  const place = (S: P, hd: Hand | undefined, rest: P, restBend: number) =>
    hd?.at ? ik(S, [S[0] + hd.at[0], S[1] + hd.at[1]], ua, fa, hd.bend ?? -1) : ik(S, [S[0] + rest[0], S[1] + rest[1]], ua, fa, restBend);
  let far = place(shF, pose.far, [7.5, -(ua + fa) * 0.88], -1);
  let near = place(shN, pose.near, [2.4, -(ua + fa) * 0.93], -1);
  if (pose.clasp) {
    const c = T(hp * 0.75 + 1.5, hipY + 2.5);
    near = ik(shN, [c[0] + 0.5, c[1]], ua, fa, -1);
    far = ik(shF, [c[0] - 1.2, c[1] + 0.8], ua, fa, -1);
  }
  const farZ = 2;
  let farHandZ = pose.clasp ? 8.7 : 2.2;
  if (k.held === 'sax' && playing) {
    far = ik(shF, lerp(sxN, sxB, 0.3), ua, fa, -1);
    near = ik(shN, lerp(sxN, sxB, 0.82), ua, fa, -1);
    farHandZ = 8.5;
  } else if (k.held === 'lantern' && !pose.near?.at) {
    near = ik(shN, [sh + 5, hipY + 3], ua, fa, -1);
  } else if (k.held === 'rod' && !pose.near?.at) {
    // the rod gripped before the belly, its butt down by the hip; seated, in both hands over the knees
    near = ik(shN, [sh + 6, hipY + 6], ua, fa, -1);
    // the far hand grips the rod before the near one, with its arm behind the near arm
    if (pose.seat !== undefined) {
      const grip = pose.grip ?? [5, 2.5];
      far = ik(shF, [sh + 6 + grip[0], hipY + 6 + grip[1]], ua, fa, -1);
      farHandZ = 8.7;
    }
  } else if (k.held === 'fish' && !pose.near?.at) {
    // a stick held out over the fire, the other hand on the knee
    near = ik(shN, [sh + 6, hipY + 9 + (pose.sway ?? 0)], ua, fa, -1);
    if (pose.seat !== undefined) far = ik(shF, [sh - 1, hipY + 4], ua, fa, -1);
    if (pose.seat !== undefined) farHandZ = 8.5;
  } else if (k.held === 'guitar') {
    // the near hand at the strings, the far one round the neck
    const { strings, neck } = guitarHands(r);
    near = ik(shN, strings, ua, fa, -1);
    far = ik(shF, neck, ua, fa, -1);
    // the arm goes behind it, and the hand comes round the neck
    farHandZ = 8;
  } else if (k.held === 'accordion') {
    const { keys, strap } = accordionHands(r);
    near = keys ? ik(shN, keys, ua, fa, -1) : near;
    far = ik(shF, strap, ua, fa, -1);
    farHandZ = 8.05;
  } else if ((k.held === 'reel' || k.held === 'cone') && !pose.near?.at) {
    // shown in front of the chest, as a visitor at a door shows what it brings (ft_Y_17)
    near = ik(shN, k.held === 'reel' ? [sh + 5, shY - 14] : [sh + 6, shY - 10], ua, fa, -1);
  }
  const arm = (S: P, a: { e: P; w: P }, z: number, zf: number, shift: number) => {
    add({ kind: 'cap', z, mat: topMat === 'accent' ? 'accent' : 'top', shift, a: S, b: a.e, r1: B.arm * b, r2: B.arm * 0.88, run: r.shY - S[1] });
    add({ kind: 'cap', z: zf, mat: topMat === 'accent' ? 'accent' : 'top', shift, a: a.e, b: a.w, r1: B.arm * 0.88, r2: B.arm * 0.8, run: r.shY - S[1] + ua });
    if (coat || k.top === 'sweater' || k.top === 'jacket') {
      const c0 = lerp(a.e, a.w, 0.78);
      add({ kind: 'cap', z: zf + 0.1, mat: coat ? 'accent' : 'top', shift, ...(coat ? {} : { band: 1 + shift }), a: c0, b: a.w, r1: B.arm * 1.0, r2: B.arm * 1.0 });
    }
    const hand: P = lerp(a.e, a.w, 1.2);
    add({ kind: 'ell', z: zf + 0.2, mat: 'skin', shift, c: hand, rx: B.hand, ry: B.hand * 1.15 });
    if (g < LIFE_GRID) fingers(r, a.e, hand, zf + 0.3);
    return hand;
  };
  const handF = arm(shF, far, farZ, farHandZ, -1);
  if (k.held === 'guitar') add({ kind: 'ell', z: 8.6, mat: 'skin', c: handF, rx: B.hand * 0.9, ry: B.hand });
  const handN = arm(shN, near, 9, 9, 0);

  return handN;
}

/** The accordion before the chest: a box with a row of keys, the bellows in folds, and the outer box with its rows of buttons, edged in the pale of its keys. */
export function accordionShapes(r: Rig, middle?: number): void {
  const { add } = r, z = 8.1, { at, size, keys, bass } = accordionOf(r, middle);
  const box = (a: number, b: number, tall: number): P[] => [at(a, tall), at(b, tall - 0.6), at(b, -tall + 0.6), at(a, -tall)];
  // as many folds as can be told apart, dark in between
  const folds = Math.max(1, Math.min(5, Math.floor((at(bass)[0] - at(keys)[0]) / (2 * r.g))));
  add({ kind: 'poly', z, mat: 'pale', band: 2, flat: true, pts: box(keys, bass, 8.6) });
  for (let i = 0; i < folds; i++) {
    const d = keys + ((bass - keys) * (i + 0.5)) / folds;
    add({ kind: 'cap', z: z + 0.05, mat: 'feet', band: 0, flat: true, a: at(d, 7.8), b: at(d, -7.8), r1: r.g * 0.4, r2: r.g * 0.4 });
  }
  add({ kind: 'poly', z: z + 0.1, mat: 'held', gloss: true, pts: box(0, keys, 10.5) });
  add({ kind: 'poly', z: z + 0.1, mat: 'held', gloss: true, pts: box(bass, 1, 9.8) });
  // the keys, with the gaps between them, and the outer box's grille
  add({ kind: 'poly', z: z + 0.2, mat: 'pale', band: 4, flat: true, pts: box(0.12, 0.27, 8.6) });
  for (let up = -5.4; up <= 6; up += 2.7) add({ kind: 'cap', z: z + 0.25, mat: 'feet', band: 0, flat: true, a: at(0.1, up), b: at(0.2, up), r1: 0.5 * size, r2: 0.5 * size });
  for (const up of [-4.5, 0, 4.5]) add({ kind: 'ell', z: z + 0.2, mat: 'pale', band: 3, flat: true, c: at(0.89, up), rx: 0.7 * size, ry: 0.7 * size });
}

function heldShapes(r: Rig, handN: P): void {
  const { k, hipY, shY, sh, hp, T, playing, mouth, sxN, sxB, sxU, sxBell, add } = r;
  // --- the held thing
  if (k.held === 'folder') {
    // tucked under the near arm, against the side
    // pinched under the arm: it sticks out before and behind it, tipped forward
    const c: P = T(sh * 0.35, shY - 9);
    add({ kind: 'poly', z: 8.5, mat: 'held', pts: [[c[0] - 7, c[1] + 2.5], [c[0] + 7.5, c[1] + 4.5], [c[0] + 8, c[1] - 1.5], [c[0] - 6.5, c[1] - 3.5]] });
    add({ kind: 'cap', z: 8.6, mat: 'held', band: 4, a: [c[0] - 6.6, c[1] + 2.2], b: [c[0] + 7.4, c[1] + 4.2], r1: 0.5, r2: 0.5 });
    add({ kind: 'cap', z: 8.6, mat: 'trim', a: [c[0] + 3, c[1] + 4], b: [c[0] + 3.5, c[1] - 2.5], r1: 0.6, r2: 0.6 });
  }
  if (k.pocket === 'metronome') {
    // a little wooden pyramid with its rod, peeking from the coat pocket
    const p0: P = [-hp * 0.45, hipY - 2];
    add({ kind: 'poly', z: 8.2, mat: 'held', gloss: true, pts: [[p0[0] - 2.4, p0[1]], [p0[0] + 2.4, p0[1]], [p0[0] + 0.8, p0[1] + 5.5], [p0[0] - 0.8, p0[1] + 5.5]] });
    add({ kind: 'cap', z: 8.3, mat: 'feet', band: 4, a: [p0[0], p0[1] + 1], b: [p0[0] + 1.2, p0[1] + 6.5], r1: 0.4, r2: 0.4 });
    add({ kind: 'cap', z: 8.35, mat: 'top', band: 1, a: [p0[0] - 3.4, p0[1] - 0.2], b: [p0[0] + 3.4, p0[1] - 0.2], r1: 1.1, r2: 1.1 });
  }
  if (k.held === 'lantern') {
    const top: P = [handN[0] + 0.4, handN[1] - 2.2];
    add({ kind: 'cap', z: 9.5, mat: 'feet', a: handN, b: top, r1: 0.45, r2: 0.45 });
    add({ kind: 'poly', z: 9.6, mat: 'feet', pts: [[top[0] - 3, top[1] - 1], [top[0] + 3, top[1] - 1], [top[0] + 2, top[1] + 0.6], [top[0] - 2, top[1] + 0.6]] });
    add({ kind: 'poly', z: 9.6, mat: 'held', band: 4, pts: [[top[0] - 2.4, top[1] - 1], [top[0] + 2.4, top[1] - 1], [top[0] + 2.4, top[1] - 8], [top[0] - 2.4, top[1] - 8]] });
    add({ kind: 'cap', z: 9.65, mat: 'feet', a: [top[0], top[1] - 1], b: [top[0], top[1] - 8], r1: 0.4, r2: 0.4 });
    add({ kind: 'poly', z: 9.7, mat: 'feet', pts: [[top[0] - 3, top[1] - 8], [top[0] + 3, top[1] - 8], [top[0] + 3, top[1] - 9.6], [top[0] - 3, top[1] - 9.6]] });
  }
  if (k.held === 'rod' && r.pose.float !== undefined) {
    // held up, it ends at the frame's top, and its line falls to the water
    const end: P = [handN[0] + 9, r.oy - 4], float: P = [end[0], r.pose.float];
    add({ kind: 'cap', z: ROD_Z, mat: 'held', a: [handN[0] - 2, handN[1] - 4], b: handN, r1: 1.2, r2: 1.1 });
    add({ kind: 'cap', z: ROD_Z, mat: 'held', gloss: true, a: handN, b: end, r1: 1.2, r2: 1 });
    add({ kind: 'cap', z: 0.6, mat: 'pale', band: 3, flat: true, a: end, b: float, r1: 0.7, r2: 0.7 });
    add({ kind: 'ell', z: 0.7, mat: 'trim', c: float, rx: 1.6, ry: 1.8 });
  } else if (k.held === 'rod') {
    // a long fishing rod in the near hand, its butt by the hip, its tip high and out before him; the line hangs from the
    // tip with a red float on it. The tip keeps inside the frame's margin (`W`, `H`)
    // seated he holds it low and far out, over the water
    const seated = r.pose.seat !== undefined;
    const butt: P = seated ? [handN[0] - 9, handN[1] - 4] : [handN[0] - 2.5, handN[1] - 9];
    const tip: P = [r.w * r.g - r.ox - 3, seated ? handN[1] + 21 : r.oy - 5];
    add({ kind: 'cap', z: ROD_Z, mat: 'held', a: butt, b: handN, r1: 1.2, r2: 1.0 });
    add({ kind: 'cap', z: ROD_Z, mat: 'held', gloss: true, a: handN, b: tip, r1: 1.3, r2: 1.05 });
    const float: P = [tip[0], r.pose.line === undefined ? tip[1] - 16 : 1 - r.pose.line];
    if (seated) {
      // the line falls in a slack bow
      const bow: P = [tip[0] - 2.6, float[1] + (tip[1] - float[1]) * 0.45];
      add({ kind: 'cap', z: 9.3, mat: 'pale', band: 3, a: tip, b: bow, r1: 1.1, r2: 1.1, flat: true });
      add({ kind: 'cap', z: 9.3, mat: 'pale', band: 3, a: bow, b: float, r1: 1.1, r2: 1.1, flat: true });
    } else add({ kind: 'cap', z: 9.3, mat: 'held', band: 4, a: tip, b: float, r1: 0.9, r2: 0.9 });
    add({ kind: 'ell', z: 9.35, mat: 'trim', c: float, rx: seated ? 2.1 : 1.6, ry: 2.0 });
  }
  if (k.held === 'fish') {
    // the peeled stick the fish is grilled on; the fish itself is set by hand (`fishOnStick`)
    const c = fishAt(handN);
    add({ kind: 'cap', z: 9.3, mat: 'held', gloss: true, a: [handN[0] - 6, handN[1] - 1.5], b: [c[0] + 15, c[1] + 1], r1: 1.2, r2: 0.9 });
  }
  if (k.held === 'guitar') {
    // on the thigh of one who sits, at the hip of one who stands, its face to us, the neck up and out before him
    const { along, at, hole } = guitarOf(r), size = r.B.head / BODY_A.head;
    const bout = (d: number, rx: number, more = 0): void => add({ kind: 'ell', z: 8.1 + more / 10, mat: 'held', band: more ? 3 : 0, flat: true, c: at(d), rx: rx + 0.9 - more, ry: rx + 0.9 - more });
    for (const more of [0, 0.9]) { bout(-4 * size, 8.8 * size, more); bout(6.5 * size, 6.6 * size, more); }
    add({ kind: 'ell', z: 8.3, mat: 'feet', band: 0, flat: true, c: hole, rx: 2.1 * size, ry: 2.1 * size });
    add({ kind: 'cap', z: 8.3, mat: 'feet', band: 1, flat: true, a: at(-6.5 * size, 2 * size), b: at(-6.5 * size, -2 * size), r1: 0.7 * size, r2: 0.7 * size });
    add({ kind: 'cap', z: 8.4, mat: 'feet', a: at(7 * size), b: at(27 * size), r1: 1.3 * size, r2: 1.1 * size });
    add({ kind: 'cap', z: 8.45, mat: 'feet', band: 1, a: at(27.5 * size, 0.2), b: at(31 * size, along[1] * size), r1: 1.6 * size, r2: 1.9 * size });
  }
  if (k.held === 'accordion') accordionShapes(r);
  if (k.held === 'reel') {
    // a film reel held by its rim: a metal disc with six windows round the hub, film hanging from it
    const c: P = [handN[0] + 5, handN[1] + 1];
    add({ kind: 'cap', z: 8.9, mat: 'feet', band: 0, a: [c[0] + 6, c[1] - 2], b: [c[0] + 7, c[1] - 12], r1: 0.8, r2: 0.8 });
    add({ kind: 'ell', z: 9.0, mat: 'held', gloss: true, c, rx: 8, ry: 8 });
    for (let i = 0; i < 6; i++) add({ kind: 'ell', z: 9.1, mat: 'feet', band: 0, c: [c[0] + Math.cos(i * Math.PI / 3) * 4.6, c[1] + Math.sin(i * Math.PI / 3) * 4.6], rx: 1.4, ry: 1.4 });
    add({ kind: 'ell', z: 9.1, mat: 'feet', band: 0, c, rx: 1.2, ry: 1.2 });
  }
  if (k.held === 'cone') {
    // an ice cream held up in the hand: a waffle cone, a scoop on it in the trim's colour
    const top: P = [handN[0] + 0.6, handN[1] + 5];
    add({ kind: 'poly', z: 9.3, mat: 'held', gloss: true, pts: [[top[0] - 3.4, top[1]], [top[0] + 3.4, top[1]], [top[0] + 0.2, top[1] - 11]] });
    add({ kind: 'ell', z: 9.6, mat: 'trim', gloss: true, c: [top[0], top[1] + 3], rx: 4.4, ry: 3.8 });
  }
  if (k.held === 'sax') {
    if (playing) {
      add({ kind: 'cap', z: 8, mat: 'feet', a: mouth, b: sxN, r1: 0.6, r2: 0.8 });
      add({ kind: 'cap', z: 8, mat: 'held', gloss: true, a: sxN, b: sxB, r1: 1.2, r2: 2.3 });
      add({ kind: 'cap', z: 8, mat: 'held', gloss: true, a: sxB, b: sxU, r1: 2.3, r2: 2.8 });
      add({ kind: 'cap', z: 8, mat: 'held', gloss: true, a: sxU, b: sxBell, r1: 2.8, r2: 4.0 });
      add({ kind: 'ell', z: 8.1, mat: 'held', band: 0, c: sxBell, rx: 3.4, ry: 1.2 });
    } else {
      // carried in the hand by its neck, the bell by the knee
      const n0: P = [handN[0] + 0.6, handN[1] + 2.2];
      const b0: P = [handN[0] + 1.2, handN[1] - 9];
      const u0: P = [handN[0] + 2.6, handN[1] - 13];
      const bell: P = [handN[0] + 6.5, handN[1] - 7.5];
      add({ kind: 'cap', z: 8.8, mat: 'held', gloss: true, a: n0, b: b0, r1: 1.1, r2: 2.0 });
      add({ kind: 'cap', z: 8.8, mat: 'held', gloss: true, a: b0, b: u0, r1: 2.0, r2: 2.6 });
      add({ kind: 'cap', z: 8.8, mat: 'held', gloss: true, a: u0, b: bell, r1: 2.6, r2: 3.6 });
      add({ kind: 'ell', z: 8.9, mat: 'held', band: 0, c: bell, rx: 1.4, ry: 3.0 });
    }
  }

}

/**
 * The tone of a pixel of shape `i` lit `v`, from its neighbours (right, down, left, up; -1 is outside the figure):
 * flat bands of the material's tones; the shaded edge and the underside in the deepest; a contact shadow under what
 * lies in front, from the light's side.
 */
function bandAt(shapes: readonly Shape[], i: number, v: number, [right, down, left, up]: readonly number[]): number {
  const s = shapes[i]!;
  if (s.flat) return s.band ?? 2;
  let band = s.band ?? (v > 0.86 ? (s.gloss ? 4 : 3) : v > 0.58 ? 3 : v > 0.2 ? 2 : v > -0.22 ? 1 : 0);
  if (s.band === undefined) band += s.shift ?? 0;
  const outD = down! < 0;
  const out = right! < 0 || outD || left! < 0 || up! < 0;
  if (out && v < 0.32) band = Math.min(band, 0);
  else if (outD) band = Math.min(band, 1);
  else if (out && band > 3) band = 3;
  const front = (j: number) => j >= 0 && j !== i && shapes[j]!.z > s.z;
  if ((front(up!) || front(left!)) && !s.flatContact) band -= 1;
  else if (front(right!) || front(down!)) {
    const j = front(right!) ? right! : down!;
    if (shapes[j]!.mat === s.mat) band -= 1;
  }
  return band;
}

/**
 * A striped top's bands at size 1, in fine pixels, after the fisherman of the 1991 game: a pale collar, then broad bands of the
 * colour with narrower pale ones between.
 */
const STRIPES = { collar: 0.4, colour: 6, pale: 4 } as const;
/** Whether a point of a striped top is on a band of the colour: counted down the body from the collar, and down each sleeve. */
function onStripe(s: Shape, x: number, y: number, { B, shY }: Rig): boolean {
  let down = shY - y;
  if (s.kind === 'cap' && s.run !== undefined) {
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], long = Math.hypot(dx, dy) || 1;
    down = s.run + ((x - s.a[0]) * dx + (y - s.a[1]) * dy) / long;
  }
  const at = down / (B.head / BODY_A.head) - STRIPES.collar;
  return at >= 0 && at % (STRIPES.colour + STRIPES.pale) < STRIPES.colour;
}

/** A child's shaded hair: the hair's mid tone taken most of the way to its deepest, still the hair's colour. */
function childHairShade(hair: Ramp): number {
  const mix = (sh: number) => Math.round(((hair[2] >> sh) & 255) * 0.55 + ((hair[0] >> sh) & 255) * 0.45);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

export function paint(r: Rig): { rgba: Uint8Array; put: Put } {
  const { k, g, shapes, w, h, ox, oy } = r;
  // --- cast to pixels
  const ramps: Record<Mat, Ramp> = { ...k.ramps, legwear: k.ramps.feet, pale: PALE };
  shapes.sort((s1, s2) => s2.z - s1.z);
  const idx = new Int16Array(w * h).fill(-1);
  const val = new Float32Array(w * h);
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const x = (px + 0.5) * g - ox;
      const y = oy - (py + 0.5) * g;
      for (let i = 0; i < shapes.length; i++) {
        const v = hit(shapes[i]!, x, y);
        if (v === null) continue;
        idx[py * w + px] = i;
        val[py * w + px] = v;
        break;
      }
    }
  const at = (px: number, py: number): number => (px < 0 || py < 0 || px >= w || py >= h ? -1 : idx[py * w + px]!);
  const rgba = new Uint8Array(w * h * 4);
  const put = (px: number, py: number, c: number, a = 255) => {
    if (px < 0 || py < 0 || px >= w || py >= h) return;
    const o = (py * w + px) * 4;
    rgba[o] = (c >> 16) & 255;
    rgba[o + 1] = (c >> 8) & 255;
    rgba[o + 2] = c & 255;
    rgba[o + 3] = a;
  };
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const i = at(px, py);
      if (i < 0) continue;
      const s = shapes[i]!;
      const v = val[py * w + px]!;
      // a coat's own parts are one cloth and throw no shade on each other; an arm before it does
      const over = (j: number): boolean => j >= 0 && j !== i && shapes[j]!.z > s.z + (shapes[j]!.mat === s.mat ? 1 : 0);
      const band = g < LIFE_GRID && !s.flat && s.band === undefined && !isSmall(s)
        ? nearTone(s, (px + 0.5) * g - ox, oy - (py + 0.5) * g, v, over(at(px, py - 1)) || over(at(px - 1, py)))
        : bandAt(shapes, i, v, [at(px + 1, py), at(px, py + 1), at(px - 1, py), at(px, py - 1)]);
      // a child's face is never in the skin's two deepest tones, nor its hands in the deepest: on a small face they read as a beard (art review, d154)
      const tone = Math.max(k.child && s.mat === 'skin' ? (s.z >= 5 && s.z < 7 ? 2 : 1) : 0, Math.min(4, band));
      // a dark hair ramp's two shade tones are near black: on a child figure's big round head they make a black slab, so a
      // child figure's shaded hair is one deep tone of its own colour (art review, d154)
      // a striped top (the student's sailor shirt): broad bands of the trim round the body and the sleeves
      const mat = k.top === 'striped' && s.mat === 'top' && onStripe(s, (px + 0.5) * g - ox, oy - (py + 0.5) * g, r) ? 'trim' : s.mat;
      put(px, py, k.child && mat === 'hair' && tone < 2 ? childHairShade(ramps.hair) : ramps[mat][tone]!);
    }

  return { rgba, put };
}

/** The grid of a figure at life size and smaller (MI2's); one larger than life is cast finer. */
export const LIFE_GRID = 2;

/** The grid of a figure cast finer than life, for what is thinner than a block. */
export interface Fine { readonly g: number; readonly ox: number; readonly oy: number; readonly put: Put }

/**
 * What is set by hand, block by block (an eye, a mouth, a fish), is set on the life-size grid at every size: on a figure cast
 * finer, `put` fills all the pixels of its block, so an eye stays as large in the face.
 */
export function byHand(r: Rig, put: Put): { r: Rig & { fine?: Fine }; put: Put } {
  const { g } = r;
  if (g >= LIFE_GRID) return { r, put };
  const first = (block: number): number => Math.ceil((block * LIFE_GRID) / g - 0.5);
  return { r: { ...r, g: LIFE_GRID, fine: { g, ox: r.ox, oy: r.oy, put } }, put: (bx, by, c, a) => { for (let py = first(by); py < first(by + 1); py++) for (let px = first(bx); px < first(bx + 1); px++) put(px, py, c, a); } };
}

/** The red-brown of a near child's mouth, which shows on every skin. */
const SMILE = 0x8a3024;
/** A near child's shut mouth: one thin row of the figure's own pixels turned up at the ends, where a whole block reads as a beard. */
export function smile({ g, ox, oy, put }: Fine, [from, to]: readonly [number, number], y: number, both = false): void {
  const x0 = Math.round((from + ox) / g), x1 = Math.round((to + ox) / g), py = Math.round((oy - y) / g), c = SMILE;
  for (let px = x0; px < x1; px++) put(px, py, c);
  put(x0 - 1, py - 1, c);
  if (both) put(x1, py - 1, c);
}

/** Whether a raised brow is seen: a hat pulled down to the brow covers it. */
export const browsShow = (k: Look): boolean => k.headwear === 'none' || k.headwear === 'papercap';

/** The face, set by hand on MI2's grid (facing right, three quarters): an eye is one dark pixel, a mouth one pixel, a brow only when raised. */
function profile(r: Rig & { fine?: Fine }, put: Put): void {
  const { k, pose, g, hr, hw, head, ox, oy } = r;
  const fx = (x: number) => Math.floor((x + ox) / g);
  const fy = (y: number) => Math.floor((oy - y) / g);
  const eyeX = fx(head[0] + hw * 0.36);
  const eyeY = fy(head[1] + hr * 0.02 - (k.child ? hr * CHILD_FACE_LOW : 0));
  put(eyeX, eyeY, pose.eyes === 'shut' ? k.ramps.skin[0] : INK);
  if (pose.brows === 'up' && browsShow(k)) put(eyeX, eyeY - 2, k.ramps.hair[0]);
  const mx = fx(head[0] + hw * 0.8);
  const my = fy(head[1] - hr * 0.58);
  const mouth = pose.mouth ?? 'shut';
  if (mouth === 'shut' && k.child && r.fine) {
    smile(r.fine, [head[0] + hw * 0.62, head[0] + hw * 0.98], head[1] - hr * 0.62);
  } else if (mouth === 'shut') {
    if (k.beard !== 'full') put(mx, my, k.lips ? LIPS : k.ramps.skin[k.child ? 1 : 0]);
  } else {
    put(mx, my, MOUTH);
    if (mouth === 'round') put(mx, my + 1, MOUTH);
  }
}

/** The room a fish held out needs in the frame, in fine pixels: like every held thing it keeps its size on a small body. */
const FISH_ROOM = 34;
/** The middle of the fish on the stick a hand holds, seen from the side; from the front and behind it is not drawn. */
const fishAt = (hand: P): P => [hand[0] + 23, hand[1] + 4];
/** A herring, block by block, its mouth to the fire: a digit is a tone of `GRILLED`. */
const GRILLED: Ramp = [0x2e1a12, 0x8a4c1c, 0xd8942c, 0xf6cc74, 0xfde8b0];
const HERRING = ['1....1111..', '11.1111111.', '.1122222202', '11.333333..', '1....333...'];

function fishOnStick(r: Rig, put: Put, hand: P): void {
  const [x, y] = fishAt(hand);
  const px = Math.floor((x + r.ox) / r.g) - 5, py = Math.floor((r.oy - y) / r.g) - 2;
  HERRING.forEach((row, dy) => [...row].forEach((c, dx) => { if (c !== '.') put(px + dx, py + dy, GRILLED[Number(c)]!); }));
}

export function fade(r: Rig, rgba: Uint8Array): void {
  const { B, g, w, h, oy } = r;
  {
    const kneeY = B.foot + B.leg * 0.5;
    for (let py = 0; py < h; py++)
      for (let px = 0; px < w; px++) {
        const o = (py * w + px) * 4;
        if (!rgba[o + 3]) continue;
        const y = oy - py * g;
        const fade = y < kneeY + 4 ? (kneeY + 4 - y) / (kneeY + 4) : 0;
        if (hash(px, py) < fade * 1.25) rgba[o + 3] = 0;
        else rgba[o + 3] = 200;
      }
  }
}

/** One thing of a figure shown by itself: the hat alone or the striped shirt alone. */
export type FigurePart = 'hat' | 'shirt';
const PARTS: Readonly<Record<FigurePart, (s: Shape) => boolean>> = {
  hat: (s) => s.z >= 6.9 && s.z < 7.5 && (s.mat === 'accent' || s.mat === 'pale' || s.mat === 'trim'),
  shirt: (s) => s.mat === 'top' && (s.z === 4 || (s.kind === 'cap' && s.run !== undefined)),
};
/** The figure with only one of its things left on it, or as it is. */
export const onlyPart = (r: Rig, part?: FigurePart): Rig => (part ? { ...r, shapes: r.shapes.filter(PARTS[part]) } : r);

/** One frame of a person, cast on a grid of `g` x `g` fine pixels (MI2's grid is 2); pixels are in grid units. */
export function castFigure(B0: Body, k: Look, pose: Pose = {}, g = 2, part?: FigurePart): Figure {
  const r = rigOf(B0, k, pose, g);
  legShapes(r);
  bodyShapes(r);
  topShapes(r);
  const tip = headShapes(r);
  hairShapes(r, tip);
  wearShapes(r);
  const handN = armShapes(r);
  heldShapes(r, handN);
  const { rgba, put } = paint(onlyPart(r, part));
  const hand = byHand(r, put);
  if (!part) profile(hand.r, hand.put);
  if (k.held === 'fish') fishOnStick(hand.r, hand.put, handN);
  if (k.ghost) fade(r, rgba);
  return { w: r.w, h: r.h, rgba, ox: r.ox, oy: r.oy };
}


