import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import type { V3 } from '../paint/stage.ts';
import { FACE_BELOW } from './pierBelowFace.ts';
import { cut, hand, limb, set, type Block, type Point } from './carving.ts';
import { bar, BELOW, type Look, melt, sculpt, type Shape } from './pierSculpt.ts';

/**
 * The worshipper of the seas from under her: her head (`pierArrival.ts` paints the picture, `pierHold.ts` tells how she holds
 * her chalice). She holds her chin up, proud, as in the view from her side.
 */

// ---- her head

/** The middle of her head, how far she turns it and how deep she bows it (below 0: her chin is up). */
const HEAD: V3 = [0.1, 12.05, 0.3], YAW = (19 * Math.PI) / 180, BOW = (-1 * Math.PI) / 180, LIFT = 0.36;
/** A place on her head: `l` toward her left ear, `u` up to her crown, `f` out of her face; and back. */
export interface Pose { on: (l: number, u: number, f: number) => V3; to: (x: number, y: number, z: number) => V3 }
/** Her head turned by `yaw` and bowed by `bow`, `lift` metres higher than her neck carries it. */
export function posed(yaw: number, bow: number, lift = 0): Pose {
  const [CY, SY, CB, SB] = [Math.cos(yaw), Math.sin(yaw), Math.cos(bow), Math.sin(bow)];
  return {
    on: (l, u, f) => { const y = u * CB - f * SB, out = u * SB + f * CB; return [HEAD[0] + l * CY + out * SY, HEAD[1] + lift + y, HEAD[2] + out * CY - l * SY]; },
    to: (x, y, z) => { const dx = x - HEAD[0], dy = y - HEAD[1] - lift, dz = z - HEAD[2], l = dx * CY - dz * SY, out = dx * SY + dz * CY; return [l, dy * CB + out * SB, out * CB - dy * SB]; },
  };
}
const { on, to: inHead } = posed(YAW, BOW, LIFT);
export const onHead = on;
const egg = ([a, b, c]: V3, [ra, rb, rc]: V3): Shape => (x, y, z) => { const k = Math.hypot((x - a) / ra, (y - b) / rb, (z - c) / rc); return (k - 1) * Math.min(ra, rb, rc) * (k > 1.4 ? 1 : 0.95); };
export const HAIR = egg([0, 0.22, -0.1], [0.98, 1.14, 1.0]);
export const THROAT = melt(0.3, bar([0.1, 11.4, 0.05], [0.12, 10.2, 0.1], 0.5, 0.62), bar([0.1, 10.4, 0.0], [0.12, 9.6, 0.3], 0.7, 0.9));

/** One plane of a face: its middle in the picture, how much lighter it is than its slope alone makes it, and whether the tool's strokes show on it (round nose and mouth they would read as hair). */
export interface FacePlane { at: Point; lift: number; rough: boolean }
/** Lays her throat, her hair, which falls in long waves from under the wreath along her face, and the face itself (`pierBelowFace.ts`); the parts they are. */
export function headOf(b: Block, look: Look, { throat: neck, head }: Readonly<Record<'throat' | 'head', readonly [number, number, number, number]>>): { face: number; hair: number; throat: number } {
  const throat = ++b.parts, hair = ++b.parts, face = ++b.parts;
  sculpt(b, look, THROAT, neck, throat, -0.12);
  sculpt(b, look, (x, y, z) => HAIR(...inHead(x, y, z)), head, hair, 0.05, 0, (p, tone) => {
    const [l, u, f] = inHead(...p), off = Math.hypot(l / 0.72, (u + 0.2) / 1.05, Math.min(0, f)), wave = Math.sin(off * 46 + 1.7 * Math.sin(u * 6.5 + off * 2) + 0.7 * noise2(l * 4, u * 4, 92));
    return { tone: wave < -0.72 ? 0.26 : clamp01(tone + 0.14 * wave) };
  });
  hand(b, FACE_BELOW.rows, FACE_BELOW.x, FACE_BELOW.y, face);
  for (const p of [throat, hair, face]) b.low.add(p);
  return { face, hair, throat };
}

// ---- her wreath

/** One flower as a mason cuts it: five round petals about a deep heart, `r` pixels wide each way, turned by `turn`. */
function flower(b: Block, x0: number, y0: number, r: number, turn: number, dark: number): void {
  const part = ++b.parts;
  for (let y = Math.floor(y0 - r); y <= y0 + r; y++) for (let x = Math.floor(x0 - r); x <= x0 + r; x++) {
    const dx = (x + 0.5 - x0) / r, dy = (y + 0.5 - y0) / r, d = Math.hypot(dx, dy), petal = Math.abs(Math.cos(2.5 * (Math.atan2(dy, dx) + turn)));
    if (d > 0.6 + 0.42 * petal ** 0.7) continue;
    set(b, x, y, part, clamp01((d < 0.27 ? (dx + dy < -0.2 ? 0.5 : 0.16) : d < 0.38 ? 0.46 : petal < 0.34 ? 0.36 : dx + dy > 0.55 ? 0.66 : dx + dy < -0.5 ? 0.97 : 0.86) + dark));
  }
}
/** Where the flowers sit round her head for the look up from the platform. */
const FRONT = [-1.75, -1.32, -0.92, -0.55, -0.16, 0.22, 0.6, 1.0] as const;
export function wreathBelow(b: Block, look: Look = BELOW, places: readonly number[] = FRONT, on = onHead): void {
  const ring = (a: number, up = 0): readonly [number, number, number] => look.spot(on(1.03 * Math.sin(a), 0.5 + up, 1.02 * Math.cos(a) - 0.06));
  const turns = places.map((a, k) => ({ a, k, up: 0.09 * (hash2(k, 1, 301) - 0.5) + (k % 2 ? 0.08 : -0.05) }));
  // laurel leaves between them, two to each side, a rib down each
  for (const { a, k, up } of turns) for (const g of [-1, 1]) {
    const [x, y] = ring(a + g * 0.2, up + 0.1 * (hash2(k, g + 3, 302) - 0.4)), [x1, y1] = ring(a + g * 0.42, up + 0.24 * (hash2(k, g + 5, 303) - 0.5)), part = ++b.parts;
    limb(b, [[x, y, 2.4], [(x + x1) / 2, (y + y1) / 2, 3.6], [x1, y1, 0.8]], -0.25 - 0.18 * Math.max(0, a), part);
    cut(b, [[x, y], [x1, y1]], 0.24);
  }
  for (const { a, k, up } of [...turns].sort((p, q) => Math.abs(q.a) - Math.abs(p.a))) { const [x, y] = ring(a, up); flower(b, x, y, 8.6 - 1.2 * Math.abs(a) + 1.5 * hash2(k, 2, 304), k * 1.9, a > 0.8 ? -0.26 : a > 0.3 ? -0.12 : 0); }
}
