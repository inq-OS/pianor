import { createBitmap, type Bitmap } from '../../bitmap.ts';
import { clamp01 } from '../../paint/ease.ts';
import { hash2, noise2 } from '../../paint/noise.ts';
import type { WindWay } from '../../paint/motion.ts';

/**
 * The clouds of Keri (d111), after the skies of The Curse of Monkey Island (1997) and the pencil drawings they were
 * painted over. What those share, and what this file keeps to:
 *
 * - a cloud is drawn as its painter drew it: smooth eggs lying along the wind and long streamers that flow into them. A roll is
 *   an egg with a line in it, never a bent tube;
 * - the line leaves the rim at the notch where the streamer meets the egg, goes on the way the rim was going, and winds once at most
 *   round a smaller egg. It is thin and grey-blue, firm where it starts and gone where it ends;
 * - the shade is airbrushed along those lines and rims, on the side turned from the light, and goes back to white in the open;
 * - a heap has one great egg, smaller ones before and behind it that flow into it, and one thin tail along its foot;
 * - never one tail with one round end, whose outline is a rude shape or a tadpole: a head has billows on its back or a second tail, and a streamer
 *   with no head runs out to a point. Judge every outline filled in black, on its own;
 * - no two curls alike in size, turn or place; some heads have none, only sky in their notch;
 * - big fat ones behind long thin ones; toward the sea small, flat, close together and hazy.
 */

/** A point a streamer goes through: where, and half its thickness there. */
export type Knot = readonly [x: number, y: number, half: number];

/** The pencil line that leaves an egg's rim and winds into it: it goes on where the rim was going, round a smaller egg that touches the rim from inside. */
export interface Curl {
  /** Where on the rim it starts, in degrees: 0 the right end, 90 the foot, 180 the left end, 270 the crown. Left out: at the notch, where the rim meets the rest of its mass. */
  from?: number;
  /** How far it winds, in turns, and which way (against the clock when below 0). */
  turns: number;
  /** The smaller egg's size, as a share of the egg. */
  size: number;
  /** What is left of that size at the line's end. */
  eye?: number;
}
/** An egg: its middle, half its length and half its height, how it tilts (degrees, its right end down), and its curl. */
export interface Egg { egg: readonly [x: number, y: number, rx: number, ry: number]; tilt?: number; curl?: Curl }
export interface Streamer { through: readonly Knot[] }
export type Part = Egg | Streamer;

/**
 * A mass of a cloud: its parts flow into each other with no line between. `melt` is the way (degrees, 90 down, 180 left) it
 * flows into the mass behind it: there it has no rim of its own.
 */
export interface Mass { parts: readonly Part[]; melt?: number }

/** A cloud: masses from the farthest to the nearest. */
export interface CloudShape { masses: readonly Mass[]; seed?: number }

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
export const DAY_CLOUD: CloudLight = { side: 0.5, shade: 0.6, line: 0.85 };

const smooth = (u: number): number => { const t = clamp01(u); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const isEgg = (p: Part): p is Egg => 'egg' in p;
const RAD = Math.PI / 180;

interface Dot { x: number; y: number; r: number }
/** A smooth line through a streamer's knots. */
function dotsOf({ through }: Streamer): Dot[] {
  const out: Dot[] = [], n = through.length, at = (i: number): Knot => through[Math.max(0, Math.min(n - 1, i))]!;
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.7));
    const go = (k: 0 | 1 | 2, t: number): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    for (let j = i === 0 ? 0 : 1; j <= m; j++) out.push({ x: go(0, j / m), y: go(1, j / m), r: Math.max(0.3, go(2, j / m)) });
  }
  return out;
}

