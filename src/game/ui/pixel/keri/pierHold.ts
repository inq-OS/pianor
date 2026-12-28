import { Build, type V3 } from '../paint/stage.ts';
import type { Block } from './carving.ts';
import type { Chalice } from './pierPan.ts';
import { bar, carried, fromHer, her, melt, sculpt, type Look, type Shape, type Sight } from './pierSculpt.ts';
import { LOW, MADE, STATUE } from './pierShape.ts';
import { lathe } from './plazaBuild.ts';

/**
 * How the worshipper of the seas holds her fire, told once in her own metres for every view of her: the chalice and her two arms.
 * The hands are posed after a model of a real hand and drawn for each view on its own (`pierBesideHands.ts` and the like).
 */

/** Her fire pan stands on a turned stem, as a chalice: she holds it out before her with both hands, one over the other on the stem's two slim places, the pan well above her head. */
export const CUP: Chalice = {
  at: her(1.3, 0, 3.75), bowl: 13.8, rim: 14.75, wide: 2.3, cuts: [10.42, 10.8, 11.01, 11.79, 12.11, 12.87, 13.06, 13.74], grows: { leaves: [[0.66, 0.68], [1.16, 0.62], [2.74, 0.7]], shoots: [[1.5, 0.5]], pods: [[0.36, 0.17]], knots: [0.95, 4.18] },
  stem: [[1.07, 10.2], [1.12, 10.28], [1, 10.4], [0.54, 10.6], [0.34, 10.8], [0.42, 10.9], [0.27, 11.02], [0.27, 11.75], [0.44, 11.9], [0.44, 12], [0.27, 12.14], [0.27, 12.85], [0.42, 12.95], [0.3, 13.06], [0.62, 13.36], [0.66, 13.55], [0.45, 13.8]],
};

/** An arm of hers: the wrist, the elbow, the shoulder, and how full it is. */
export interface Arm { wrist: V3; elbow: V3; shoulder: V3; full: number }
/** Her right arm holds the stem's upper slim place, her left the lower one. */
export const NEAR_ARM: Arm = { wrist: [2.18, 12.24, 2.09], elbow: her(0, 10.75, 1.75), shoulder: her(-1, 10.45, 0), full: 1 }, FAR_ARM: Arm = { wrist: [3.39, 11.23, 2.12], elbow: her(1.95, 10.1, 1.8), shoulder: her(1.05, 10.5, 0), full: 1.1 };
/** The arm's shape from a wrist to the shoulder: a healthy arm, fullest a third below the elbow, from there an even taper to the wrist, which is a little over half as thick. */
export function limb(wrist: V3, { elbow, shoulder, full }: Arm): Shape {
  const on = (t: number): V3 => [elbow[0] + t * (wrist[0] - elbow[0]), elbow[1] + t * (wrist[1] - elbow[1]), elbow[2] + t * (wrist[2] - elbow[2])];
  return melt(0.16, bar(wrist, on(0.86), 0.235 * full, 0.205 * full), bar(on(0.86), on(0.72), 0.205 * full, 0.23 * full), bar(on(0.72), on(0.3), 0.23 * full, 0.31 * full), bar(on(0.3), elbow, 0.31 * full, 0.29 * full), bar(elbow, shoulder, 0.31 * full, 0.44 * full));
}
/** One of her arms from the wrist down into the sleeve. The hand is posed in the view `held`, in which the chalice is drawn; the wrist lies where that view sees it. */
export function arm(b: Block, look: Look, held: Sight, whole: Arm, lift: number): number {
  const part = ++b.parts;
  sculpt(b, look, limb(carried(look, held, whole.wrist), whole), [0, 0, look.w, look.h], part, lift, 0.09);
  return part;
}
/** Where a hand holds the stem: its own dark on the iron, on the side away from the light; from the row `below` down. */
export function handShade(b: Block, hands: readonly number[], iron: number, below: number): void {
  const was = b.part.slice();
  for (let i = 5 * b.w; i < was.length; i++) if (was[i] === iron && b.y0 + i / b.w > below && [1, 2, 3, 4, 5].some((d) => hands.includes(was[i - d - d * b.w]!) || hands.includes(was[i - d]!))) { b.tone[i] = Math.min(b.tone[i]!, 0.06); b.iron[i] = 1; }
}
/** The statue and her boulder, and what she holds, roughly: only what the sun meets, for the shade they cast. */
export function statueShape(): Build {
  const b = new Build(), foot: V3 = [STATUE[0], LOW, STATUE[1]];
  lathe(b, foot, [[4.4, -0.3], [4.2, 0.7], [2.75, 1.8], [1.9, 3], [1.5, 5], [1.3, 8], [1.35, 10.4], [0.8, 11.2], [0.75, 12.7], [0, 13]], () => MADE.vault, b.part(), 24);
  lathe(b, fromHer([CUP.at[0], 0, CUP.at[2]]), [[CUP.wide * 0.5, 10.2], [0.3, 10.8], [0.3, 13], [CUP.wide * 0.5, 14], [CUP.wide, CUP.rim], [0, CUP.rim]], () => MADE.vault, b.part(), 24);
  return b;
}
