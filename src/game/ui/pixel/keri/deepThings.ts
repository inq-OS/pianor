import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './deepInks.ts';
import type { Point, Put } from './deepRock.ts';

/** The things on the bed under water: the chest, the crab with its key, the anchor, the fish, the figure with the hose. */

/** Whether a place lies in a polygon. */
export function inside(at: readonly Point[], x: number, y: number): boolean {
  let yes = false;
  for (let i = 0, j = at.length - 1; i < at.length; j = i++) {
    const [ax, ay] = at[i]!, [bx, by] = at[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) yes = !yes;
  }
  return yes;
}
/** Fills a polygon; `tone` gives the colour of each pixel. */
export function fill(put: Put, at: readonly Point[], tone: (x: number, y: number) => number): void {
  const xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) if (inside(at, x + 0.5, y + 0.5)) put(x, y, tone(x, y));
}
export function line(put: Put, at: readonly Point[], colour: number | ((t: number) => number), thick = 1): void {
  for (let k = 1; k < at.length; k++) {
    const [ax, ay] = at[k - 1]!, [bx, by] = at[k]!, n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
    for (let i = 0; i <= n; i++) for (let q = 0; q < thick; q++) put(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n + q, typeof colour === 'number' ? colour : colour(i / n));
  }
}

/** The chest, sunk a little askew in the sand: old planks gone dark, brass straps with the light on them. */
export function chest(put: Put, x: number, y: number): void {
  const at = (p: readonly Point[]): Point[] => p.map(([a, b]) => [x + a, y + b]);
  const front: Point[] = at([[1, 18], [43, 24], [42, 43], [3, 37]]), side: Point[] = at([[43, 24], [52, 16], [50, 34], [42, 43]]);
  const lid: Point[] = at([[0, 19], [2, 7], [8, 1], [16, 0], [47, 4], [52, 9], [52, 17], [43, 25]]), end: Point[] = at([[43, 25], [43, 15], [47, 8], [51, 7], [52, 10], [52, 17]]);
  fill(put, front, (a, b) => { const v = (b - y - 18 - (a - x) * 0.14) / 6.6, f = v - Math.floor(v); return of(F.warm, f < 0.16 ? 0.05 : 0.34 + 0.1 * (hash2(Math.floor(v), 1, 901) - 0.5) + 0.16 * (noise2(a / 7, b / 1.4, 902) - 0.5) - 0.1 * clamp01(v / 3)); });
  fill(put, side, (a, b) => of(F.warm, 0.14 + 0.1 * noise2(a / 4, b / 1.5, 903)));
  fill(put, lid, (a, b) => { const v = (b - y - (a - x) * 0.11) / 19, f = (v * 4.4) % 1; return of(F.warm, f < 0.14 ? 0.16 : 0.74 - 0.5 * clamp01(v) + 0.14 * (noise2(a / 9, b / 1.3, 904) - 0.5)); });
  fill(put, end, () => of(F.warm, 0.1));
  for (const s of [8, 33]) {
    const skew = 0.13 * s;
    fill(put, at([[s, 18 + skew], [s + 5, 18.7 + skew], [s + 5, 38 + skew], [s + 1, 37.4 + skew]]), (a) => of(F.warm, a - x < s + 1 ? 0.86 : a - x > s + 3.6 ? 0.36 : 0.66));
    fill(put, at([[s - 1, 18 + skew], [s + 1, 7 + skew * 0.6], [s + 6, 0.6 + skew * 0.5], [s + 11, 0.8 + skew * 0.5], [s + 6, 8 + skew * 0.6], [s + 5, 18.7 + skew]]), (a, b) => of(F.warm, 0.98 - 0.028 * (b - y - skew * 0.5) - (a - x > s + 5 ? 0.16 : 0)));
    for (const b of [22, 31]) put(x + s + 2, y + b + skew, of(F.warm, 1));
  }
  // the lock: a big plate with its keyhole
  fill(put, at([[19, 16], [29, 17.4], [28.6, 31], [20, 29.6]]), (a, b) => of(F.warm, a - x < 20.5 || b - y < 18.5 ? 0.98 : a - x > 27.4 || b - y > 28 ? 0.4 : 0.76));
  fill(put, at([[22.6, 21], [26, 21.4], [25.4, 24.4], [26, 28], [22.8, 27.6], [23.4, 24.4]]), () => of(F.warm, 0));
  // its lines, and the sand heaped against it
  line(put, at([[0, 19], [2, 7], [8, 1], [16, 0]]), of(F.warm, 0.04));
  line(put, at([[0, 19], [43, 25], [51, 18]]), of(F.warm, 0));
  line(put, at([[43, 25], [42, 43]]), of(F.warm, 0.04));
  line(put, at([[8, 0], [16, -1], [45, 3]]), of(F.warm, 0.5));
  // low sand has crept up against it here and there
  for (let a = -5; a < 54; a++) {
    const heap = 9 * (noise2(a / 9, 1, 905) - 0.42), top = 38.5 + a * 0.13 - (a > 42 ? (a - 42) * 1.1 : 0) - heap;
    for (let b = 0; b < heap + 1.5; b++) put(x + a, y + top + b, of(F.deep, b < 1.2 ? 0.98 : 0.86));
  }
}