/** The curl's line, from the rim in: its points and how hard the pencil presses there. */
function curlOf({ egg: [cx, cy, rx, ry], tilt = 0, curl }: Egg, rest: readonly Field[]): Dot[] {
  if (!curl) return [];
  const { from, turns, size, eye = 0.45 } = curl, all = Math.abs(turns) * 2 * Math.PI, n = Math.ceil((all * size * Math.max(rx, ry)) / 0.4), cos = Math.cos(tilt * RAD), sin = Math.sin(tilt * RAD);
  let a0 = (from ?? 270) * RAD;
  if (from === undefined) for (let i = 0; i < 240; i++) {
    const a = 270 * RAD + Math.sign(turns) * i * RAD, x = rx * Math.cos(a), y = ry * Math.sin(a);
    if (rest.some((f) => f(cx + x * cos - y * sin, cy + x * sin + y * cos)[0] < -0.4)) { a0 = a; break; }
  }
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = a0 + Math.sign(turns) * all * t, r = size * (1 - (1 - eye) * Math.pow(t, 1.4));
    const x = rx * ((1 - size) * Math.cos(a0) + r * Math.cos(a)), y = ry * ((1 - size) * Math.sin(a0) + r * Math.sin(a));
    return { x: cx + x * cos - y * sin, y: cy + x * sin + y * cos, r: 1 - 0.6 * smooth((t - 0.55) / 0.45) };
  });
}

/** How far a point is outside a part (inside when below 0), and half the part's thickness there. */
type Field = (x: number, y: number) => readonly [number, number];
function fieldOf(part: Part): Field {
  if (isEgg(part)) {
    const [cx, cy, rx, ry] = part.egg, cos = Math.cos((part.tilt ?? 0) * RAD), sin = Math.sin((part.tilt ?? 0) * RAD);
    return (x, y) => {
      const u = (x - cx) * cos + (y - cy) * sin, v = -(x - cx) * sin + (y - cy) * cos, k = Math.hypot(u / rx, v / ry), g = Math.hypot(u / (rx * rx), v / (ry * ry));
      return [g < 1e-6 ? -Math.min(rx, ry) : (k * (k - 1)) / g, Math.min(rx, ry)];
    };
  }
  const dots = dotsOf(part);
  return (x, y) => {
    let best = Infinity, half = 1;
    for (const p of dots) { const d = Math.hypot(x - p.x, y - p.y) - p.r; if (d < best) { best = d; half = p.r; } }
    return [best, half];
  };
}

function boxOf(part: Part): [number, number, number, number] {
  if (isEgg(part)) {
    const [x, y, rx, ry] = part.egg, cos = Math.cos((part.tilt ?? 0) * RAD), sin = Math.sin((part.tilt ?? 0) * RAD), wide = Math.hypot(rx * cos, ry * sin), high = Math.hypot(rx * sin, ry * cos);
    return [x - wide, y - high, x + wide, y + high];
  }
  const d = dotsOf(part);
  return [Math.min(...d.map((p) => p.x - p.r)), Math.min(...d.map((p) => p.y - p.r)), Math.max(...d.map((p) => p.x + p.r)), Math.max(...d.map((p) => p.y + p.r))];
}

/** No airbrushed shade goes darker than this, however many meet; only the pencil's line does. */
const DEEPEST = 0.57;

