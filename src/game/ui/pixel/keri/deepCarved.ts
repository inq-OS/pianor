import { clamp01 } from '../paint/ease.ts';
import { noise2 } from '../paint/noise.ts';
import { F, of } from './deepInks.ts';
import { along, type Point, type Put } from './deepRock.ts';

/** What broke off the statue above and lies in the silt (`deepAbove.ts`): her own carved stone, the way `pierStatue.ts` cuts it, worn and grown over. */

/** A carved tone laid flat, in few steps. */
const flat = (t: number): number => of(F.carved, clamp01(Math.round(t * 9) / 9));

/**
 * A length of her plait: two rows of slanting strands, each round and lit from the upper left, deep grooves between. `line`
 * runs from the silt outward, `r` tells how thick it is there. `end` is how it stops: at its tied tip, or at the break.
 */
export function plait(put: Put, line: readonly Point[], r: (t: number) => number, end: 'tip' | 'break', seed: number): void {
  const near = new Map<number, readonly [number, number, number, number]>();
  const [p0, p1, p2, p3] = [0, 0.02, 0.98, 1].map((t) => along(line, t)) as [Point, Point, Point, Point];
  const beyond = (x: number, y: number): boolean => (x - p0[0]) * (p1[0] - p0[0]) + (y - p0[1]) * (p1[1] - p0[1]) < 0 || (x - p3[0]) * (p3[0] - p2[0]) + (y - p3[1]) * (p3[1] - p2[1]) > 0;
  let far = 0, [ox, oy] = along(line, 0);
  for (let t = 0; t <= 1; t += 0.002) {
    const [x, y] = along(line, t), [qx, qy] = along(line, Math.min(1, t + 0.01)), [bx, by] = along(line, Math.max(0, t - 0.01)), len = Math.hypot(qx - bx, qy - by) || 1, dx = (qx - bx) / len, dy = (qy - by) / len, w = r(t);
    far += Math.hypot(x - ox, y - oy) / w;
    [ox, oy] = [x, y];
    for (let py = Math.floor(y - w - 3); py <= y + w + 3; py++) for (let px = Math.floor(x - w - 3); px <= x + w + 3; px++) {
      const ax = px + 0.5 - x, ay = py + 0.5 - y, d = Math.hypot(ax, ay) / w, i = py * 4096 + px, had = near.get(i);
      // both ends are cut square: the silt covers one, the tie or the break the other
      if (beyond(px, py)) continue;
      if (!had || d < had[0]) near.set(i, [d, (ax * -dy + ay * dx) / w, far + (ax * dx + ay * dy) / w, t]);
    }
  }
  for (const [i, [d, v, s, t]] of near) {
    const x = i % 4096, y = Math.floor(i / 4096), q = (((s / 1.75 + (v < 0 ? 0 : 0.5) - Math.abs(v) * 0.55) % 1) + 1) % 1, edge = 1.02 - 0.17 * Math.max(0, 1 - 4 * Math.min(q, 1 - q)), pen = 1.5 / r(t);
    if (d > edge) { if (d < edge + pen) put(x, y, of(F.carved, 0)); continue; }
    // the strand: a lit crown near its upper end that rolls off into the groove; three hair lines cut along it
    const light = 0.5 - v * 0.46, hair = Math.abs(((Math.abs(v) * 3.2 + q * 0.7) % 1) - 0.5) < 0.09 && noise2(x / 5, y / 5, seed + 1) > 0.44;
    let tone = q < 0.13 ? 0.05 : q < 0.24 ? 0.34 : 0.9 - 0.52 * (q - 0.24) - 0.5 * (1 - light) + 0.1 * (noise2(x / 6, y / 4, seed + 2) - 0.5);
    if (hair && q > 0.24) tone -= 0.17;
    if (Math.abs(v) < 0.07) tone = Math.min(tone, 0.3);
    if (d > edge - 0.16 && v > 0) tone -= 0.2;
    // chips out of the edges, and weed that has taken the lower part
    if (noise2(x / 3.4, y / 3.4, seed + 3) > 0.83) tone = 0.24;
    const green = noise2(x / 5, y / 3.2, seed + 4) > 0.5 + 0.75 * t;
    put(x, y, green && q > 0.13 ? of(F.weed, clamp01(0.62 * tone + 0.06)) : flat(tone));
  }
  if (end === 'tip') tie(put, line, r);
  else broken(put, line, r, seed);
}
/** The band round the plait's end, cut like a cord wound three times, and the loose hair under it. */
function tie(put: Put, line: readonly Point[], r: (t: number) => number): void {
  const [x, y] = along(line, 0.97), [bx, by] = along(line, 0.9), len = Math.hypot(x - bx, y - by), dx = (x - bx) / len, dy = (y - by) / len, w = r(1);
  for (let a = 0; a < w * 4.4; a += 0.4) {
    const cord = a < w * 1.5, f = (a - w * 1.5) / (w * 2.9), wide = cord ? w * 1.3 : w * (1.05 + 0.5 * Math.sin(Math.PI * f) - 0.7 * f * f), bow = cord ? 0 : -5 * f * f;
    for (let v = -1; v <= 1; v += 0.4 / wide) {
      const px = x + dx * a - dy * (v * wide + bow), py = y + dy * a + dx * (v * wide + bow), lock = Math.abs(((v * 2 + 4 + 0.3 * f) % 1) - 0.5);
      if (!cord && a > w * 4.4 - 7 * noise2(v * 3 + 5, 1, 1011)) continue;
      put(px, py, Math.abs(v) > 0.88 ? of(F.carved, 0) : flat(cord ? ((a / w) * 2) % 1 < 0.3 ? 0.08 : 0.72 - 0.24 * v : lock < 0.13 ? 0.16 : 0.6 - 0.3 * v - 0.14 * f));
    }
  }
}
/** The break: a rough face of raw stone, paler than the worn carving. */
function broken(put: Put, line: readonly Point[], r: (t: number) => number, seed: number): void {
  const [x, y] = along(line, 0.985), w = r(1);
  for (let j = -w; j <= w; j++) for (let i = -w - 1; i <= w + 1; i++) {
    const a = Math.atan2(j, i), d = Math.hypot(i / (w * 0.98), j / (w * 0.6)) + 0.26 * (noise2(a * 2.6 + 9, seed, 1021) - 0.5);
    if (d > 1.04) continue;
    const facet = noise2(i / 4.4 + j / 9, j / 3 + 9, seed + 1022);
    put(x + i, y + j, d > 0.93 ? of(F.carved, j > 0 ? 0.98 : 0.05) : flat(facet > 0.62 ? 0.98 : facet > 0.45 ? 0.8 : facet > 0.33 ? 0.56 : 0.2));
  }
}

