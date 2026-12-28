import { clamp01 } from '../paint/ease.ts';
import { fbm } from '../paint/noise.ts';
import { add, dot, mul, norm, rayOf, seen, sub, viewFrom, type V3, type View } from '../paint/stage.ts';
import { plane, set, type Block } from './carving.ts';
import { HORIZON, pierView, STATUE } from './pierShape.ts';

/**
 * The worshipper of the seas in the round, for the views from close by: where her head, arms and hands stand in metres, and
 * a sculptor that finds what each pixel sees of them. Her own measure here: from the middle of her, y up from
 * the sea, x to the right and z toward who looks up at her from the platform; to them she faces a little to the right, about 25 degrees.
 */

/** A shape as the distance from a place to its skin, in metres; below 0 inside. */
export type Shape = (x: number, y: number, z: number) => number;

/** Her turn: `l` toward her left hand, `f` the way she faces, as x and z. */
const TURN = (25 * Math.PI) / 180, C = Math.cos(TURN), S = Math.sin(TURN);
export const her = (l: number, y: number, f: number): V3 => [l * C + f * S, y, f * C - l * S];

/** Where a viewer of hers stands: how far off and how high over the sea, from which way (degrees in the world, 0 along x), how far the look goes up (degrees), how many pixels a metre takes a metre off; and the picture's size and horizon. */
interface Stand { far: number; high: number; aside: number; up: number; k: number; w: number; h: number; horizon: number }
/** One view of her: everything that turns her metres into its pixels. */
export interface Look { w: number; h: number; horizon: number; view: View;
  /** Where a place of hers is seen: its column, its row, and how many pixels a metre takes there. */
  spot: (p: V3) => V3;
  /** What a pixel looks along, in her own measure: from where, and which way (one metre long). */
  ray: (px: number, py: number) => readonly [V3, V3];
  /** How a direction of hers lies to the viewer: right, up, toward. */
  turned: (n: V3) => V3; far: number }
function lookFrom({ far, high, aside, up, k, w, h, horizon }: Stand): Look {
  const a = aside * (Math.PI / 180), tilt = Math.tan(up * (Math.PI / 180)), eye: V3 = [STATUE[0] + far * Math.cos(a), high, STATUE[1] + far * Math.sin(a)], view = viewFrom(eye, [STATUE[0], high + tilt * far, STATUE[1]], k, w / 2, horizon - tilt * k);
  return lookOf(view, far, { w, h, horizon });
}
/** Everything a view tells of her: the view, how far off she stands, the picture's size and horizon. */
function lookOf(view: View, far: number, { w, h, horizon }: { w: number; h: number; horizon: number }): Look {
  const { eye, k } = view, right = toHer(view.right), flat = Math.hypot(view.ahead[0], view.ahead[2]), toward = toHer([-view.ahead[0] / flat, 0, -view.ahead[2] / flat]), from = toHer([eye[0] - STATUE[0], eye[1], eye[2] - STATUE[1]]);
  return { w, h, horizon, view, far, spot: (p) => { const [x, y, off] = seen(view, fromHer(p)); return [x, y, k / off]; }, ray: (px, py) => [from, norm(toHer(rayOf(view, px, py)))], turned: (n) => [n[0] * right[0] + n[2] * right[2], n[1], n[0] * toward[0] + n[2] * toward[2]] };
}
/** Her own measure's axes in the world: x and z as they lay for the first view of her. */
const ASIDE = (-37 * Math.PI) / 180, OUT = [Math.cos(ASIDE), Math.sin(ASIDE)] as const, RIGHT = [-OUT[1], OUT[0]] as const;
/** A place of hers in the world's metres; and a direction of the world in hers. */
export const fromHer = ([x, y, z]: V3): V3 => [STATUE[0] + x * RIGHT[0] + z * OUT[0], y, STATUE[1] + x * RIGHT[1] + z * OUT[1]];
const toHer = ([x, y, z]: V3): V3 => [x * RIGHT[0] + z * RIGHT[1], y, x * OUT[0] + z * OUT[1]];

