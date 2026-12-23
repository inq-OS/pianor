import {
  byHand, CHEEK, CHILD_FACE_LOW, fade, hairShapes, headShapes, ik, INK, lerp, LIPS, MOUTH, paint, profile, rigOf, wearShapes,
  type Body, type Figure, type Look, type Mat, type P, type Pose, type Put, type Rig,
} from './figureModel';

/**
 * The template character seen from the front and from behind (walking toward the viewer, walking away): the same body,
 * ramps, grid and light as the side view in `figureModel.ts`, built symmetric about one column of blocks. As the 1991
 * game draws it: the arms held off the sides, a wide stance with the feet turned out, big boots, the coat open on its
 * lining in front and plain with a half belt behind, one dark pixel for each eye.
 */
export type Facing = 'toward' | 'away';

/** How a limb hangs in one frame of a facing walk; `right` is the viewer's right. */
export interface FacingPose extends Pose {
  /** each leg's swing, -1 (behind the body) to 1 (before it), and how far its foot is off the ground */
  readonly right?: { readonly swing: number; readonly lift: number };
  readonly left?: { readonly swing: number; readonly lift: number };
}

/** The middle of a block, so a head an odd number of blocks wide has an eye on each side and a nose between. */
const AXIS = 1;
/** How far a foot stands before or behind the body on the picture's ground, in fine pixels at full swing. */
const TREAD = 2.6;

type Side = 1 | -1;
const SIDES: readonly Side[] = [-1, 1];

function legs(r: Rig, pose: FacingPose, away: boolean): void {
  const { B, k, b, hipY, legMat, add } = r;
  const front = away ? -1 : 1;
  const size = B.thigh / 4.2;
  for (const s of SIDES) {
    const { swing, lift } = (s > 0 ? pose.right : pose.left) ?? { swing: 0, lift: 0 };
    // a leg before the body (toward the viewer) lies lower on the picture and over the other
    const near = swing * front;
    const gy = -near * TREAD * size + lift * size;
    const z = 2 + near * 0.6;
    const shift = near < -0.3 || lift > 3 ? -1 : 0;
    const hipAt: P = [AXIS + s * 3.6 * b * size, hipY - 1];
    // the lifted foot comes in under the body, the planted one stands wide
    const ankle: P = [AXIS + s * (lift > 1 ? 4.4 : 5.4) * b * size, gy + B.foot + 0.5];
    const knee: P = [(hipAt[0] + ankle[0]) / 2 + s * 0.7, (hipAt[1] + ankle[1]) / 2 + lift * 0.4];
    add({ kind: 'cap', z, mat: legMat, shift, a: hipAt, b: knee, r1: B.thigh * b, r2: B.thigh * 0.84 });
    add({ kind: 'cap', z, mat: legMat, shift, a: knee, b: ankle, r1: B.thigh * 0.84, r2: B.thigh * 0.66 });
    // the foot, turned out: seen from the front its toe comes down and out, from behind the heel stands and the toe peeps
    const out = away ? 2.2 : 3.4;
    add({ kind: 'poly', z: z + 0.4, mat: 'feet', shift, gloss: !away, pts: [
      [ankle[0] - s * 2.9 * size, gy + 4 * size], [ankle[0] + s * 2.4 * size, gy + 4 * size],
      [ankle[0] + s * (3 + out) * size, gy + 1.8 * size], [ankle[0] + s * (3.2 + out) * size, gy],
      [ankle[0] - s * 3 * size, gy],
    ] });
    if (k.feet === 'boots') {
      const top = lerp(ankle, knee, 0.55);
      add({ kind: 'cap', z: z + 0.5, mat: 'feet', shift, gloss: true, a: ankle, b: top, r1: B.thigh * 0.8, r2: B.thigh * 0.98 });
      add({ kind: 'cap', z: z + 0.6, mat: 'feet', shift, band: 3 + shift, a: [top[0] - B.thigh * 1.1, top[1]], b: [top[0] + B.thigh * 1.1, top[1]], r1: 1.1, r2: 1.1 });
    }
    // from behind, a foot leaving the ground shows its sole
    if (away && lift > 1.5) add({ kind: 'cap', z: z + 0.7, mat: 'feet', band: 0, a: [ankle[0] - 1.8, gy + 1], b: [ankle[0] + 1.8, gy + 1], r1: 1.3, r2: 1.3 });
  }
}

const X = (x: number): number => AXIS + x;
/** The points of the right half, and the same mirrored about the axis. */
const both = (pts: P[]): P[] => [...pts.map(([x, y]): P => [X(x), y]), ...pts.slice().reverse().map(([x, y]): P => [X(-x), y])];