/** A flower of her wreath, as broad as a cartwheel, fallen on its edge: five fat petals round a boss with drilled holes. `sunk`: how much of it the silt has. */
export function flower(put: Put, x: number, y: number, r: number, seed: number): void {
  const lean = -0.32, c = Math.cos(lean), s = Math.sin(lean);
  // its thickness shows on the right, then the face
  for (const [off, face] of [[5, false], [4, false], [3, false], [2, false], [1, false], [0, true]] as const) for (let j = -r - 1; j <= r + 1; j += 0.5) for (let i = -r - 1; i <= r + 1; i += 0.5) {
    const px = i / 0.74, a = Math.atan2(j, px), d = Math.hypot(px, j) / r, k = ((((a + 0.3) / (Math.PI * 2)) * 5) % 1 + 1) % 1, m = Math.floor((((a + 0.3) / (Math.PI * 2)) * 5 + 5) % 5), reach = (0.72 + 0.3 * Math.sin(Math.PI * k) ** 0.6) * (m === 1 ? 0.8 : 1);
    if (d > reach) continue;
    const qx = x + i * c - j * s + off, qy = y + i * s + j * c + off * 0.3;
    if (!face) { put(qx, qy, of(F.carved, d > reach - 0.05 ? 0.02 : 0.26)); continue; }
    if (d > reach - 0.055) { put(qx, qy, of(F.carved, 0.03)); continue; }
    const boss = d < 0.3, hole = boss && ((Math.round(px / 2.6) + Math.round(j / 2.6)) & 1) === 0 && Math.hypot(px / 2.6 - Math.round(px / 2.6), j / 2.6 - Math.round(j / 2.6)) < 0.34;
    const up = 0.62 - 0.26 * (px / r) - 0.24 * (j / r), gap = Math.min(k, 1 - k), rib = Math.abs(k - 0.5) < 0.035 && d > 0.4 && d < 0.8;
    const tone = hole ? 0.1 : boss ? 0.9 - 0.9 * d + 0.3 * (up - 0.5) : d < 0.36 ? 0.1 : gap < 0.045 ? 0.08 : rib ? up - 0.26 : up + 0.2 * (0.5 - k) + 0.16 * (d - 0.7) + 0.12 * (noise2(qx / 5, qy / 4, seed) - 0.5);
    put(qx, qy, noise2(qx / 5, qy / 3.4, seed + 4) > 0.66 - 0.28 * (j / r) && !hole ? of(F.weed, clamp01(0.6 * tone + 0.06)) : flat(tone));
  }
}

/** Silt drifted against the foot of a thing: a low broken mound whose crest laps up unevenly over it, pale on the left, in soft shade on the right and before it. */
export function heap(put: Put, x: number, y: number, wide: number, high: number, seed: number): void {
  for (let a = -wide; a <= wide; a++) {
    const f = a / wide, body = (1 - f * f) ** 1.3, top = high * body * (0.45 + 1.1 * noise2(a / 5.5, seed, 1031)), foot = high * 0.7 * body * (0.4 + 0.9 * noise2(a / 9, seed + 1, 1031));
    for (let b = -top; b <= foot; b++) {
      const v = (b + top) / (top + foot + 1), lump = noise2((x + a) / 8, (y + b) / 2.2, 1032) - 0.5, t = v < 0.2 ? 1 : 0.86 - 0.16 * Math.min(1, v * 2) * (0.6 + 0.8 * f) + 0.2 * lump;
      if (v > 0.8 && lump > -0.05) continue;
      put(x + a, y + b, of(F.deep, clamp01(t)));
    }
  }
}
/** Splinters of the same stone, half sunk: where, how big. */
export function splinters(put: Put, all: readonly (readonly [number, number, number])[]): void {
  all.forEach(([x, y, r], k) => {
    for (let j = -r; j <= r * 0.7; j++) for (let i = -r * 1.6; i <= r * 1.6 + 1; i++) {
      const a = Math.atan2(j, i), rim = r * (0.8 + 0.5 * noise2(a * 1.7 + 9, k, 1041)), d = Math.hypot(i / 1.4, j);
      if (d < rim) put(x + i, y + j, flat(d > rim - 0.9 && j > -r * 0.4 ? 0.08 : j + 0.35 * i < -0.12 * r ? 0.68 : i > 0.3 * r ? 0.22 : 0.42));
      else if (Math.hypot((i - 1.8) / 1.5, j - 0.8) < rim) put(x + i, y + j, of(F.deep, 0.52));
    }
  });
}
