import { clamp01 } from '../paint/ease.ts';
import { fbm } from '../paint/noise.ts';
import { norm, rayOf, seen, viewFrom, type V3, type View } from '../paint/stage.ts';
import { plane, set, type Block, type Bone } from './carving.ts';
import { STATUE } from './pierShape.ts';

/**
 * The worshipper of the seas in the round, for the views from close by: where her head, arms and hands stand in metres, and
 * a sculptor that finds what each pixel sees of them. Her own measure here: x to the picture's right, y up from the sea,
 * z toward the viewer, from the middle of her. She faces a little to the viewer's right, about 25 degrees.
 */

/** A shape as the distance from a place to its skin, in metres; below 0 inside. */
export type Shape = (x: number, y: number, z: number) => number;

/** Her turn: `l` toward her left hand, `f` the way she faces, as x and z. */
const TURN = (25 * Math.PI) / 180, C = Math.cos(TURN), S = Math.sin(TURN);
export const her = (l: number, y: number, f: number): V3 => [l * C + f * S, y, f * C - l * S];

/** The viewer: at the platform's edge and a little back over the water, looking up at her. */
export const BELOW = { w: 640, h: 920, horizon: 770 } as const;
const FAR = 18, HIGH = 2.4, ASIDE = (-37 * Math.PI) / 180, TILT = Math.tan((14 * Math.PI) / 180), K = 842;
export const belowView = (): View => viewFrom([STATUE[0] + FAR * Math.cos(ASIDE), HIGH, STATUE[1] + FAR * Math.sin(ASIDE)], [STATUE[0], HIGH + TILT * FAR, STATUE[1]], K, BELOW.w / 2, BELOW.horizon - TILT * K);
const VIEW = belowView(), FLAT = Math.hypot(VIEW.ahead[0], VIEW.ahead[2]), INTO = [VIEW.ahead[0] / FLAT, VIEW.ahead[2] / FLAT] as const;
/** A place of hers in the world's metres. */
export const fromHer = ([x, y, z]: V3): V3 => [STATUE[0] + x * VIEW.right[0] - z * INTO[0], y, STATUE[1] + x * VIEW.right[2] - z * INTO[1]];
/** Where a place of hers is seen: its column, its row, and how many pixels a metre takes there. */
export function spot(p: V3): V3 { const [x, y, far] = seen(VIEW, fromHer(p)); return [x, y, K / far]; }
export const bone = (p: V3, r: number): Bone => { const [x, y, k] = spot(p); return [x, y, r * k]; };
/** The place a pixel sees on the upright sheet that stands `z` before her middle. */
export function onSheet(px: number, py: number, z: number): readonly [number, number] {
  const d = rayOf(VIEW, px, py), x = d[0] * VIEW.right[0] + d[2] * VIEW.right[2], into = d[0] * INTO[0] + d[2] * INTO[1], t = (FAR - z) / into;
  return [x * t, HIGH + d[1] * t];
}

export const ball = (c: V3, r: number): Shape => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
/** A bar with round ends, `ra` thick at one and `rb` at the other. */
export function bar(a: V3, b: V3, ra: number, rb = ra): Shape {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  return (x, y, z) => { const t = clamp01(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l); return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - ra - (rb - ra) * t; };
}
/** Shapes melted together over `k` metres. */
export function melt(k: number, ...all: readonly Shape[]): Shape {
  return (x, y, z) => { let d = all[0]!(x, y, z); for (let i = 1; i < all.length; i++) { const e = all[i]!(x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } return d; };
}

const SUN = norm([-0.6, 0.62, 0.5]);
/** Cuts a shape into the block, in the carver's flat planes: `box` is the part of the picture it fills. `soft` metres of looking round make its planes broader, `tell` may give a place another part or tone. */
export function sculpt(b: Block, shape: Shape, [x0, y0, x1, y1]: readonly [number, number, number, number], part: number, lift = 0, soft = 0, tell?: (p: V3, tone: number) => { part?: number; tone: number }): void {
  for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
    const d = rayOf(VIEW, px, py), k = Math.hypot(d[0], d[1], d[2]), dx = (d[0] * VIEW.right[0] + d[2] * VIEW.right[2]) / k, dy = d[1] / k, dz = -(d[0] * INTO[0] + d[2] * INTO[1]) / k;
    let t = (FAR - 4) / -dz, hit = false;
    for (let i = 0; i < 70; i++) { const e = shape(dx * t, HIGH + dy * t, FAR + dz * t); if (e < 0.006) { hit = true; break; } t += e * 0.9; if (t > 34) break; }
    if (!hit) continue;
    const p: V3 = [dx * t, HIGH + dy * t, FAR + dz * t], e = 0.012 + soft, n = norm([shape(p[0] + e, p[1], p[2]) - shape(p[0] - e, p[1], p[2]), shape(p[0], p[1] + e, p[2]) - shape(p[0], p[1] - e, p[2]), shape(p[0], p[1], p[2] + e) - shape(p[0], p[1], p[2] - e)]);
    // a place with stone close before it lies in the dark
    const deep = clamp01((0.24 - shape(p[0] + n[0] * 0.24, p[1] + n[1] * 0.24, p[2] + n[2] * 0.24)) / 0.24);
    const tone = plane(n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2] + lift - (soft ? 0.12 : 0.5) * deep + (soft ? 0.05 : 0.16) * (fbm(px / 7, py / 5, 2, 31) - 0.5)), told = tell?.(p, tone);
    set(b, px, py, told?.part ?? part, told?.tone ?? tone);
  }
}