/** A coat or jacket from behind, its back in one piece: the skirt with its slit, a half belt with a button at each end. */
function coatBack(r: Rig, { hip, hem, flare }: { readonly hip: number; readonly hem: number; readonly flare: number }): void {
  const { k, hipY, waistY, coat, add } = r;
  const be = k.belly ?? 0;
  add({ kind: 'poly', z: 4.55, mat: 'top', pts: both([[hip + be * 2.4, waistY], [hip + flare, hem + 1], [hip + flare - 2, hem]]) });
  // seated, the slit is sat on and the belt goes all round: a short one with two buttons over a slit reads as a face
  const sits = r.pose.seat !== undefined;
  if (!sits) add({ kind: 'cap', z: 4.57, mat: 'top', band: 1, a: [X(0), waistY - 5], b: [X(0), hem + 0.5], r1: 0.6, r2: 0.6 });
  add({ kind: 'cap', z: 4.58, mat: 'top', band: 1, a: [X(-hip * (sits ? 1.3 : 0.6)), waistY - 1], b: [X(hip * (sits ? 1.3 : 0.6)), waistY - 1], r1: 1, r2: 1 });
  if (!sits) for (const s of SIDES) add({ kind: 'ell', z: 4.6, mat: 'held', gloss: true, c: [X(s * hip * 0.66), waistY - 1], rx: 1.1, ry: 1.1 });
  if (coat) for (const f of [-0.6, 0.6]) add({ kind: 'cap', z: 4.56, mat: 'top', band: 1, a: [X(hip * f), hipY], b: [X(hip * f * 1.5), hem + 1.5], r1: 0.4, r2: 0.6 });
}

function body(r: Rig, away: boolean): void {
  const { B, k, hipY, shY, sh, hp, waistY, skirt, coat, topMat, add } = r;
  const w = sh * 1.02;
  const hip = hp * 1.12;
  add({ kind: 'poly', z: 4, mat: topMat, pts: both([[w * 0.36, shY + 1.2], [w * 0.72, shY - 1.8], [w * 0.94, shY - 5.6], [w * 0.94, shY - 9], [hip * 0.98, waistY], [hip, hipY - 1]]) });
  const be = k.belly ?? 0;
  if (be > 0) add({ kind: 'ell', z: 4.05, mat: topMat, c: [X(0), waistY - 2], rx: hip * 1.02 + be * 2.6, ry: 7 + be * 3 });
  if (k.top === 'vest') {
    add({ kind: 'poly', z: 4.2, mat: 'top', pts: both([[w * 0.62, shY - 0.4], [w * 0.8, shY - 4], [hip * 0.98, waistY], [hip, hipY]]) });
    if (!away) add({ kind: 'poly', z: 4.25, mat: 'accent', pts: [[X(-3), shY + 1], [X(3), shY + 1], [X(0), shY - 9]] });
    add({ kind: 'cap', z: 4.3, mat: 'trim', band: away ? 1 : 3, a: [X(0), shY - (away ? 14 : 9)], b: [X(0), hipY + 3], r1: 0.6, r2: 0.6 });
  }
  if (!skirt) add({ kind: 'poly', z: 4.1, mat: 'bottom', pts: both([[hip, hipY + 2.5], [hip * 1.04, hipY - 3.4], [1.2, hipY - 4.2]]) });
  else {
    const hem = k.bottom === 'skirt' ? B.foot + B.leg * 0.4 : B.foot + 5;
    add({ kind: 'poly', z: 4.1, mat: 'bottom', pts: both([[hip, hipY + 3], [hip + 4, hem + 1], [hip + 1.5, hem - 0.8]]) });
    for (const f of [-0.6, 0.05, 0.65]) add({ kind: 'cap', z: 4.15, mat: 'bottom', band: 1, a: [X(hip * f), hipY - 3], b: [X(hip * f * 1.4), hem + 1], r1: 0.4, r2: 0.7 });
  }
  const belted = k.top === 'shirt' || k.top === 'vest' || k.top === 'striped' || k.top === 'jacket';
  if (belted) {
    add({ kind: 'cap', z: 4.5, mat: 'trim', a: [X(-hip), hipY + 1.6], b: [X(hip), hipY + 1.6], r1: 1.1, r2: 1.1 });
    if (!away) add({ kind: 'ell', z: 4.6, mat: 'held', gloss: true, c: [X(0), hipY + 1.6], rx: 1.8, ry: 1.4 });
  }
  if (k.top === 'sweater') add({ kind: 'cap', z: 4.4, mat: 'top', band: 1, a: [X(-hip), hipY + 0.6], b: [X(hip), hipY + 0.6], r1: 1.4, r2: 1.4 });
  if (k.top === 'jacket' || coat) {
    const hem = k.top === 'longcoat' ? B.foot + B.leg * 0.25 : coat ? B.foot + B.leg * 0.48 : hipY - 4.5;
    const flare = coat ? 4.5 : 1.8 + be;
    if (away) {
      coatBack(r, { hip, hem, flare });
    } else {
      // open in front: two fronts over what is worn under it, their lit edges, buttons down one side
      add({ kind: 'poly', z: 4.35, mat: 'accent', pts: [[X(-2.6), shY + 0.8], [X(2.6), shY + 0.8], [X(3.6 + be), waistY], [X(3 + be), hipY + 2.6], [X(-3 - be), hipY + 2.6], [X(-3.6 - be), waistY]] });
      for (const s of SIDES) {
        add({ kind: 'poly', z: 4.55, mat: 'top', pts: [[X(s * (w + be * 0.4)), shY - 9], [X(s * (hip + be * 2.4)), waistY], [X(s * (hip + flare)), hem + 1], [X(s * (hip + flare - 2)), hem], [X(s * 4.2), hem + 1.4], [X(s * (3.2 + be)), hipY + 3], [X(s * (3.6 + be)), waistY], [X(s * 4.4), shY - 8]] });
        add({ kind: 'cap', z: 4.6, mat: 'top', band: 3, a: [X(s * 3), shY + 0.2], b: [X(s * (4.2 + be)), waistY], r1: 0.7, r2: 0.7 });
        if (coat) add({ kind: 'cap', z: 4.6, mat: 'accent', band: 1, a: [X(s * (3.8 + be)), hipY + 2], b: [X(s * 4.6), hem + 2], r1: 0.6, r2: 0.6 });
      }
      for (let i = 0; i < 2; i++) add({ kind: 'ell', z: 4.7, mat: 'held', gloss: true, c: [X(-5.4 - be), shY - 9 - i * 6], rx: 0.8, ry: 0.8 });
    }
  }
}

