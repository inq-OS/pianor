import { clamp01, smoothstep } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { brushed, F, of } from './deepInks.ts';
import { DEEP_H, DEEP_W, type Put } from './deepRock.ts';

/** The water, the sand and the light under water, shared by the pictures there (`deepPicture.ts`, `deepAbove.ts`). */

/** A pool of light on the sand: its middle and how far it reaches, in fine pixels, the soft hollows in the sand (where, how wide and how high), and how bright it is (1 at noon). */
export interface Pool { x: number; y: number; wide: number; high: number; hollows: readonly (readonly [number, number, number, number])[]; glow?: number }
/** How much light lies on the bed at a place: 1 in the pool's middle, 0 in the dark. */
export function lightAt(at: Pool, x: number, y: number): number {
  const a = Math.atan2(y - at.y, x - at.x), rag = 0.13 * (noise2(a * 2.2 + 9, 1, 931) - 0.5) + 0.05 * (noise2(a * 9, 2, 931) - 0.5);
  return clamp01(1 - Math.hypot((x - at.x) / at.wide, (y - at.y) / at.high) + rag);
}
/** The water and the bed: black above, then the pool, breaking up at its rim into ragged level strokes; the sand is never one tone. */
export function water(out: Uint8Array, at: Pool): void {
  for (let y = 0; y < DEEP_H; y++) for (let x = 0; x < DEEP_W; x++) {
    const p = lightAt(at, x, y) + 0.12 * (noise2(x / 21, y / 2.4, 934) - 0.5), back = 0.035 * smoothstep(20, 200, y) + 0.05 * noise2(x / 120, y / 40, 932);
    let lit = 0.72 * smoothstep(-0.02, 0.44, p) + 0.27 * smoothstep(0.36, 0.86, p);
    if (lit > 0.4) {
      lit += 0.17 * (noise2(x / 34, y / 7, 935) - 0.5) + 0.13 * (noise2(x / 8, y / 1.5, 936) - 0.5);
      for (const [hx, hy, wide, high] of at.hollows) lit -= 0.17 * clamp01(1.5 - 1.5 * (Math.hypot((x - hx) / wide, (y - hy) / high) + 0.5 * (noise2(x / 6, y / 2, 937) - 0.5)));
    }
    out[y * DEEP_W + x] = of(F.deep, brushed(clamp01(Math.max(back, lit * (at.glow ?? 1))), x / 15, y / 1.9, 933, 19, 1.7));
  }
}
/** What lies on the sand: ripples and small stones, no stone within so many pixels of a place that is to stay `calm`. */
export function sand(put: Put, at: Pool, calm: readonly (readonly [number, number, number])[]): void {
  for (let k = 0; k < 26; k++) {
    const x = at.x + 270 * (hash2(k, 1, 941) - 0.5), y = at.y + 128 * (hash2(k, 2, 941) - 0.45), long = 9 + 26 * hash2(k, 3, 941), p = lightAt(at, x, y);
    if (p < 0.2) continue;
    for (let t = 0; t < 1; t += 0.5 / long) { const px = x + long * (t - 0.5), py = y + 3.4 * Math.sin(t * 3 + k) - 5 * (t - 0.5) * (hash2(k, 4, 941) - 0.5); if (noise2(px / 5, k, 942) > 0.34) { put(px, py, of(F.deep, 0.2 + p * 0.98)); put(px, py + 1, of(F.deep, 0.1 + p * 0.78)); } }
  }
  // small stones, lit on top, each lopsided its own way and with its shade beside it
  for (let k = 0; k < 40; k++) {
    const h = (q: number): number => hash2(k, q, 943), x = at.x + 300 * (h(1) - 0.5), y = at.y + 172 * (h(2) - 0.36), p = lightAt(at, x, y), r = 0.8 + 2.7 * h(3) ** 3;
    if (p < 0.12 || calm.some(([cx, cy, r]) => Math.hypot(x - cx, (y - cy) * 1.6) < r)) continue;
    for (let j = -r - 1; j <= r + 1; j++) for (let i = -r * 2; i <= r * 2 + 2; i++) {
      const lop = 1 + 0.3 * Math.sin(Math.atan2(j, i) * 2 + 6 * h(4)), d = Math.hypot(i / 1.5, j) / lop;
      if (d < r) put(x + i, y + j, of(k % 3 ? F.reef : F.pearl, clamp01((j + 0.3 * i < -0.2 * r ? 0.4 : 0.22) + 0.34 * p)));
      else if (Math.hypot((i - 1.6) / 1.6, j - 0.8) < r) put(x + i, y + j, of(F.deep, 0.12 + 0.5 * p));
    }
  }
}
/** The shade a thing throws on the sand: the light stands high and a little to the left. */
export function shade(out: Uint8Array, x: number, y: number, wide: number, high: number, deep: number): void {
  for (let j = -high; j <= high; j++) for (let i = -wide; i <= wide; i++) {
    const px = Math.round(x + i), py = Math.round(y + j), at = py * DEEP_W + px, d = Math.hypot(i / wide, j / high) + 0.24 * (noise2(px / 7, py / 2, 944) - 0.5), k = F.deep.indexOf(out[at]!);
    if (px < 0 || py < 0 || px >= DEEP_W || py >= DEEP_H || k < 0 || d > 1) continue;
    out[at] = F.deep[Math.round(k * (1 - deep * (d < 0.7 ? 1 : 0.55)))]!;
  }
}

/** A shaft of light that slants down from above: where it stands at the top, how wide, how strong. */
export type Shaft = readonly [number, number, number];
/** Lifts what stands in a shaft a tone or two of its own run; each shaft widens and dies away toward the row `foot`. `dark` says where none reaches. */
export function shafts(out: Uint8Array, all: readonly Shaft[], foot: number, dark: (x: number, y: number) => boolean = () => false): void {
  const place = new Map<number, readonly [readonly number[], number]>();
  for (const run of [F.deep, F.reef, F.teal, F.weed, F.pearl, F.violet]) run.forEach((c, k) => place.set(c, [run, k]));
  for (let y = 0; y < foot; y++) for (let x = 0; x < DEEP_W; x++) {
    let lift = 0;
    for (const [at, wide, strong] of all) { const c = at - 0.34 * y, w = wide * (0.7 + y / 210), d = Math.abs(x - c) / w; if (d < 1) lift = Math.max(lift, strong * (d < 0.6 ? 1 : 0.5) * (1 - y / foot)); }
    const i = y * DEEP_W + x, p = place.get(out[i]!), k = dark(x, y) ? 0 : Math.floor(lift * 2.2 + 0.6 * noise2((x + 0.34 * y) / 5, y / 60, 972));
    if (p && k > 0) out[i] = p[0][Math.min(p[0].length - 1, p[1] + k)]!;
  }
}