/** A cloud as light: 0 is clear, 1 its darkest line to 255 its brightest top. */
export function cloudLight(shape: CloudShape, light: CloudLight = DAY_CLOUD, way: WindWay = 1): Bitmap {
  const boxes = shape.masses.flatMap((m) => m.parts).map(boxOf), seed = shape.seed ?? 1;
  const x0 = Math.floor(Math.min(...boxes.map((b) => b[0]))) - 1, y0 = Math.floor(Math.min(...boxes.map((b) => b[1]))) - 1;
  const w = Math.ceil(Math.max(...boxes.map((b) => b[2]))) - x0 + 1, h = Math.ceil(Math.max(...boxes.map((b) => b[3]))) - y0 + 1;
  const value = new Float32Array(w * h).fill(-1), far = 99;
  // the way the shade falls
  const s0 = Math.hypot(light.side, 1), sx = (-light.side * way) / s0, sy = 1 / s0;
  for (const { parts: mass, melt } of shape.masses) {
    const mx = melt === undefined ? 0 : Math.cos(melt * RAD), my = melt === undefined ? 0 : Math.sin(melt * RAD);
    const fields = mass.map(fieldOf), dist = new Float32Array(w * h).fill(far), half = new Float32Array(w * h).fill(1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const f of fields) {
      const [d, r] = f(x0 + x + 0.5, y0 + y + 0.5), o = y * w + x;
      if (d < dist[o]!) dist[o] = d;
      if (d < 0) half[o] = Math.max(half[o]!, r * mix(0.35, 1, smooth(-d / (r * 0.6))));
    }
    const at = (x: number, y: number): number => dist[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))]!;
    const grad = (x: number, y: number): [number, number] => [at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)];
    // how much of the mass's rim is gone here, where it flows into what lies behind
    const meltAt = (x: number, y: number): number => { if (melt === undefined) return 0; const [gx, gy] = grad(x, y); return smooth(((gx * mx + gy * my) / (Math.hypot(gx, gy) || 1) - 0.1) / 0.6); };
    // the airbrush along each curl: how near its line is, and the way out of the roll there
    const lineAt = new Float32Array(w * h).fill(far), press = new Float32Array(w * h), side = new Float32Array(w * h), room = new Float32Array(w * h).fill(1), out = new Float32Array(w * h);
    for (const part of mass) {
      if (!isEgg(part) || !part.curl) continue;
      const line = curlOf(part, fields.filter((_, i) => mass[i] !== part)), reach = Math.max(3, Math.min(part.egg[2], part.egg[3]) * 0.6), turn = Math.sign(part.curl.turns);
      line.forEach((p, i) => {
        const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, l = Math.hypot(b.x - a.x, b.y - a.y) || 1, ox = ((b.y - a.y) / l) * turn, oy = (-(b.x - a.x) / l) * turn;
        for (let y = Math.max(0, Math.floor(p.y - reach - y0)); y <= Math.min(h - 1, p.y + reach - y0); y++) for (let x = Math.max(0, Math.floor(p.x - reach - x0)); x <= Math.min(w - 1, p.x + reach - x0); x++) {
          const o = y * w + x, dx = x0 + x + 0.5 - p.x, dy = y0 + y + 0.5 - p.y, d = Math.hypot(dx, dy);
          if (d < lineAt[o]!) { lineAt[o] = d; press[o] = p.r; side[o] = dx * ox + dy * oy; out[o] = ox * sx + oy * sy; room[o] = reach * smooth(0.25 + i / line.length * 2) * mix(1, 0.6, i / line.length); }
        }
      });
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = y * w + x, d = dist[o]!;
      if (d > 0) {
        // what lies behind takes a breath of shade along the front's rim, and the pencil's line
        if (value[o]! >= 0 && d < 7) value[o] = Math.min(value[o]!, Math.max(DEEPEST, value[o]! * (1 - light.shade * 0.3 * (1 - smooth(d / 7)) * (1 - meltAt(x, y)))));
        continue;
      }
      const [gx, gy] = grad(x, y), g = Math.hypot(gx, gy) || 1, wide = Math.max(1.5, half[o]! * 1.15);
      const turned = (gx * sx + gy * sy) / g, inside = clamp01(-d / wide);
      // round the mass's own rim, on the side turned from the light, and paler again right at the edge
      let shade = smooth((turned + 0.35) / 1.2) * (1 - smooth(inside)) * mix(0.62, 1, smooth(-d / Math.min(4, wide)));
      if (lineAt[o]! < room[o]!) {
        const near = 1 - smooth(lineAt[o]! / room[o]!);
        // outside a curl's line the roll goes under it; inside, it is the next turn's own rim
        shade += side[o]! > 0 ? near * mix(0.55, 1, smooth((-out[o]! + 0.6) / 1.4)) * 0.85 : near * smooth((out[o]! + 0.25) / 1.1) * 0.8;
      }
      let v = Math.max(DEEPEST, 1 - light.shade * (1 - Math.exp(-1.5 * shade)));
      const hand = noise2((x + seed * 17) / 11, y / 11, 72), lit = smooth((0.25 - turned) / 1);
      const rim = clamp01(1 + d) * mix(1, 0.62, clamp01(lit * 0.8 + (hand - 0.5) * 1.1)), curl = clamp01(1.1 - lineAt[o]!) * press[o]! * mix(0.7, 1, hand);
      v *= 1 - 0.62 * light.line * Math.max(rim, curl);
      const gone = value[o]! >= 0 ? meltAt(x, y) : 0;
      if (gone > 0) { const soft = mix(1, smooth(inside / 0.8), gone); v = mix(value[o]!, v / (1 - 0.62 * light.line * Math.max(rim, curl)) * (1 - 0.62 * light.line * Math.max(rim * (1 - gone), curl)), soft); }
      value[o] = v;
    }
  }
  const out = createBitmap(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = value[y * w + x]!;
    if (v >= 0) out.pixels[y * w + (way < 0 ? w - 1 - x : x)] = 1 + Math.round(clamp01((v - 0.3) / 0.7) * (1 - (light.haze ?? 0)) * 254);
  }
  return out;
}