/** The head's middle: on the axis, so the face keeps its columns from frame to frame. */
function headAt(r: Rig): P {
  return [AXIS, r.head[1]];
}

function head(r: Rig, away: boolean): void {
  const { k, b, shY, hr, hw, add } = r;
  const c = headAt(r);
  const w = hw * 1.02;
  const low = k.child ? hr * CHILD_FACE_LOW : 0;
  add({ kind: 'cap', z: 5, mat: 'skin', band: away ? 1 : 2, a: [AXIS, shY - 0.5], b: [AXIS, c[1] - hr * 0.7], r1: 2.6 * Math.min(b, 1.2), r2: 2.4 });
  add({ kind: 'ell', z: 6, mat: 'skin', gloss: true, c, rx: w, ry: hr });
  for (const s of SIDES) add({ kind: 'ell', z: 5.9, mat: 'skin', shift: -1, c: [c[0] + s * w * 1.02, c[1] - hr * 0.08 - low], rx: 1.5, ry: 2.1 });
  if (!away) {
    const n = k.child ? 1.2 : { button: 1.3, long: 1.3, hook: 1.4, bulb: 2.3 }[k.nose];
    const drop = k.child ? 1.8 : { button: 3, long: 4.4, hook: 4.4, bulb: 3.8 }[k.nose];
    add({ kind: 'ell', z: 6.5, mat: 'skin', gloss: true, band: 4, c: [c[0], c[1] - low - drop * 0.62], rx: n, ry: drop * 0.6 });
  }

  // --- hair
  const brow = c[1] + hr * 0.4;
  const cap = (extra: number): void => add({ kind: 'ell', z: 6.8, mat: 'hair', gloss: true, c: [c[0], c[1] + hr * 0.12], rx: w * (1.08 + extra), ry: hr * (1.02 + extra * 0.6),
    clip: away ? (x, y) => y > c[1] - hr * (k.child ? 0.62 : 0.5) + Math.abs(x - c[0]) * 0.12 : (x, y) => y > brow - Math.max(0, Math.abs(x - c[0]) - w * 0.62) * 2.4 });
  if (k.hair === 'short') cap(0);
  if (k.hair === 'bun') {
    cap(0.02);
    add({ kind: 'ell', z: away ? 6.95 : 5.8, mat: 'hair', gloss: true, c: [c[0], c[1] + hr * (away ? 0.45 : 1.02)], rx: w * 0.52, ry: hr * 0.44 });
  }
  if (k.hair === 'long') {
    cap(0.08);
    add({ kind: 'poly', z: away ? 6.7 : 3.6, mat: 'hair', pts: [[c[0] - w * 1.12, c[1] + hr * 0.3], [c[0] + w * 1.12, c[1] + hr * 0.3], [c[0] + w * 1.2, shY - 5], [c[0] + w * 0.4, shY - 7.5], [c[0] - w * 0.6, shY - 7], [c[0] - w * 1.2, shY - 4.5]] });
  }
  if (k.hair === 'curly') {
    const curls: readonly (readonly [number, number, number])[] = [[-0.86, 0.45, 0.42], [-0.42, 0.92, 0.42], [0.24, 0.98, 0.4], [0.84, 0.5, 0.42], [-1.0, -0.05, 0.34], [1.0, -0.05, 0.34]];
    const behind: readonly (readonly [number, number, number])[] = [[-0.4, 0.3, 0.5], [0.4, 0.3, 0.5], [-0.5, -0.2, 0.42], [0.1, -0.25, 0.44], [0.55, -0.2, 0.42]];
    for (const [dx, dy, q] of away ? [...curls, ...behind] : curls) add({ kind: 'ell', z: 6.8, mat: 'hair', gloss: true, c: [c[0] + w * dx, c[1] + hr * dy], rx: w * q * 1.1, ry: hr * q });
  }
  if (k.hair === 'bald') {
    if (away) {
      // the fringe hangs down to the collar, as broad as the head and cut ragged: a bare neck under it reads as a face with a
      // visor, and hair that narrows as a beard
      add({ kind: 'ell', z: 6.8, mat: 'hair', band: 3, c: [c[0], c[1] - hr * 0.05], rx: w * 1.08, ry: hr * 0.45 });
      add({ kind: 'poly', z: 6.85, mat: 'hair', band: 2, pts: [[c[0] - w * 1.08, c[1] - hr * 0.1], [c[0] + w * 1.08, c[1] - hr * 0.1], [c[0] + w * 1.1, c[1] - hr * 0.7], [c[0] + w * 0.84, shY - 0.8], [c[0] + w * 0.5, shY - 3.2], [c[0] + w * 0.16, shY - 0.8], [c[0] - w * 0.2, shY - 3.4], [c[0] - w * 0.56, shY - 1], [c[0] - w * 0.86, shY - 2.4], [c[0] - w * 1.1, c[1] - hr * 0.7]] });
      // the shade between the locks, narrow and each from its own height: nothing under the hat may look like a pair of eyes
      for (const [f, top, wide] of [[-0.98, 0, 0.9], [-0.46, 0.6, 0.8], [0.1, 0.3, 0.7], [0.54, 0.72, 0.8]] as const) add({ kind: 'cap', z: 6.9, mat: 'hair', band: 1, flat: true, a: [c[0] + w * f, c[1] - hr * top], b: [c[0] + w * f, shY - 1.8], r1: wide, r2: wide });
      add({ kind: 'cap', z: 5.2, mat: r.topMat, band: 1, a: [c[0] - 2.4, shY - 2.4], b: [c[0] + 2.4, shY - 2.4], r1: 1.8, r2: 1.8 });
    }
    else for (const s of SIDES) add({ kind: 'ell', z: 5.95, mat: 'hair', c: [c[0] + s * w * 0.98, c[1] + hr * 0.08], rx: 2.2, ry: hr * 0.42 });
  }
  if (k.beard === 'full') {
    if (away) for (const s of SIDES) add({ kind: 'ell', z: 5.95, mat: 'hair', shift: -1, c: [c[0] + s * w * 0.86, c[1] - hr * 0.6], rx: 2.4, ry: hr * 0.4 });
    else {
      add({ kind: 'ell', z: 6.6, mat: 'hair', gloss: true, c: [c[0], c[1] - hr * 0.72], rx: w * 0.98, ry: hr * 0.62, clip: (x, y) => y < c[1] - hr * 0.36 + Math.max(0, Math.abs(x - c[0]) - w * 0.6) * 2.4 });
      add({ kind: 'cap', z: 6.6, mat: 'hair', gloss: true, a: [c[0], c[1] - hr * 0.95], b: [c[0] - 0.6, c[1] - hr * 1.55], r1: w * 0.62, r2: 1.4 });
    }
  }
  if (!away && (k.beard === 'full' || k.beard === 'moustache'))
    for (const s of SIDES) add({ kind: 'cap', z: 6.7, mat: 'hair', gloss: true, band: s > 0 ? 4 : 3, a: [c[0] + s, c[1] - hr * 0.56], b: [c[0] + s * 4, c[1] - hr * 0.68], r1: 1.2, r2: 0.9 });
}