/** From the platform's edge and a little back over the water, looking up at her. */
export const BELOW = lookFrom({ far: 18, high: 2.4, aside: -37, up: 14, k: 842, w: 640, h: 920, horizon: 770 });
/**
 * From just off the platform's edge, where the pier's arrival scene is seen from (`pierArrival.ts`): the ground, the stairs and the sea. She stands
 * in the middle of a picture two screens wide, as large as in `BELOW`: as the look goes up from the platform to her, the eye draws back from here to there.
 */
export const ARRIVAL = lookFrom({ far: 11.5, high: 2.7, aside: -40, up: 0, k: 538, w: 1280, h: 1045, horizon: 770 });
/** From beside her, as high as the ledge the climb begins on: her right side, her face turned to the picture's right. */
export const BESIDE = lookFrom({ far: 11.5, high: 5.9, aside: -76, up: 20, k: 640, w: 640, h: 920, horizon: 644 });

/** From the sea, as the picture of the whole pier shows her (`pierPicture.ts`). */
export const FROM_SEA = lookOf(pierView(), 30, { w: 640, h: 360, horizon: HORIZON });

/** What a thing's painter needs of a view when the thing is laid as triangles. */
export type Sight = Pick<Look, 'w' | 'h' | 'view' | 'spot'>;
/**
 * The view turned to look straight at the place `at`, which stays where it was in the picture. So close and so steep a look up makes
 * whatever stands off the middle lean, as a wide lens does: a level dish reads as a tipped one. Seen this way it lies level and its stem stands upright.
 */
export function level({ w, h, view }: Look, at: V3): Sight {
  const place = fromHer(at), to = sub(place, view.eye), flat = Math.hypot(to[0], to[2]), rise = view.ahead[1], out = Math.sqrt(1 - rise * rise) / flat, ahead: V3 = [to[0] * out, rise, to[2] * out];
  const [x, y, far] = seen(view, place), k = (view.k * dot(to, ahead)) / far, first = viewFrom(view.eye, add(view.eye, mul(ahead, 10)), k, 0, 0), [x0, y0] = seen(first, place), turned: View = { ...first, cx: x - x0, cy: y - y0 };
  return { w, h, view: turned, spot: (p) => { const [px, py, off] = seen(turned, fromHer(p)); return [px, py, k / off]; } };
}

/** The place, as far off as `p`, that `look` sees where `sight` sees `p`: what is drawn in the one view goes on from what is drawn in the other. */
export function carried(look: Look, sight: Sight, p: V3): V3 {
  const [x, y] = sight.spot(p), [eye, way] = look.ray(x - 0.5, y - 0.5), far = Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]);
  return add(eye, mul(way, far));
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
export function sculpt(b: Block, look: Look, shape: Shape, [x0, y0, x1, y1]: readonly [number, number, number, number], part: number, lift = 0, soft = 0, tell?: (p: V3, tone: number) => { part?: number; tone: number }): void {
  for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
    const [o, d] = look.ray(px, py), at = (t: number): V3 => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    let t = look.far - 4, hit = false;
    for (let i = 0; i < 70; i++) { const e = shape(...at(t)); if (e < 0.006) { hit = true; break; } t += e * 0.9; if (t > look.far + 14) break; }
    if (!hit) continue;
    const p = at(t), e = 0.012 + soft, n = norm([shape(p[0] + e, p[1], p[2]) - shape(p[0] - e, p[1], p[2]), shape(p[0], p[1] + e, p[2]) - shape(p[0], p[1] - e, p[2]), shape(p[0], p[1], p[2] + e) - shape(p[0], p[1], p[2] - e)]), lit = look.turned(n);
    // a place with stone close before it lies in the dark
    const deep = clamp01((0.24 - shape(p[0] + n[0] * 0.24, p[1] + n[1] * 0.24, p[2] + n[2] * 0.24)) / 0.24);
    const tone = plane(lit[0] * SUN[0] + lit[1] * SUN[1] + lit[2] * SUN[2] + lift - (soft ? 0.12 : 0.5) * deep + (soft ? 0.05 : 0.16) * (fbm(px / 7, py / 5, 2, 31) - 0.5)), told = tell?.(p, tone);
    set(b, px, py, told?.part ?? part, told?.tone ?? tone);
  }
}