/** The chest's key as the crab holds it: a big ring, two stout teeth, a dark line round it. */
function heldKey(put: Put, x: number, y: number): void {
  const key = (t: number): number => of(F.warm, t);
  const metal: [number, number, number][] = [];
  for (let a = -11; a <= 17; a++) for (let b = 0; b < 3; b++) metal.push([a, b - 10 - a * 0.05, b ? (b > 1 ? 0.5 : 0.8) : 1]);
  for (let a = 0; a < 6.3; a += 0.08) for (const r of [3.2, 4.1, 5]) metal.push([-16 + r * Math.cos(a), -8.6 + r * Math.sin(a), Math.sin(a) + Math.cos(a) < 0 ? 1 : 0.62]);
  for (const a of [12, 13, 16, 17]) for (let b = 0; b < (a < 14 ? 5 : 6); b++) metal.push([a, b - 8.4, a % 4 === 0 ? 0.95 : 0.6]);
  for (const [a, b] of metal) for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) put(x + a + i, y + b + k, key(0.06));
  for (const [a, b, t] of metal) put(x + a, y + b, key(t));
}
/** The crab, reared up behind the key it holds: round shell, two unlike claws, eyes on stalks that look two ways. */
export function crab(put: Put, x: number, y: number): void {
  const s = (t: number): number => of(F.shell, t);
  for (const g of [-1, 1]) for (let k = 0; k < 3; k++) line(put, [[x + g * 7, y + 2 + k], [x + g * (12 + k), y - 1 + 2.4 * k], [x + g * (14.5 + 0.6 * k), y + 5 + 2 * k]], (t) => s(t < 0.5 ? 0.5 : 0.25));
  for (let j = -6; j <= 6; j++) for (let i = -10; i <= 10; i++) { const d = Math.hypot(i / 10, j / 6.2); if (d < 1) put(x + i, y + j, s(d > 0.86 ? 0.04 : 0.72 - 0.09 * j - 0.02 * i + (hash2(i, j, 911) > 0.86 ? 0.25 : 0))); }
  for (const [g, up] of [[-1, 9.5], [1, 7]] as const) { line(put, [[x + g * 2, y - 5], [x + g * 3.6, y - 5 - up]], s(0.6)); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (a || b >= 0) put(x + g * 3.6 + a, y - 6 - up + b, of(F.pearl, a === g && b === 0 ? 0 : 1)); }
  heldKey(put, x, y);
  // the left claw is the big one
  for (const [g, r, up] of [[-1, 5.4, -9], [1, 3.8, -8]] as const) {
    line(put, [[x + g * 8, y - 2], [x + g * 12, y - 4], [x + g * 11.5, y + up + 2]], s(0.45), 2);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i / (r * 0.8), j / r), bite = j < 0 && Math.abs(i - g * 0.8) < -j * 0.34; if (d < 1 && !bite) put(x + g * 11 + i, y + up + j, s(d > 0.8 ? 0.06 : i < 0 ? 0.98 : 0.66)); }
  }
}

/** An old anchor, stout and leaning, one arm sunk in a heap of sand, rust running down it. `x`, `y`: where its arms meet. */
export function anchor(put: Put, x: number, y: number): void {
  const lean = 0.3, c = Math.cos(lean), s = Math.sin(lean), at = (a: number, b: number): Point => [x + a * c + b * s, y + a * s - b * c];
  const iron = (a: number, b: number, t: number): void => { const [px, py] = at(a, b), rust = noise2(a / 1.6 + 5, b / 9, 921) > 0.62 && t > 0.2; put(px, py, rust ? of(F.warm, 0.2 + 0.34 * t) : of(F.reef, t)); };
  const tone = (side: number): number => (Math.abs(side) > 0.84 ? 0.02 : side < -0.2 ? 0.68 : side < 0.4 ? 0.42 : 0.22);
  // the two arms: one bent bar, thick where the shank stands on it, a broad fluke at each end
  for (let f = -1; f <= 1; f += 0.01) { const a = 21 * Math.sin(f * 1.25), b = 16 * (1 - Math.cos(f * 1.25)), w = 3.6 - 1.2 * Math.abs(f); for (let q = -w; q <= w; q += 0.5) iron(a, b - 2 - q, tone(q / w)); }
  for (const g of [-1, 1]) fill(put, [at(g * 13, 12), at(g * 21, 23), at(g * 26, 9), at(g * 19, 6)], (px) => of(F.reef, (px - x) * g < 19 ? 0.62 : 0.34));
  for (const g of [-1, 1]) line(put, [at(g * 13, 12), at(g * 21, 23), at(g * 26, 9), at(g * 19, 6)], of(F.reef, 0));
  for (let b = 0; b < 42; b += 0.5) { const w = 3.4 - b * 0.02; for (let q = -w; q <= w; q += 0.5) iron(q, b, tone(q / w)); }
  // the wooden stock across its top, one end broken short, and the ring
  for (let a = -17; a <= 12; a += 0.5) { const w = 3.2 - 0.07 * Math.abs(a); for (let q = -w; q <= w; q += 0.5) { const [px, py] = at(a, 35 + q + 0.8 * Math.sin(a / 5)); put(px, py, of(F.warm, q > w - 0.8 || q < -w + 0.8 ? 0.04 : q > 0 ? 0.56 : 0.32)); } }
  for (let a = 0; a < 6.3; a += 0.06) for (const r of [3.6, 4.4, 5.2]) { const [px, py] = at(r * Math.cos(a), 46 + r * Math.sin(a)); put(px, py, of(F.reef, r < 4 ? 0.02 : Math.sin(a) > 0 ? 0.7 : 0.34)); }
  // the heap it stands in
  for (let a = -29; a <= 12; a++) { const heap = 11 * Math.exp(-(((a + 13) / 9) ** 2)) + 2.5 * noise2(a / 4, 1, 922); for (let b = 0; b < heap; b++) put(x + a, y + 5 - heap + b, of(F.deep, b < 1.5 ? 0.86 : 0.66 + 0.1 * (noise2(a / 5, b / 1.4, 923) - 0.5))); }
}