function wear(r: Rig, away: boolean): void {
  const { k, b, shY, hr, hw, add } = r;
  const c = headAt(r);
  const w = hw * 1.02;
  const ring = (z: number, mat: Mat, y: number, half: number, radius: number, band?: number): void =>
    add({ kind: 'cap', z, mat, ...(band === undefined ? {} : { band }), a: [c[0] - half, c[1] + hr * y], b: [c[0] + half, c[1] + hr * y], r1: radius, r2: radius });
  if (k.headwear === 'cap') {
    add({ kind: 'ell', z: 7, mat: 'top', c: [c[0], c[1] + hr * 0.66], rx: w * 1.16, ry: hr * 0.46 });
    ring(7.1, 'trim', 0.38, w * 0.98, 1.1);
    if (!away) add({ kind: 'poly', z: 7.2, mat: 'feet', gloss: true, pts: [[c[0] - w * 0.9, c[1] + hr * 0.36], [c[0] + w * 0.9, c[1] + hr * 0.36], [c[0] + w * 0.7, c[1] + hr * 0.1], [c[0] - w * 0.7, c[1] + hr * 0.1]] });
  }
  if (k.headwear === 'beanie' || k.headwear === 'stocking') {
    const knit = k.headwear === 'stocking';
    add({ kind: 'ell', z: 7, mat: 'accent', c: [c[0], c[1] + hr * 0.48], rx: w * 1.1, ry: hr * 0.64, clip: (_x, y) => y > c[1] + hr * (away ? 0.06 : 0.3) });
    ring(7.1, 'accent', away ? 0.14 : 0.44, w * 0.98, 1.5, knit ? 2 : 1);
    if (knit) {
      // the long tip hangs down behind: over the back of the head, or out past one ear
      const a: P = away ? [c[0] + 1, c[1] + hr * 0.7] : [c[0] - w * 0.5, c[1] + hr * 0.72];
      const e: P = away ? [c[0] + w * 0.62, c[1] - hr * 0.7] : [c[0] - w * 1.4, c[1] - hr * 0.3];
      add({ kind: 'cap', z: away ? 7.2 : 6.95, mat: 'accent', a, b: e, r1: w * 0.44, r2: 1.4 });
      add({ kind: 'ell', z: 7.25, mat: 'accent', band: 1, c: [e[0], e[1] - 1], rx: 1.5, ry: 1.6 });
    }
  }
  if (k.headwear === 'papercap') {
    add({ kind: 'poly', z: 7, mat: 'top', gloss: true, pts: [[c[0] - w * 1.02, c[1] + hr * 0.3], [c[0] + w * 1.02, c[1] + hr * 0.3], [c[0] + w * 0.6, c[1] + hr * 1.05], [c[0] - w * 0.6, c[1] + hr * 1.05]] });
    ring(7.1, 'top', 0.5, w * 0.9, 0.7, 1);
  }
  if (k.headwear === 'brimhat') {
    add({ kind: 'ell', z: 7, mat: 'accent', c: [c[0], c[1] + hr * 0.8], rx: w * 0.92, ry: hr * 0.5 });
    ring(7.05, 'trim', 0.58, w * 0.8, 0.9);
    add({ kind: 'ell', z: 7.1, mat: 'accent', gloss: true, c: [c[0], c[1] + hr * 0.4], rx: w * 1.95, ry: 2 });
  }
  if (k.neckwear === 'scarf') {
    add({ kind: 'ell', z: 5.5, mat: 'trim', c: [AXIS, shY + 0.8], rx: 5.4 * b, ry: 2.6 });
    if (!away) {
      add({ kind: 'cap', z: 5.6, mat: 'trim', a: [AXIS + 2, shY], b: [AXIS + 2.6, shY - 11], r1: 1.9, r2: 1.6 });
      add({ kind: 'cap', z: 5.6, mat: 'trim', band: 1, a: [AXIS + 2.6, shY - 11.5], b: [AXIS + 2.8, shY - 12.8], r1: 1.5, r2: 1.5 });
    }
  }
}