/** The light laid in a run of colours, dark to light, neighbours mixed by a loose grain. */
export function tintLight(cloud: Bitmap, run: readonly number[]): Bitmap {
  const out = createBitmap(cloud.width, cloud.height);
  for (let y = 0; y < cloud.height; y++) for (let x = 0; x < cloud.width; x++) {
    const v = cloud.pixels[y * cloud.width + x]!;
    if (v) out.pixels[y * cloud.width + x] = run[Math.max(0, Math.min(run.length - 1, Math.round(((v - 1) / 254) * (run.length - 1) + 0.5 * (hash2(x, y, 73) - 0.5))))]!;
  }
  return out;
}

/** A shape made `k` times as large; `flat` squeezes its height besides. A `seed` bends it a little its own way, so one shape gives many clouds, no two alike. */
export function grown(shape: CloudShape, k: number, seed = 0, flat = 1): CloudShape {
  let n = 0;
  const off = (much: number): number => (seed ? (hash2(++n, seed, 74) - 0.5) * 2 * much : 0);
  return {
    seed: (shape.seed ?? 1) + seed,
    masses: shape.masses.map(({ parts, ...rest }) => ({ ...rest, parts: parts.map((part): Part => {
      if (!isEgg(part)) return { through: part.through.map(([x, y, r]): Knot => [x * k, (y + off(0.12) * r) * k * flat, r * k * flat * (1 + off(0.08))]) };
      const [x, y, rx, ry] = part.egg;
      return { ...part, egg: [x * k, y * k * flat, rx * k * (1 + off(0.05)), ry * k * flat * (1 + off(0.05))], ...(part.curl && { curl: { ...part.curl, turns: part.curl.turns * (1 + off(0.08)) } }) };
    }) })),
  };
}

/** A cloud of a scene's sky: its shape, its left edge and top in fine pixels, and how far off it is (0 near, 1 low over the sea). */
export interface SkyCloud { shape: CloudShape; at: readonly [number, number]; far?: number }

/** A sky's clouds painted, back to front. `run` is the hour's whole run of cloud colours as the palette keeps it, light to dark; `way` the wind's. */
export function paintClouds(sky: readonly SkyCloud[], way: WindWay, run: readonly number[]): { x: number; y: number; bitmap: Bitmap }[] {
  const tones = [...run].reverse();
  return sky.map(({ shape, at, far = 0 }) => ({
    x: at[0], y: at[1],
    bitmap: tintLight(cloudLight(shape, { ...DAY_CLOUD, shade: DAY_CLOUD.shade * (1 - 0.4 * far), line: DAY_CLOUD.line * (1 - 0.25 * far), haze: 0.14 * far }, way), tones),
  }));
}
