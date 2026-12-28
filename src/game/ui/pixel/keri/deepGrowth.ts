import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './deepInks.ts';
import type { Put } from './deepRock.ts';

/** What grows on the rocks under water: cups in clusters, soft corals like stars and fingers, tubes, weed. `dim` is how much of its light the water has taken. */

/** A cup: a ribbed cone seen from above, its mouth a dark hole off its middle with a pale lip. */
export function cup(put: Put, x: number, y: number, r: number, seed: number, dim = 0): void {
  const h = (k: number): number => hash2(seed, k, 821), flat = 0.72 + 0.22 * h(1), hx = r * 0.5 * (h(2) - 0.5), hy = -r * (0.12 + 0.2 * h(3)), hole = r * (0.28 + 0.14 * h(4)), run = h(5) > 0.25 ? F.pearl : F.reef;
  for (let j = -Math.ceil(r) - 1; j <= r + 1; j++) for (let i = -Math.ceil(r) - 1; i <= r + 1; i++) {
    const a = Math.atan2(j / flat - hy, i - hx), edge = r * (1 + 0.1 * Math.sin(a * 5 + seed) + 0.07 * (hash2(Math.round(a * 4), seed, 822) - 0.5)), d = Math.hypot(i, j / flat);
    if (d > edge + 0.9) continue;
    const m = Math.hypot(i - hx, (j - hy) / 0.8);
    if (d > edge - 0.4) { put(x + i, y + j, of(run, 0.03)); continue; }
    if (m < hole) { put(x + i, y + j, of(run, j < hy - hole * 0.3 ? 0 : 0.1)); continue; }
    // ribs run down it from the lip; the light lies on its upper left
    const ribs = Math.round(5 + r * 0.7), rib = (((a / (Math.PI * 2)) * ribs) % 1 + 1) % 1, light = 0.6 - 0.2 * (i / r) - 0.34 * (j / r) + (rib < 0.3 && m > hole + 1.6 ? -0.3 : 0.04) + (m < hole + 1.4 ? 0.28 : 0) + 0.08 * (hash2(i, j, seed) - 0.5);
    put(x + i, y + j, of(run, clamp01(Math.round(light * 9) / 9) * (1 - dim)));
  }
}
/** Cups crowded together, the big ones in the middle; `n` of them inside an ellipse. */
export function cups(put: Put, x: number, y: number, wide: number, high: number, n: number, seed: number, size = 7, dim = 0): void {
  const set: { x: number; y: number; r: number; k: number }[] = [];
  for (let tries = 0; set.length < n && tries < n * 60; tries++) {
    const a = hash2(tries, seed, 823) * Math.PI * 2, q = Math.sqrt(hash2(tries, seed, 824)), px = x + wide * q * Math.cos(a), py = y + high * q * Math.sin(a), r = size * (0.42 + 0.75 * hash2(tries, seed, 825)) * (1.15 - 0.45 * q);
    if (set.every((c) => Math.hypot(c.x - px, (c.y - py) * 1.2) > (c.r + r) * 0.9)) set.push({ x: px, y: py, r, k: tries });
  }
  for (const c of set.sort((a, b) => a.y - b.y)) cup(put, Math.round(c.x), Math.round(c.y), c.r, seed * 31 + c.k, dim);
}

/** A soft coral like a flower lying open: fat petals round a dark middle, each with a pale rib and a pale tip. `open` below 0.7 is seen from its side. */
export function star(put: Put, x: number, y: number, r: number, seed: number, dim = 0, open = 0.7 + 0.25 * hash2(seed, 2, 831)): void {
  const petals = 9 + Math.floor(5 * hash2(seed, 1, 831)), flat = open, turn = hash2(seed, 3, 831) * 6;
  for (let k = 0; k < petals; k++) {
    const h = (q: number): number => hash2(seed * 17 + k, q, 832), a = turn + ((k + 0.5 * (h(1) - 0.5)) / petals) * Math.PI * 2, long = r * (0.72 + 0.4 * h(2)), up = -Math.sin(a), bow = 0.5 * (h(3) - 0.5);
    for (let t = 0.16; t <= 1; t += 0.5 / long) {
      const w = r * 0.17 * Math.sin(Math.PI * (0.16 + 0.76 * t)) + 0.5, b = a + bow * t * t, cx = x + Math.cos(b) * long * t, cy = y + Math.sin(b) * long * t * flat;
      for (let s = -w - 1; s <= w + 1; s += 0.5) {
        const px = cx - Math.sin(b) * s, py = cy + Math.cos(b) * s * flat, rib = Math.abs(s) < 0.6 && t > 0.3;
        const light = Math.abs(s) > w ? 0.02 : 0.34 + 0.16 * up + 0.34 * t * t + (rib ? 0.2 : s * Math.cos(b) < 0 ? 0.04 : -0.12) - (t < 0.34 ? 0.24 : 0);
        put(px, py, of(F.violet, clamp01(light) * (1 - dim)));
      }
    }
  }
}