function arms(r: Rig, pose: FacingPose, away: boolean): { left: P; right: P } {
  const { B, k, b, shY, sh, coat, topMat, add } = r;
  const front = away ? -1 : 1;
  const reach = B.upperArm + B.foreArm;
  const size = B.arm / 3.2;
  const hands = { left: [0, 0] as P, right: [0, 0] as P };
  for (const s of SIDES) {
    // an arm swings against its leg
    const leg = (s > 0 ? pose.right : pose.left)?.swing ?? 0;
    const near = -leg * front;
    const S: P = [AXIS + s * (sh * 0.92 - 1.4), shY - 4.8];
    // before the body the hand hangs lower and nearer the middle, behind it higher and further out
    let at: P = [S[0] + s * (2.2 - near * 1.8) * b * size, S[1] - reach * (0.95 + near * 0.04)];
    let over = near > -0.3;
    let bend: number = s;
    if (s > 0 && holdsUp(k)) {
      // the rod lies on the shoulder, the hand up at the collar and the elbow down; what is shown is held before the chest
      at = k.held === 'rod' ? [S[0] + 4.8 * size, S[1] + 1.6] : [S[0] + 1, S[1] - 9 * size];
      if (k.held === 'rod') bend = -1;
      over = !away;
    } else if (s > 0 && pose.near?.at) at = [S[0] + 3 + (away ? 2 : 0), S[1] + pose.near.at[1]];
    const { e, w } = ik(S, at, B.upperArm, B.foreArm, bend);
    const z = over ? 9 : 2.9;
    const shift = over ? 0 : -1;
    const mat: Mat = topMat === 'accent' ? 'accent' : 'top';
    add({ kind: 'cap', z: over ? 8.6 : 2.8, mat, shift, a: S, b: e, r1: B.arm * b, r2: B.arm * 0.9 });
    add({ kind: 'cap', z, mat, shift, a: e, b: w, r1: B.arm * 0.9, r2: B.arm * 0.84 });
    if (coat || k.top === 'jacket' || k.top === 'sweater')
      add({ kind: 'cap', z: z + 0.1, mat: coat ? 'accent' : 'top', shift, ...(coat ? {} : { band: 1 + shift }), a: lerp(e, w, 0.8), b: w, r1: B.arm, r2: B.arm });
    const hand: P = lerp(e, w, 1.22);
    add({ kind: 'ell', z: z + 0.2, mat: 'skin', shift, c: hand, rx: B.hand * 0.92, ry: B.hand * 1.15 });
    hands[s > 0 ? 'right' : 'left'] = hand;
  }
  return hands;
}

