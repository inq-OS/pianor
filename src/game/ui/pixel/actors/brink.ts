import {
  armShapes, bodyShapes, byHand, fade, hairShapes, headShapes, heldShapes, paint, profile, rigOf, ROD_Z, topShapes, wearShapes,
  type Body, type Figure, type Look, type P, type Pose,
} from './figureModel';

/** How high over the edge the hip's middle is of a person who sits on it, at size 1. */
const HIP = 4.5;
/** Where the knees bend over the edge, from the hip: it runs away from the viewer, so they lie higher in the picture. */
const KNEES: { readonly near: P; readonly far: P } = { near: [16, 2.4], far: [18.5, 5] };
/** How much lower the frame's top is than a standing person's: what is said stands over it, so the rod ends just over the cap. */
const LOW = 9;
/** The float of a rod held out from the edge: how high over the edge the water it lies on is in the picture. */
const FLOAT = 21;

/**
 * One frame of a person who sits on the edge of a floor, seen over that floor: from the side, body and head alike, with the
 * thighs going out to the edge and the rest of the legs hidden behind it. A rod points away over the water, so it stands steep.
 */
export function castBrink(B0: Body, k: Look, state: Pose = {}, g = 2): Figure {
  const size = B0.leg / (k.child ? 20 : 36), rod = k.held === 'rod';
  // free hands lie on the thigh, and one that holds a thing that hangs keeps it off the floor; those on a rod stay on it while the person talks or listens
  const { near, clasp, ...pose } = state, hangs = k.held === 'sax' || k.held === 'lantern';
  const thigh = { at: [9 * size, (hangs ? 19 : 10) * size - B0.torso] as P, bend: -1 };
  const hands: Pose = rod ? { grip: [1.2, 6] } : clasp ? { clasp } : { near: near ?? thigh, far: thigh };
  const r = rigOf(B0, k, { ...pose, ...hands, lean: (pose.lean ?? 0.6) + 1.4 * size, seat: HIP * size, hem: 0.6, nearFoot: [14 * size, 0], room: { less: LOW * size } }, g);
  const { B, b, hipY, legMat, add } = r;
  for (const [knee, x, z, shift] of [[KNEES.far, 1, 4.7, -1], [KNEES.near, 0, 6.7, 0]] as const)
    add({ kind: 'cap', z, mat: legMat, shift, a: [x, hipY], b: [knee[0] * size, hipY + knee[1] * size], r1: B.thigh * b, r2: B.thigh * 0.86 });
  bodyShapes(r);
  topShapes(r);
  const tip = headShapes(r);
  hairShapes(r, tip);
  wearShapes(r);
  const hand = armShapes(r);
  if (!rod) heldShapes(r, hand);
  else {
    const end: P = [hand[0] + 9 * size, r.oy - 4];
    add({ kind: 'cap', z: ROD_Z, mat: 'held', a: [hand[0] - 2 * size, hand[1] - 4 * size], b: hand, r1: 1.2, r2: 1.1 });
    add({ kind: 'cap', z: ROD_Z, mat: 'held', gloss: true, a: hand, b: end, r1: 1.2, r2: 1 });
    add({ kind: 'cap', z: 2.6, mat: 'pale', band: 3, flat: true, a: end, b: [end[0], FLOAT * size], r1: 0.7, r2: 0.7 });
    add({ kind: 'ell', z: 2.7, mat: 'trim', c: [end[0], FLOAT * size], rx: 1.6, ry: 1.8 });
  }
  const { rgba, put } = paint(r), blocks = byHand(r, put);
  profile(blocks.r, blocks.put);
  if (k.ghost) fade(r, rgba);
  return { w: r.w, h: r.h, rgba, ox: r.ox, oy: r.oy };
}
