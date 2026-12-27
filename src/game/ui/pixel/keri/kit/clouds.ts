import { createBitmap, type Bitmap } from '../../bitmap.ts';
import { clamp01 } from '../../paint/ease.ts';
import { hash2, noise2 } from '../../paint/noise.ts';
import type { WindWay } from '../../paint/motion.ts';

/**
 * The clouds of Keri (d111), after the skies of The Curse of Monkey Island (1997). What those skies share, and what
 * this brush keeps to:
 *
 * - a cloud is a few fat strokes, each from a hair's point through a pinched waist to a round end that turns back on itself; it turns
 *   half to nearly once round, never more (a snail), and lies as an egg along the wind, never a circle;
 * - heads differ: an open crook with sky in its notch, a closed egg, a flat one with only a notch;
 * - a thin grey-blue pencil line draws the curl, firm underneath and broken along the lit back; it is never dark;
 * - about half of a heap and most of a streamer is plain white. The shade is one broad soft band low on each stroke, a little paler again at the rim, and a
 *   crescent that follows the turn inside each roll and runs out into its tail; it never goes deep;
 * - a heap is one mass: one great roll owns it, the others grow out from behind and before it, and all run out in one sweeping tail;
 * - big fat ones behind long thin ones; toward the sea they get small, flat, close together and hazy.
 */

/** A point a stroke goes through: where, and half its thickness there. */
export type Knot = readonly [x: number, y: number, half: number];

/** How a stroke's end turns back on itself. */
export interface Hook {
  /** How far out the stroke's middle line swings, in pixels. */
  size: number;
  /** How far it turns: 0.5 is a crook with sky in its notch, 0.8 a head closed on itself, 1.1 the most a cloud takes. */
  turn: number;
  /** Half its thickness at its fattest and at its round tip. */
  fat: number;
  tip: number;
  /** How much tighter it winds toward its tip (0 an even bend, 0.6 a snug one). */
  wind?: number;
  /** Its height over its length: heads are eggs lying along the wind, never circles. */
  squash?: number;
  /** How far its crown leans forward (back when below 0), as a share of its height. */
  lean?: number;
  /** It turns down over the front instead of up and back. */
  under?: boolean;
}

/** One stroke of the brush: through its knots, and maybe rolled up at its end. */
export interface Stroke { through: readonly Knot[]; hook?: Hook }

/** A cloud: its strokes from the farthest to the nearest, drawn going right. */
export interface CloudShape { strokes: readonly Stroke[]; seed?: number }

/** A stamp of the brush: its middle, half its width, how high it is for that, and the way in toward the roll it is part of (0, 0 on a straight run). */
interface Dot { x: number; y: number; r: number; f: number; ix: number; iy: number }
const smooth = (u: number): number => { const t = clamp01(u); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** The way along a stroke between two of its dots. */
const STEP = 0.5;

/** The dots of a stroke: a smooth line through its knots, then its hook. */
export function dotsOf({ through, hook }: Stroke): Dot[] {
  const raw: Dot[] = [], n = through.length, at = (i: number): Knot => through[Math.max(0, Math.min(n - 1, i))]!;
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / STEP));
    const go = (k: 0 | 1 | 2, t: number): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    for (let j = i === 0 ? 0 : 1; j <= m; j++) raw.push({ x: go(0, j / m), y: go(1, j / m), r: Math.max(0.4, mix(b[2], c[2], smooth(j / m) * 0.5 + (j / m) * 0.5)), f: 1, ix: 0, iy: 0 });
  }
  if (!hook) return raw;
  const end = raw[raw.length - 1]!, before = raw[Math.max(0, raw.length - 5)]!, side = (end.x >= before.x ? -1 : 1) * (hook.under ? -1 : 1), squash = hook.squash ?? 0.78, wind = hook.wind ?? 0.45, lean = (hook.lean ?? 0) * Math.sign(end.x - before.x || 1);
  const total = 2 * Math.PI * hook.turn;
  // the roll's inner side starts a way back along the stroke that runs into it
  const back = Math.round((hook.size * 1.6) / STEP);
  for (let i = Math.max(1, raw.length - back); i < raw.length; i++) {
    const a = raw[i - 1]!, b = raw[i]!, l = Math.hypot(b.x - a.x, b.y - a.y) || 1, much = smooth((i - raw.length + back) / back) * 0.8;
    b.ix = (-(b.y - a.y) / l) * side * much; b.iy = ((b.x - a.x) / l) * side * much;
  }
  let x = 0, y = 0, turned = 0, heading = Math.atan2((end.y - before.y) / squash, end.x - before.x);
  while (turned < total) {
    const t = turned / total, bend = smooth(0.18 + turned / 1.1) / (hook.size * (1 - wind * t));
    heading += side * bend * STEP; turned += bend * STEP; x += Math.cos(heading) * STEP; y += Math.sin(heading) * STEP;
    const r = t < 0.45 ? mix(end.r, hook.fat, smooth(t / 0.45)) : mix(hook.fat, hook.tip, smooth((t - 0.45) / 0.55));
    raw.push({ x: end.x + x - lean * y * squash, y: end.y + y * squash, r, f: mix(1, squash, smooth(turned / 1.6)), ix: -Math.sin(heading) * side * mix(0.8, 1, t), iy: Math.cos(heading) * side * mix(0.8, 1, t) });
  }
  return raw;
}