const holdsUp = (k: Look): boolean => k.held === 'rod' || k.held === 'reel' || k.held === 'cone';

function held(r: Rig, hands: { left: P; right: P }, away: boolean): void {
  const { k, add, shY, sh, hipY, hp } = r;
  const h = hands.right;
  if (k.held === 'rod') {
    // carried on the shoulder, the tip up behind him, the float hooked in by the reel
    const tip: P = [h[0] + 7, r.oy - 6];
    const z = away ? 9.5 : 3;
    add({ kind: 'cap', z: away ? 2.7 : 9.4, mat: 'held', a: [h[0] - 2, h[1] - 7], b: h, r1: 1.2, r2: 1.1 });
    add({ kind: 'cap', z: away ? 3 : 8.4, mat: 'held', gloss: true, a: h, b: lerp(h, tip, 0.3), r1: 1.2, r2: 1.1 });
    add({ kind: 'cap', z, mat: 'held', gloss: true, a: lerp(h, tip, 0.3), b: tip, r1: 1.1, r2: 1.0 });
    add({ kind: 'ell', z: z + 0.1, mat: 'trim', c: lerp(h, tip, 0.72), rx: 1.7, ry: 2.1 });
  }
  if (k.held === 'lantern') {
    const c: P = [h[0], h[1] - 7];
    add({ kind: 'cap', z: 9.3, mat: 'feet', band: 1, a: h, b: [c[0], c[1] + 3], r1: 0.7, r2: 0.7 });
    add({ kind: 'cap', z: 9.3, mat: 'held', gloss: true, band: 4, a: [c[0], c[1] + 1.5], b: [c[0], c[1] - 1.5], r1: 2.4, r2: 2.6 });
    add({ kind: 'cap', z: 9.35, mat: 'feet', band: 1, a: [c[0] - 2.4, c[1] - 4], b: [c[0] + 2.4, c[1] - 4], r1: 0.9, r2: 0.9 });
  }
  if (k.held === 'folder') {
    const x = AXIS - sh - 0.4;
    add({ kind: 'poly', z: away ? 8.4 : 8.5, mat: 'held', pts: [[x - 1.5, shY - 7], [x + 4, shY - 6], [x + 4.4, shY - 16], [x - 1, shY - 17]] });
  }
  if (k.held === 'sax') {
    add({ kind: 'cap', z: 9.1, mat: 'held', gloss: true, a: [h[0], h[1] + 2], b: [h[0], h[1] - 11], r1: 1.2, r2: 2.4 });
    add({ kind: 'cap', z: 9.1, mat: 'held', gloss: true, a: [h[0], h[1] - 11], b: [h[0] + 3.6, h[1] - 6.5], r1: 2.4, r2: 3 });
  }
  if (away) return;
  if (k.held === 'reel') {
    const c: P = [h[0] - 1, h[1] + 4];
    add({ kind: 'ell', z: 9.05, mat: 'held', gloss: true, c, rx: 7, ry: 7.6 });
    for (let i = 0; i < 6; i++) add({ kind: 'ell', z: 9.1, mat: 'feet', band: 0, c: [c[0] + Math.cos((i * Math.PI) / 3) * 4.2, c[1] + Math.sin((i * Math.PI) / 3) * 4.4], rx: 1.3, ry: 1.3 });
  }
  if (k.held === 'cone') {
    const top: P = [h[0], h[1] + 5];
    add({ kind: 'poly', z: 9.3, mat: 'held', gloss: true, pts: [[top[0] - 3.4, top[1]], [top[0] + 3.4, top[1]], [top[0], top[1] - 10]] });
    add({ kind: 'ell', z: 9.6, mat: 'trim', gloss: true, c: [top[0], top[1] + 3], rx: 4.4, ry: 3.8 });
  }
  if (k.pocket === 'metronome') {
    const p0: P = [AXIS - hp * 0.8, hipY - 2];
    add({ kind: 'poly', z: 8.2, mat: 'held', gloss: true, pts: [[p0[0] - 2.4, p0[1]], [p0[0] + 2.4, p0[1]], [p0[0] + 0.8, p0[1] + 5.5], [p0[0] - 0.8, p0[1] + 5.5]] });
  }
}

