import { noise2 } from '../paint/noise';
import type { P, Shape } from './figureModel';

/**
 * A person cast larger than life size, near the viewer, as the 1991 game draws the people of its near rooms: no line round
 * them and nothing that falls off smoothly round a limb, which at this size reads as a model of cylinders. A material is one
 * flat tone, and cloth has a second one drawn as its folds fall; where one thing lies on another there is a third.
 */
const FLAT = 3, FOLD = 2, UNDER = 1;
/** The share of a cloth that lies in its folds, about; more of it on the side away from the light. */
const FOLDS = 0.42;
const CLOTH: ReadonlySet<string> = new Set(['top', 'bottom', 'accent', 'trim', 'legwear']);

/** Where a shape's folds are counted from, so they go with the body as it moves. */
const from = (s: Shape): P => (s.kind === 'cap' ? s.a : s.kind === 'ell' ? s.c : s.pts[0]!);

/** How deep in a fold a place of the cloth lies, 0 to 1: tongues that slant across a bent limb, long ones that hang from a shoulder or a hip. */
function fold(s: Shape, x: number, y: number): number {
  const [ax, ay] = from(s);
  if (s.kind !== 'cap') return noise2((x - ax) / 3.6 + (y - ay) / 11 + 40, (y - ay) / 15 + s.z * 3 + 40, 312);
  const dx = s.b[0] - ax, dy = s.b[1] - ay, long = Math.hypot(dx, dy) || 1;
  const along = ((x - ax) * dx + (y - ay) * dy) / long, across = ((y - ay) * dx - (x - ax) * dy) / long;
  return noise2((along + across * 0.9) / 2.6 + s.z * 7, across / 6 + 20, 311);
}

/** Too small a thing to have a flat side and folds: a button, a stick, an ear. */
export const isSmall = (s: Shape): boolean => s.kind !== 'poly' && (s.kind === 'cap' ? Math.max(s.r1, s.r2) : Math.min(s.rx, s.ry)) < 2;

/** The tone of a place (x, y) of a shape lit `v`; `under` where something lies in front of it, on the light's side. */
export function nearTone(s: Shape, x: number, y: number, v: number, under: boolean): number {
  const [ax, ay] = from(s), cloth = CLOTH.has(s.mat);
  const rough = noise2((x - ax) / 2.6 + (y - ay) / 10 + 40, (y - ay) / 7 + 40, 301) - 0.5;
  const shaded = cloth && s.kind !== 'ell' ? fold(s, x, y) + (0.62 - v) * 0.32 > 1 - FOLDS : v + rough * 0.5 < (cloth ? 0.3 : 0.12);
  const tone = (shaded ? FOLD : FLAT) + (s.shift ?? 0);
  return Math.max(0, under ? Math.min(tone, cloth ? UNDER : FOLD) : tone);
}
