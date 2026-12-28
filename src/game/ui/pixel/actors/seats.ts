import type { Seat } from '../../../../core/scene/scene';
import type { Body, Look, Pose } from './figureModel';

/**
 * What a person sits on. `log`: a low seat with the feet on the ground before it (the logs round the knoll's fire); the
 * anchor is the ground under the hip, as for a standing person. `ledge`: the edge of a floor with the legs hanging over
 * (the hut's opening toward the lighthouse); the anchor is on the ledge, and the legs reach below it.
 */
export type { Seat };

/** How far a jacket's hem and the seat of the trousers lie under the hip's middle, in fine pixels at size 1. */
const UNDER = 4.5;
/** A rod on a ledge: how much lower the frame's top is than a standing person's, as what is said stands over it and the rod ends just over the cap; and how far under the ledge in the picture the float lies on the water. */
const LOW = 9, FLOAT = 8;
/** A log's top over the ground at size 1: knee high for a child, low for a grown-up. */
export const LOG_TOP = 14;

/**
 * A state's poses, seated: the state keeps the head, the mouth and the eyes, the seat takes the legs and the back. Hands
 * that hold a rod, a stick or a guitar stay on it. `water` is how far below the ledge the float lies.
 */
export function seated(poses: readonly Pose[], seat: Seat, look: Look, body: Body, water?: number): Pose[] {
  const size = body.leg / (look.child ? 20 : 36);
  const legs = body.leg / 36;
  const strums = look.held === 'guitar', busy = look.held === 'rod' || look.held === 'fish' || strums;
  return poses.map((pose, i): Pose => {
    const { near, clasp, ...rest } = pose;
    const swing = Math.sin((i / poses.length) * Math.PI * 2);
    const feet: Pose = seat === 'log'
      ? { seat: LOG_TOP * legs + UNDER * size, nearFoot: [19 * legs, 0], farFoot: [12 * legs, 0] }
      : { seat: UNDER * size, nearFoot: [(17 + swing * 1.6) * legs, -18 * legs], farFoot: [(12 - swing * 1.6) * legs, -17 * legs], nearToe: -1, farToe: -1 };
    const hands: Pose = strums ? (rest.holding === 'play' ? { sway: swing > 0.5 ? 2 : swing < -0.5 ? 1 : 0, grip: [0, swing > 0.5 ? 1 : 0] } : { sway: 0 }) : busy ? { sway: swing > 0.5 ? 2 : 0 } : clasp ? { clasp } : near ? { near } : { near: { at: [6 * legs, -17 * legs], bend: -1 }, far: { at: [9 * legs, -17 * legs], bend: -1 } };
    return {
      ...rest,
      ...hands,
      ...feet,
      lean: (rest.lean ?? 0.6) + 3.6 * size,
      headFwd: (rest.headFwd ?? 0.6) + 0.8 * size,
      // over the water the rod is held up in both hands
      ...(seat === 'ledge' && look.held === 'rod' && water === undefined ? { grip: [1.2, 6] as const, float: -FLOAT * size } : {}),
      room: { less: seat === 'ledge' && look.held === 'rod' ? LOW * size : 0, right: Math.round((busy ? 26 : 0) * size), below: seat === 'ledge' ? Math.max(24 * legs, look.held === 'rod' ? (water ?? 0) + 4 : 0) : 0 },
      ...(water !== undefined && look.held === 'rod' ? { line: water } : {}),
    };
  });
}