/** The face, set by hand on MI2's grid, looking at the viewer: an eye each side of the nose, its shade under it, a mouth. */
function face(r: Rig, put: Put): void {
  const { k, pose, g, hr, ox, oy } = r;
  const c = headAt(r);
  const cx = Math.floor((c[0] + ox) / g);
  const row = (y: number): number => Math.floor((oy - y) / g);
  const eyeY = row(c[1] - hr * 0.02 - (k.child ? hr * CHILD_FACE_LOW : 0));
  for (const d of [-2, 2]) {
    put(cx + d, eyeY, pose.eyes === 'shut' ? k.ramps.skin[1] : INK);
    if (pose.brows === 'up' && k.headwear !== 'brimhat' && k.headwear !== 'cap') put(cx + d, eyeY - 2, k.ramps.hair[0]);
    if (k.child && !k.ghost) put(cx + d, eyeY + 2, CHEEK);
  }
  // the nose's shaded side and the shadow under it, or it melts into the face
  if (!k.child) {
    put(cx - 1, eyeY + 1, k.ramps.skin[1]);
    put(cx - 1, eyeY + 2, k.ramps.skin[k.nose === 'bulb' ? 2 : 1]);
    if (k.nose === 'bulb') put(cx + 1, eyeY + 2, k.ramps.skin[2]);
  }
  const mouthY = row(c[1] - hr * (k.child ? 0.72 : 0.68));
  const mouth = pose.mouth ?? 'shut';
  if (mouth !== 'shut') {
    put(cx, mouthY, MOUTH);
    if (mouth === 'open') put(cx + 1, mouthY, MOUTH);
    else put(cx, mouthY + 1, MOUTH);
  } else if (k.beard === 'none') for (const d of [0, 1]) put(cx + d, mouthY, k.lips ? LIPS : k.ramps.skin[k.child ? 1 : 0]);
}

/** One frame of a person seen from the front or from behind, cast as `castFigure` casts the side view. */
export function castFacing(B0: Body, k: Look, facing: Facing, pose: FacingPose = {}, g = 2): Figure {
  const away = facing === 'away';
  const r = rigOf(B0, k, { ...pose, lean: 0 }, g);
  legs(r, pose, away);
  body(r, away);
  head(r, away);
  wear(r, away);
  held(r, arms(r, pose, away), away);
  const { rgba, put } = paint(r);
  if (!away) { const hand = byHand(r, put); face(hand.r, hand.put); }
  if (k.ghost) fade(r, rgba);
  return { w: r.w, h: r.h, rgba, ox: r.ox, oy: r.oy };
}