/** How a sky's clouds are lit and drawn. */
export interface CloudLight {
  /** The side the light comes from, -1 left to 1 right; it always comes from above too. */
  side: number;
  /** How deep the shade goes, 0 to 1. */
  shade: number;
  /** How strong the pencil line is, 0 none to 1. */
  line: number;
  /** How much of its white the haze takes from it, far off over the sea. */
  haze?: number;
}
export const DAY_CLOUD: CloudLight = { side: 0.35, shade: 1, line: 1 };

/** A cloud as light: 0 is clear, 1 its darkest line to 255 its brightest top. */
export function cloudLight(shape: CloudShape, light: CloudLight = DAY_CLOUD, way: WindWay = 1): Bitmap {
  const strokes = shape.strokes.map(dotsOf), all = strokes.flat(), seed = shape.seed ?? 1;
  const x0 = Math.floor(Math.min(...all.map((p) => p.x - p.r))) - 1, y0 = Math.floor(Math.min(...all.map((p) => p.y - p.r))) - 1;
  const w = Math.ceil(Math.max(...all.map((p) => p.x + p.r))) - x0 + 2, h = Math.ceil(Math.max(...all.map((p) => p.y + p.r))) - y0 + 2;
  // what each pixel belongs to: how far to the front it lies, and how the brush stands there
  const depth = new Float32Array(w * h).fill(-1), nx = new Float32Array(w * h), ny = new Float32Array(w * h), inner = new Float32Array(w * h), half = new Float32Array(w * h);
  let base = 0;
  for (const dots of strokes) {
    // the last pass of the stroke over a pixel lies in front: a roll closes over its own beginning
    const best = new Float32Array(w * h).fill(9), last = new Int32Array(w * h).fill(-9), worst = new Float32Array(w * h), who = new Int32Array(w * h).fill(-1);
    dots.forEach((p, k) => {
      for (let j = Math.max(0, Math.floor(p.y - p.r - y0)); j <= Math.min(h - 1, p.y + p.r - y0); j++) for (let i = Math.max(0, Math.floor(p.x - p.r - x0)); i <= Math.min(w - 1, p.x + p.r - x0); i++) {
        const o = j * w + i, q = Math.hypot(x0 + i + 0.5 - p.x, (y0 + j + 0.5 - p.y) / p.f) / p.r;
        if (q > 1) continue;
        if (k - last[o]! > 3 || (worst[o]! - best[o]! > 0.12 && q < worst[o]! - 0.06)) { best[o] = 9; worst[o] = 0; }
        if (q < best[o]!) { best[o] = q; worst[o] = q; who[o] = k; } else worst[o] = Math.max(worst[o]!, q);
        last[o] = k;
      }
    });
    for (let o = 0; o < w * h; o++) if (who[o]! >= 0) {
      const p = dots[who[o]!]!;
      depth[o] = base + who[o]!; half[o] = p.r;
      nx[o] = (x0 + (o % w) + 0.5 - p.x) / p.r; ny[o] = (y0 + Math.floor(o / w) + 0.5 - p.y) / p.r / p.f;
      inner[o] = nx[o]! * p.ix + ny[o]! * p.iy;
    }
    base += dots.length + 400;
  }
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? -1 : depth[y * w + x]!);
  // how near a pixel is to something lying before it: the soft shade a roll throws on what it covers
  const under = new Float32Array(w * h);
  const gap = (o: number): number => Math.max(14, half[o]! * 2.2);
  /** The shade a front throws on what lies behind it, round one pixel of its line. */
  const breathe = (x: number, y: number, reach: number): void => {
    const m = Math.ceil(reach), from = y * w + x;
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
      const q = at(x + i, y + j), far = Math.hypot(i, j) / reach, to = (y + j) * w + x + i;
      if (far < 1 && q >= 0 && Math.abs(q - depth[from]!) < gap(from)) under[to] = Math.max(under[to]!, 1 - smooth(far));
    }
  };
  const edge = new Uint8Array(w * h), rim = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * w + x, d = depth[o]!;
    if (d < 0) continue;
    // a front's own rim, not the fold inside a tight bend
    const near = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const, atRim = (q: number): boolean => Math.hypot(nx[q]!, ny[q]!) > 1 - 1.6 / Math.max(3, half[q]!);
    if (near.some(([i, j]) => at(i, j) < 0)) rim[o] = 1;
    if (near.some(([i, j]) => at(i, j) - d > gap(o) && atRim(j * w + i))) {
      edge[o] = 1;
      breathe(x, y, Math.max(2, Math.min(9, half[o]! * 0.75)));
    }
  }
  const sx = -light.side * way, len = Math.hypot(sx, 1), out = createBitmap(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * w + x;
    if (depth[o]! < 0) continue;
    // the side of the brush turned from the light, a little paler again right at its rim
    const s = (nx[o]! * sx + ny[o]!) / len, big = smooth((half[o]! - 1.5) / 5);
    const away = smooth((s + 0.02) / 0.62) * (1 - 0.5 * smooth((s - 0.7) / 0.3));
    const low = smooth((y / h - 0.35) / 0.65) * 0.22;
    // it never goes deep: the pencil draws the curl, the shade only rounds it
    // and a crescent of it follows the turn along a roll's inner side
    const deep = (0.35 + 0.65 * big) * (0.72 * away + low + 0.3 * under[o]! + 0.62 * smooth((inner[o]! - 0.12) / 0.7));
    let v = 1 - light.shade * 0.68 * (1 - Math.exp(-1.7 * deep));
    v += 0.05 * (noise2((x + seed * 31) / 9, y / 4, 71) - 0.5) * big;
    // the pencil: firm under a cloud, thin and broken along its lit back
    const press = noise2((x + seed * 17) / 7, y / 7, 72), lit = smooth((-s + 0.1) / 0.8);
    if (edge[o]) v = Math.min(v, 1 - light.line * mix(1, 0.66, smooth(press * 1.4 - 0.4)));
    else if (rim[o]) v = Math.min(v, 1 - light.line * mix(1, 0.42, clamp01(lit * 0.7 + (press - 0.45) * 1.1)));
    out.pixels[y * w + (way < 0 ? w - 1 - x : x)] = 1 + Math.round(clamp01(v) * (1 - (light.haze ?? 0)) * 254);
  }
  return out;
}