/** Fingers from one root, dark with a lit side: `lean` is where they point (0 straight up). */
export function fingers(put: Put, x: number, y: number, tall: number, n: number, seed: number, lean = 0, dim = 0): void {
  const one = (x0: number, y0: number, a0: number, long: number, thick: number, k: number, fork: boolean): void => {
    const bend = 0.9 * (hash2(k, seed, 841) - 0.5);
    let px = x0, py = y0;
    for (let t = 0; t < long; t += 0.5) {
      const a = a0 + bend * Math.sin((t / long) * 2.4), w = thick * (0.8 + 0.35 * (t / long)) * (t > long - 2 ? 0.7 : 1);
      px += Math.sin(a) * 0.5;
      py -= Math.cos(a) * 0.5;
      for (let s = -w; s <= w; s += 0.5) put(px + s * Math.cos(a), py + s * Math.sin(a), of(F.violet, (s < -w * 0.35 && t > 2 ? 0.44 + 0.34 * (t / long) + 0.14 * (hash2(Math.floor(t), k, 842) - 0.5) : s > w * 0.55 ? 0 : 0.12) * (1 - dim)));
      if (fork && t > long * 0.42 && t < long * 0.42 + 0.5) one(px, py, a + (hash2(k, seed, 843) > 0.5 ? 0.6 : -0.6), long * 0.45, thick * 0.8, k + 50, false);
    }
    put(px, py, of(F.violet, 0.92 * (1 - dim)));
  };
  for (let k = 0; k < n; k++) { const s = n > 1 ? k / (n - 1) - 0.5 : 0; one(x + s * tall * 0.3, y - 2 * hash2(k, seed, 844), lean + s * 1.5 + 0.24 * (hash2(k, seed, 845) - 0.5), tall * (1 - 0.7 * Math.abs(s)) * (0.72 + 0.4 * hash2(k, seed, 846)), 1.5, k, hash2(k, seed, 847) > 0.42); }
}

/** A tube sponge: a stout crooked pipe, narrow at its foot and swollen on the way, in three flat tones, its mouth a dark hole seen from above. */
export function tube(put: Put, x: number, y: number, tall: number, r: number, seed: number, lean = 0, dim = 0): void {
  const run = hash2(seed, 1, 851) > 0.5 ? F.teal : F.pearl, bend = 0.7 * (hash2(seed, 2, 851) - 0.5), fat = 0.4 + 0.4 * hash2(seed, 3, 851);
  const mid = (f: number): number => x + tall * (lean * f + bend * f * f) + 2.2 * Math.sin(f * 5 + seed), wide = (f: number): number => r * (0.62 + 0.42 * f + 0.3 * Math.exp(-(((f - fat) / 0.2) ** 2)) + 0.12 * (noise2(f * 7, seed, 852) - 0.5));
  for (let t = 0; t <= tall; t += 0.5) {
    const f = t / tall, w = wide(f), cx = mid(f);
    for (let s = -w; s <= w; s += 0.5) {
      const side = s / w + 0.5 * (noise2(t / 5, s / 5 + seed, 853) - 0.5), pore = noise2(t / 2.4, s / 2 + seed * 3, 854) > 0.8;
      put(cx + s, y - t + 0.24 * r * (1 - (s / w) ** 2), of(run, (Math.abs(s / w) > 0.88 ? 0.02 : (side < -0.25 ? 0.62 : side < 0.35 ? 0.44 : 0.24) - (f < 0.3 ? 0.14 : 0) - (pore ? 0.14 : 0)) * (1 - dim)));
    }
  }
  const cx = mid(1), w = wide(1) * 1.08;
  for (let j = -Math.ceil(w * 0.5); j <= w * 0.5; j++) for (let i = -Math.ceil(w); i <= w; i++) { const d = Math.hypot(i / w, j / (w * 0.5)) + 0.14 * Math.sin(i * 1.3 + seed); if (d < 1) put(cx + i, y - tall + j, d > 0.66 ? of(run, (j < 0 ? 0.6 : 0.84) * (1 - dim)) : of(run, j < 0 ? 0 : 0.08)); }
}

