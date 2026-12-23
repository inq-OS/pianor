import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { of, SHARED } from './hutScene.ts';

/**
 * The fisherman's things about the hut's inside (`hutInside.ts`). After the 1991 game's rooms: what stands or hangs near the
 * viewer is a near-black shape with a cold blue edge, set in the corners, so the light in the middle is the picture. All ours.
 */

const F = SHARED.fine, R = SHARED.run, WOODS = [R.ink, ...F.wood];
type Put = (x: number, y: number, colour: number) => void;

/** Paints a shape from where it is; `tone` says its colour at a place, 0 where it is not. A dark line runs round it. */
function shape(put: Put, box: readonly [number, number, number, number], tone: (x: number, y: number) => number): void {
  const [x0, y0, x1, y1] = box;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const c = tone(x, y);
    if (c) put(x, y, c);
    else if (tone(x + 1, y) || tone(x - 1, y) || tone(x, y + 1) || tone(x, y - 1)) put(x, y, R.ink);
  }
}
const cold = (t: number): number => of(F.sea, t);

/** A barrel seen from above: its open head with water in it, fat staves, two hoops. */
function barrel(put: Put, cx: number, top: number, wide: number): void {
  const deep = wide * 0.34;
  shape(put, [cx - wide - 14, top - 24, cx + wide + 14, top + 110], (x, y) => {
    const u = (x - cx) / wide, head = u * u + ((y - top) / deep) ** 2;
    if (head < 0.7) return y > top + 0.12 * deep + 2 * noise2(x / 7, 1, 170) ? cold(u > 0.3 && head < 0.55 ? 0.2 : 0.04) : WOODS[2]!;
    if (head < 1) return u > 0.1 - 0.5 * ((y - top) / deep) ? of(F.crag, 0.3 + 0.12 * noise2(x / 5, y / 2, 171)) : of(WOODS, 0.2);
    const down = (y - top) / 110, half = wide * (1 + 0.2 * Math.sin(clamp01(down * 1.3 + 0.05) * Math.PI)), v = (x - cx) / half, foot = y - deep * Math.sqrt(Math.max(0, 1 - v * v));
    if (Math.abs(v) > 1 || foot < top) return 0;
    const hoop = Math.abs(foot - top - 22) < 3.4, stave = Math.abs(((Math.asin(v) * 5.2 + 40) % 1) - 0.5) > 0.44;
    if (hoop) return of(F.crag, v > 0.8 ? 0.34 : v > 0.2 ? 0.22 : 0.1);
    if (stave) return R.ink;
    return v > 0.93 ? of(WOODS, 0.32) : of(WOODS, v > 0.45 ? 0.2 : v > -0.1 ? 0.13 : 0.07);
  });
}

/** A coil of thick rope, turn on turn, its end trailing off. */
function coil(put: Put, cx: number, foot: number, wide: number, turns: number): void {
  const tall = 10;
  for (let k = 0; k < turns; k++) {
    const y0 = foot - k * tall * 0.62, r = wide * (1 - 0.05 * k + 0.05 * hash2(k, 1, 172)), dx = 5 * (hash2(k, 2, 172) - 0.5), flat = 0.36;
    shape(put, [Math.floor(cx - r - 9), Math.floor(y0 - r * flat - 9), Math.ceil(cx + r + 9), Math.ceil(y0 + r * flat + 9)], (x, y) => {
      const ux = x - cx - dx, uy = (y - y0) / flat, d = Math.hypot(ux, uy), a = Math.atan2(uy, ux), off = (d - r) * (0.36 + 0.64 * Math.abs(Math.cos(a)));
      if (Math.abs(off) > tall / 2) return 0;
      const lay = (a * 9 + off * 0.32 + 60) % 1, up = -(y - y0 - r * flat * Math.sin(a)) / (tall / 2);
      if (lay < 0.2) return of(F.thatch, 0.05);
      return up > 0.55 ? of(F.thatch, 0.4) : of(F.thatch, up > 0 ? 0.24 : 0.12);
    });
  }
}

/** A net slung from the rafters in a deep fold, black against the light, with the glass float that hangs in it. */
function slungNet(put: Put): void {
  const top = (x: number): number => 6 + 30 * Math.sin(clamp01((x + 30) / 200) * Math.PI) - 8, low = (x: number): number => top(x) + 14 + 34 * Math.sin(clamp01((x + 14) / 176) * Math.PI) + 5 * Math.sin(x / 9);
  for (let x = 0; x < 170; x++) for (let y = 0; y < low(x); y++) {
    if (y < top(x) - 3) continue;
    const v = y - top(x), a = (x + v * 0.8 + 5 * Math.sin(x / 26)) / 9, c = (x - v * 0.8 - 5 * Math.sin(x / 21)) / 9;
    if (v < 0 || Math.min(Math.abs(a - Math.round(a)), Math.abs(c - Math.round(c))) < 0.1 || y > low(x) - 1.6) put(x, y, v < -2 ? cold(0.14) : R.ink);
  }
  shape(put, [58, 38, 102, 84], (x, y) => {
    const dx = (x - 80) / 17, dy = (y - 61) / 17, d = dx * dx + dy * dy;
    if (d > 1) return 0;
    if (Math.hypot(dx - 0.36, dy + 0.42) < 0.17) return of(F.sea, 1);
    if (Math.abs(dy - 0.22 * (1 - dx * dx)) < 0.07 || Math.abs(dx + 0.3 * (1 - dy * dy)) < 0.07) return R.ink;
    return of(F.boards, d > 0.72 && dx - dy > 0 ? 0.66 : dx * 0.5 + dy < -0.2 ? 0.16 : dx + dy > 0.7 ? 0.5 : 0.3);
  });
}

/** A fish hung up to dry by its tail, stiff as a board; `turn` swings it. */
function driedFish(put: Put, x0: number, y0: number, long: number, turn: number): void {
  shape(put, [x0 - 12, y0 - 2, x0 + 12, y0 + long + 8], (x, y) => {
    const v = (y - y0) / long, u = x - x0 - turn * v * v * 5;
    if (v < 0 || v > 1) return 0;
    const half = v < 0.16 ? 4.2 - v * 22 : v < 0.22 ? 0.9 : 5.4 * Math.sin(clamp01((v - 0.16) / 0.9) * Math.PI) ** 0.75;
    if (Math.abs(u) > half) return 0;
    if (v > 0.84 && v < 0.9 && Math.abs(u) < 1) return R.ink;
    if (v > 0.76 && v < 0.79) return of(F.rust, 0.1);
    return u > half * 0.35 ? of(F.shingle, 0.8) : Math.abs(u) < 0.7 && v > 0.25 && v < 0.74 ? of(F.rust, 0.25) : of(F.rust, u > -half * 0.3 ? 0.6 : 0.3);
  });
}
/** The line of fish between two posts, sagging under them. */
function fishLine(put: Put, x0: number, x1: number, y: number): void {
  const sag = (x: number): number => y + 9 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI);
  for (let x = x0; x <= x1; x++) put(x, sag(x), R.ink);
  for (const [i, t] of [0.17, 0.31, 0.52, 0.66, 0.86].entries()) { const x = Math.round(x0 + (x1 - x0) * t); driedFish(put, x, Math.round(sag(x)) + 1, 24 + Math.round(9 * hash2(i, 3, 173)), hash2(i, 4, 173) - 0.4); }
}

/** Everything that stands before the hut's own timber, back to front. */
export function foreground(put: Put): void {
  fishLine(put, 288, 416, 34);
  slungNet(put);
  barrel(put, 30, 300, 50);
  coil(put, 604, 338, 44, 5);
}