/** The light laid in a run of colours, dark to light, neighbours mixed by a loose grain. */
export function tintLight(cloud: Bitmap, run: readonly number[]): Bitmap {
  const out = createBitmap(cloud.width, cloud.height);
  for (let y = 0; y < cloud.height; y++) for (let x = 0; x < cloud.width; x++) {
    const v = cloud.pixels[y * cloud.width + x]!;
    if (v) out.pixels[y * cloud.width + x] = run[Math.max(0, Math.min(run.length - 1, Math.round(((v - 1) / 254) * (run.length - 1) + 0.7 * (hash2(x, y, 73) - 0.5))))]!;
  }
  return out;
}

/** A shape made `k` times as large; `flat` squeezes its height besides. A `seed` bends it a little its own way, so one shape gives many clouds, no two alike. */
export function grown(shape: CloudShape, k: number, seed = 0, flat = 1): CloudShape {
  const off = (i: number, n: number, much: number): number => (seed ? (hash2(i * 7 + n, seed, 74) - 0.5) * 2 * much : 0);
  return {
    seed: (shape.seed ?? 1) + seed,
    strokes: shape.strokes.map(({ through, hook }, i) => ({
      through: through.map(([x, y, r], j): Knot => [x * k * (1 + off(i, j, 0.03)), (y + off(i, j + 40, 0.22) * r) * k * flat, Math.max(0.5, r * k * flat * (1 + off(i, j + 20, 0.12)))]),
      ...(hook && { hook: { ...hook, size: hook.size * k * (1 + off(i, 60, 0.1)), fat: hook.fat * k * flat, tip: hook.tip * k * flat * (1 + off(i, 61, 0.12)), turn: hook.turn * (1 + off(i, 62, 0.09)), squash: (hook.squash ?? 0.78) * flat } }),
    })),
  };
}

/** A cloud of a scene's sky: its shape, its left edge and top in fine pixels, and how far off it is (0 near, 1 low over the sea). */
export interface SkyCloud { shape: CloudShape; at: readonly [number, number]; far?: number }

/** A sky's clouds painted, back to front. `run` is the hour's whole run of cloud colours as the palette keeps it, light to dark; `way` the wind's. */
export function paintClouds(sky: readonly SkyCloud[], way: WindWay, run: readonly number[]): { x: number; y: number; bitmap: Bitmap }[] {
  const tones = [...run].reverse();
  return sky.map(({ shape, at, far = 0 }) => ({
    x: at[0], y: at[1],
    bitmap: tintLight(cloudLight(shape, { ...DAY_CLOUD, shade: DAY_CLOUD.shade * (1 - 0.45 * far), line: DAY_CLOUD.line * (1 - 0.2 * far), haze: 0.16 * far }, way), tones),
  }));
}