/** Weed that lies over a ledge like a fringe: pale where it lies on top, blades hanging down from it. */
export function fringe(put: Put, x: number, y: number, wide: number, drop: number, seed: number, dim = 0): void {
  for (let k = 0; k < wide * 1.5; k++) {
    const h = (q: number): number => hash2(k, q, seed + 861), s = h(1) * 2 - 1, foot = y - (1 - s * s) * drop * 0.32 + 2 * h(2), long = drop * (1 - 0.55 * s * s) * (0.45 + 0.65 * h(3)), out = s * 0.55 + 0.3 * (h(4) - 0.5), tone = 0.3 + 0.34 * h(5);
    for (let t = 0; t < long; t += 0.5) {
      const f = t / long, px = x + s * wide + out * t, py = foot + t * (0.3 + 0.7 * f) - 1;
      put(px, py, of(F.weed, clamp01(f < 0.22 ? tone + 0.36 : tone + 0.12 - 0.5 * f) * (1 - dim)));
      if (f < 0.6) put(px + 1, py, of(F.weed, clamp01(tone - 0.24) * (1 - dim)));
    }
  }
}
/** A sea fan: a flat net of thin branches that fork and fork again, standing out one way from the rock. */
export function fan(put: Put, x: number, y: number, r: number, turn: number, seed: number, tone = 0.3): void {
  const branch = (x0: number, y0: number, a0: number, long: number, k: number, deep: number): void => {
    let px = x0, py = y0;
    const bend = 0.7 * (hash2(k, seed, 871) - 0.5);
    for (let t = 0; t < long; t += 0.5) { const a = a0 + (bend * t) / long; px += Math.cos(a) * 0.5; py += Math.sin(a) * 0.5; const c = of(F.violet, clamp01(tone + 0.07 * deep)); put(px, py, c); if (deep < 2) put(px, py + 1, of(F.violet, tone * 0.4)); }
    if (deep < 4) for (const g of [-1, 1]) branch(px, py, a0 + bend + g * (0.3 + 0.25 * hash2(k * 2 + g, seed, 872)), long * (0.68 + 0.2 * hash2(k, seed, 873)), k * 2 + (g > 0 ? 1 : 0), deep + 1);
  };
  branch(x, y, turn, r * 0.3, 1, 0);
}
/** Tall kelp from the bed, dark against the water: a stalk with long leaves by turns. */
export function kelp(put: Put, x: number, y: number, tall: number, seed: number, tone = 0.2): void {
  for (let t = 0; t < tall; t += 0.5) {
    const px = x + 6 * Math.sin(t / 34 + seed) * (t / tall) + 0.05 * t * Math.sin(seed), py = y - t, k = Math.floor(t / 9);
    put(px, py, of(F.weed, tone)); put(px + 1, py, of(F.weed, 0));
    if (t % 9 === 0 && t > 8) {
      const side = k & 1 ? 1 : -1, long = 11 + 7 * hash2(k, seed, 881), lift = 0.3 + 0.5 * hash2(k, seed, 882);
      for (let s = 0; s < long; s += 0.5) { const f = s / long, w = 2.1 * Math.sin(Math.PI * f ** 0.7); for (let q = -w; q <= w; q += 0.5) put(px + side * s, py - lift * s + 0.045 * s * s + q, of(F.weed, clamp01(tone + (q < -0.3 ? 0.2 : -0.08)))); }
    }
  }
}

/** A fish seen from its side, blunt head to forked tail; `g` 1 swims right. */
export function fish(put: Put, x: number, y: number, long: number, g: number, tone: number): void {
  for (let i = 0; i <= long; i++) {
    const f = i / long, w = f < 0.76 ? long * 0.19 * Math.sin(Math.PI * Math.min(1, 0.12 + f * 1.13)) ** 0.8 : long * 0.62 * (f - 0.76);
    for (let j = -Math.round(w); j <= Math.round(w); j++) if (!(f > 0.92 && Math.abs(j) < 1)) put(x - g * i, y + j, of(F.reef, clamp01(j < -w * 0.3 ? tone * 0.42 : j < w * 0.4 ? tone : tone * 0.8)));
  }
  put(x - g * Math.max(1, Math.round(long * 0.14)), y - (long > 11 ? 1 : 0), of(F.reef, 0));
}