/** A fish seen from its side, blunt head to forked tail; `g` 1 swims right. */
export function fish(put: Put, x: number, y: number, long: number, g: number, tone: number): void {
  for (let i = 0; i <= long; i++) {
    const f = i / long, w = f < 0.76 ? long * 0.19 * Math.sin(Math.PI * Math.min(1, 0.12 + f * 1.13)) ** 0.8 : long * 0.62 * (f - 0.76);
    for (let j = -Math.round(w); j <= Math.round(w); j++) if (!(f > 0.92 && Math.abs(j) < 1)) put(x - g * i, y + j, of(F.reef, clamp01(j < -w * 0.3 ? tone * 0.42 : j < w * 0.4 ? tone : tone * 0.8)));
  }
  put(x - g * Math.max(1, Math.round(long * 0.14)), y - (long > 11 ? 1 : 0), of(F.reef, 0));
}

/** The one who has come down: a copper helmet too big for the shoulders, a canvas suit, lead shoes. `x`, `y`: between the feet. */
export function helmeted(put: Put, x: number, y: number): void {
  const suit = (v: number): number => of(F.pearl, v), copper = (v: number): number => of(F.warm, v);
  for (const g of [-1, 1]) {
    fill(put, [[x + g * 0.5, y - 17], [x + g * 7.5, y - 17], [x + g * 7, y - 4], [x + g * 1.2, y - 4]], (a) => suit(Math.abs(a - x) < 1 ? 0.02 : (a - x) * g < 3 ? 0.36 : 0.5 - 0.1 * g));
    fill(put, [[x + g * 0.6, y - 5], [x + g * 7, y - 5], [x + g * 9.4, y - 1], [x + g * 9, y + 1], [x + g * 0.6, y + 1]], (_, b) => copper(b < y - 3 ? 0.5 : 0.16));
    fill(put, [[x + g * 7, y - 30], [x + g * 11, y - 27], [x + g * 13, y - 17], [x + g * 9, y - 15.6], [x + g * 7.4, y - 24]], () => suit(g < 0 ? 0.64 : 0.24));
    fill(put, [[x + g * 9, y - 17], [x + g * 13, y - 17], [x + g * 13, y - 12.5], [x + g * 9.6, y - 12.5]], () => copper(g < 0 ? 0.7 : 0.4));
  }
  fill(put, [[x - 8, y - 31], [x + 8, y - 31], [x + 9, y - 15], [x - 9, y - 15]], (a, b) => suit(clamp01(0.56 - (a - x) * 0.026 + ((b - y + 40) % 6 === 0 && a < x + 5 ? -0.16 : 0))));
  line(put, [[x - 9, y - 18], [x + 9, y - 18]], copper(0.22), 2);
  // the breastplate and the helmet with its round window and two small ones
  fill(put, [[x - 9, y - 31], [x - 5, y - 35], [x + 5, y - 35], [x + 9, y - 31], [x + 6, y - 27], [x - 6, y - 27]], (a, b) => copper(b < y - 32 ? 0.86 : a < x ? 0.62 : 0.36));
  for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) {
    const d = Math.hypot(i / 9.4, j / 9.8);
    if (d < 1) put(x + i, y - 42 + j, copper(d > 0.9 ? 0.06 : clamp01(0.7 - 0.045 * i - 0.05 * j + (Math.hypot(i + 4, j + 5) < 2.2 ? 0.3 : 0))));
  }
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const d = Math.hypot(i, j); if (d < 5.2) put(x - 2 + i, y - 41 + j, d > 3.8 ? copper(i + j < 0 ? 1 : 0.5) : of(F.deep, i + j < -2 ? 0.95 : i + j < 1 ? 0.5 : 0.24)); }
  for (const b of [-1, 0, 1]) put(x + 7, y - 42 + b, of(F.deep, 0.3));
  line(put, [[x - 6, y - 33], [x + 6, y - 33]], copper(0.16));
}