/** How high over the edge the hip's middle is of a person who sits on it, at size 1. */
const BRINK_HIP = 4.5;
/** How much lower the frame's top is than a standing person's: what is said stands over it, so the rod ends just over the cap. */
const LOW = 9;
/** The float of a rod held out from the edge: how high over the edge the water it lies on is in the picture. */
const FLOAT = 21;

/**
 * One frame of a person who sits on the edge of a floor, seen from behind over that floor, looking along the edge: the back,
 * the head turned to the side, no legs (they hang on the far side), one hand on the edge and a rod held out over the water.
 */
export function castBrink(B0: Body, k: Look, pose: Pose = {}, g = 2): Figure {
  const size = B0.leg / (k.child ? 20 : 36);
  const rod = k.held === 'rod';
  const r = rigOf(B0, k, { ...pose, lean: 0, seat: BRINK_HIP * size, room: { less: LOW * size } }, g);
  const { B, b, hipY, shY, sh, hp, coat, topMat, add } = r;
  body(r, true);
  // what he sits on spreads: the seat of the trousers or the coat, broader than the hip
  add({ kind: 'ell', z: 4.7, mat: coat || k.top === 'jacket' ? 'top' : 'bottom', c: [AXIS, hipY - 1.4 * size], rx: hp * 1.12 + 3 * size, ry: 3.1 * size });
  const tip = headShapes(r);
  hairShapes(r, tip);
  wearShapes(r);
  const mat: Mat = topMat === 'accent' ? 'accent' : 'top';
  const arm = (s: Side, at: P, bend: number, z: number, shift: number): P => {
    const S: P = [AXIS + s * (sh * 0.92 - 1.4), shY - 4.8];
    const { e, w } = ik(S, at, B.upperArm, B.foreArm, bend);
    add({ kind: 'cap', z, mat, shift, a: S, b: e, r1: B.arm * b, r2: B.arm * 0.9 });
    add({ kind: 'cap', z, mat, shift, a: e, b: w, r1: B.arm * 0.9, r2: B.arm * 0.84 });
    if (coat || k.top === 'jacket' || k.top === 'sweater')
      add({ kind: 'cap', z: z + 0.1, mat: coat ? 'accent' : 'top', shift, ...(coat ? {} : { band: 1 + shift }), a: lerp(e, w, 0.8), b: w, r1: B.arm, r2: B.arm });
    const hand: P = lerp(e, w, 1.2);
    add({ kind: 'ell', z: z + 0.2, mat: 'skin', shift, c: hand, rx: B.hand, ry: B.hand });
    return hand;
  };
  arm(-1, [AXIS - sh - 1.4 * size, hipY + 0.4 * size], -1, 9, 0);
  const h = arm(1, rod ? [AXIS + sh + 5.5 * size, hipY + 10 * size] : [AXIS + sh + 2 * size, hipY + 0.4 * size], 1, 2.8, 0);
  if (rod) {
    // it points away over the water, so it stands steep in the picture
    const end: P = [h[0] + 11 * size, r.oy - 4];
    add({ kind: 'cap', z: 2.9, mat: 'held', gloss: true, a: [h[0] - 3 * size, h[1] - 5 * size], b: h, r1: 1.2, r2: 1.2 });
    add({ kind: 'cap', z: 2.9, mat: 'held', gloss: true, a: h, b: end, r1: 1.2, r2: 1 });
    add({ kind: 'cap', z: 2.6, mat: 'pale', band: 3, flat: true, a: end, b: [end[0], FLOAT * size], r1: 0.7, r2: 0.7 });
    add({ kind: 'ell', z: 2.7, mat: 'trim', c: [end[0], FLOAT * size], rx: 1.6, ry: 1.8 });
  }
  const { rgba, put } = paint(r);
  const byhand = byHand(r, put);
  profile(byhand.r, byhand.put, tip);
  if (k.ghost) fade(r, rgba);
  return { w: r.w, h: r.h, rgba, ox: r.ox, oy: r.oy };
}

/** The walk seen from the front or behind, in step with the side view's six frames (`TEMPLATE_STATES.walk`). */
export function facingWalk(): FacingPose[] {
  return Array.from({ length: 6 }, (_, i): FacingPose => {
    const t = (i / 6) * Math.PI * 2;
    const lift = (c: number): number => Math.max(0, c) * 5;
    return {
      bob: Math.abs(Math.sin(t)) > 0.5 ? -1.4 : 0.4,
      right: { swing: Math.sin(t), lift: lift(-Math.cos(t)) },
      left: { swing: -Math.sin(t), lift: lift(Math.cos(t)) },
    };
  });
}
