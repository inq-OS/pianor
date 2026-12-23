import { hash2, noise2 } from '../paint/noise.ts';

/**
 * A living fire in a pan of any size, blown by the wind. The fire is made as a real one is: each tongue is the trail of
 * hot gas that left one place in the bowl, a moment ago at its root and longest ago at its tip. The gas rises, the wind
 * leans it, the bowl's own eddy carries it round, and small whirls rise with it and roll it up, so a curl grows, turns
 * and tears off by itself. Every tongue is laid as one full brush stroke that ends in a point, in flat bands, with a
 * soft seam where it lies on itself: the manner of the clouds (`curlCloud.ts`). Lengths are in the pan's half width,
 * so one look serves a small pan and a great one; a great pan has more tongues, and burns slower. The wind is a number
 * from -1 (hard to the left) over 0 (still) to 1 (hard to the right) that may change at any time: every bit of gas
 * remembers the winds it rose through, so a turn of the wind climbs the fire from its root. Pure, from the time and a
 * seed (d156, d314).
 */

/** How a fire looks and moves. */
export interface FireLook {
  /** How high it burns, in the pan's half width. */
  tall: number;
  /** How thick a tongue is at its fattest, in the pan's half width. */
  fat: number;
  /** How many tongues stand in a small pan. */
  tongues: number;
  /** How far the wind carries a tongue on its way up, in the pan's half width. */
  wind: number;
  /** How strongly the bowl turns the fire round: 0 not at all, 1 a full wrap back over the pan. */
  wrap: number;
  /** How many turns a curl rolls up. */
  curl: number;
  /** How big the curls are, in the pan's half width. */
  roll: number;
  /** How torn the fire is: 0 whole tongues, 1 mostly loose pieces. */
  torn: number;
  /** How fast it moves. */
  speed: number;
  /** How many colours it is laid in, 2 to 5. */
  bands: number;
  /** How much of it is white hot. */
  heat: number;
  /** How many sparks leave it. */
  sparks: number;
  /** How far the tongues slide about along the bowl, 0 to 1: it keeps the fire busy and leaves its shape alone. */
  busy: number;
}

/** The firepans' own look, tuned with the maintainer: the fire runs round the bowl and curls back over it. */
export const FIREPAN_LOOK: FireLook = { tall: 1.9, fat: 0.52, tongues: 6, wind: 0.7, wrap: 1, curl: 1.4, roll: 0.4, torn: 0.35, speed: 0.65, bands: 5, heat: 0.4, sparks: 28, busy: 0.6 };

/** The wind at a moment (seconds): -1 hard to the left, 0 still, 1 hard to the right. */
export type Breeze = (seconds: number) => number;

/** A wind that leans to `lean` (-1 to 1) and swings about it: `swing` 0 holds steady, 1 goes from side to side. */
export function breeze(lean: number, swing: number, seed = 0): Breeze {
  return (t) => {
    const slow = noise2(t / 3.4, 3, seed + 70) * 0.75 + noise2(t / 1.5, 4, seed + 71) * 0.25;
    return Math.max(-1, Math.min(1, lean * (1 - 0.45 * swing) + swing * 3 * (slow - 0.5)));
  };
}

/** A pan by its picture: the half width of its mouth in pixels. Its middle is the grid's own. */
export interface FireGrid {
  w: number;
  h: number;
  /** The mouth's middle and row on the grid. */
  cx: number;
  rim: number;
  half: number;
}

/** The half width of the pan the speed and the number of tongues are given for. */
const SMALL = 13;
/** How often a whirl leaves one place, in lives of the gas. */
const SHED = 0.62;
/** Moments a tongue is followed through, root to tip. */
const STEPS = 34;
/** How long a whirl turns, in lives of the gas; it is followed for one life more, as gas that met it is still burning. */
const SPIN = 1.1;
/** Moments of the past the air is known for. */
const PAST = Math.ceil(STEPS * (SPIN + 1)) + 2;

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number): number => { const u = clamp01(v); return u * u * (3 - 2 * u); };

/** A grid with room for the fire of a pan `half` wide each way. */
export function fireGrid(half: number): FireGrid {
  const w = Math.ceil(half * 6.4), h = Math.ceil(half * 4.6);
  return { w, h, cx: Math.floor(w / 2), rim: h - 1, half };
}

/** A whirl rising with the fire: where it is at each moment of the past (0 now), and how hard it turns there. */
interface Whirl { x: Float64Array; y: Float64Array; turn: Float64Array; core: number; from: number }

/** The air over the pan for one moment and everything that led to it. */
class Air {
  readonly whirls: Whirl[] = [];
  readonly dt: number;
  /** How fast the gas goes on its way, in half widths a second. */
  readonly pace: number;
  /** The wind and its gust at each moment of the past. */
  private readonly blows = new Float64Array(PAST + 1);
  private readonly gusts = new Float64Array(PAST + 1);
  constructor(readonly look: FireLook, readonly now: number, readonly life: number, readonly wind: Breeze, readonly seed: number) {
    this.dt = life / STEPS;
    for (let k = 0; k < this.gusts.length; k++) {
      this.gusts[k] = 0.7 + 0.6 * noise2((now - k * this.dt) / (life * 1.7), 1, seed + 20);
      this.blows[k] = wind(now - k * this.dt);
    }
    this.pace = (Math.hypot(look.tall, look.wind) * (1 - look.wrap) + 2.1 * look.tall * look.wrap) / life;
    // big whirls stand further apart, so that they never tear at one another
    const lanes = Math.max(2, Math.min(6, Math.round(1.4 / look.roll))), every = life * SHED;
    for (let j = 0; j < lanes; j++) for (let k = 0; k <= (SPIN + 1) / SHED; k++) {
      const beat = now / every + (j * 0.618) % 1, n = Math.floor(beat) - k, born = (n - ((j * 0.618) % 1)) * every;
      if (now - born > life * (SPIN + 1)) continue;
      // they roll back against the wind; in still air now one way and now the other
      const blow = wind(born), back = hash2(n, j, seed + 5) < 0.5 + 1.4 * blow ? 1 : -1;
      const at = (j + 0.5) / lanes + 0.12 * (hash2(n, j, seed + 7) - 0.5);
      this.whirls.push(this.follow(mouth(at) - back * look.roll * 0.62, at, born, back * (0.75 + 0.5 * hash2(n, j, seed + 6))));
    }
  }

  /** The wind `k` moments ago. */
  blowAt(k: number): number {
    return this.blows[k]!;
  }

  /**
   * The air without the whirls at a place, `k` moments ago: the rise, the wind above the rim, and the bowl's eddy. What
   * left the bowl at `from` (0 its left end, 1 its right) rides its own circle of the eddy, the downwind end the widest.
   */
  base(x: number, y: number, k: number, from: number): [number, number] {
    const { look, life } = this, t = (this.now - k * this.dt) / life;
    const at = Math.max(0, Math.min(this.gusts.length - 1, Math.round(k))), gust = this.gusts[at]!, blow = this.blows[at]!;
    const open = ease((y + 0.15) / 1.1);
    const sway = 0.6 * Math.sin(y * 2.3 - t * 6.1 + x * 0.8 + this.seed) + 0.4 * Math.sin(y * 3.9 - t * 9.7 + x * 1.7 + this.seed * 2.3);
    // the fire draws in over the pan, as every fire does
    let vx = (look.wind * blow * gust * open * 1.5 + sway * 0.6 * ease(y / 0.8) - 0.45 * x * ease(y) * (1 - clamp01(look.wind * Math.abs(blow)))) / life;
    let vy = (look.tall * (0.75 + 0.5 * ease(1 - y / look.tall))) / life;
    const wrap = look.wrap * blow, hold = Math.abs(wrap);
    if (hold > 0) {
      // the bowl's eddy: along the bottom with the wind, up the far side, back over the top
      const ring = 0.71 + 0.58 * (from - 0.5) * blow, full = 0.46 * look.tall, r0 = full * ring;
      const dx = x - blow * (0.1 + 0.12 * (1 - ring)), dy = y - full * 0.94, r = Math.hypot(dx, dy) + 1e-6;
      const round = (wrap * TAU * 0.74 * Math.min(r, (r0 * r0) / r) * gust) / life, keep = 1 - 0.92 * hold;
      // it holds the gas on its circle, winding slowly in
      const pull = (hold * (r0 * 0.94 - r) * 1.6) / life;
      vx = vx * keep - (dy / r) * round + (dx / r) * pull;
      vy = vy * keep + (dx / r) * round + (dy / r) * pull;
    }
    return [vx, vy];
  }

  private follow(x0: number, from: number, born: number, way: number): Whirl {
    const { dt, now, life, look } = this;
    const first = Math.min(PAST - 1, Math.floor((now - born) / dt));
    const w: Whirl = { x: new Float64Array(PAST), y: new Float64Array(PAST), turn: new Float64Array(PAST), core: look.roll * 0.55, from: first };
    let x = x0, y = 0.1, t = born;
    for (let k = first; k >= 0; k--) {
      const next = now - k * dt, step = next - t, [vx, vy] = this.base(x, y, k + 0.5, from);
      x += vx * step; y += vy * step; t = next;
      const age = (now - k * dt - born) / life;
      w.x[k] = x; w.y[k] = y;
      w.turn[k] = (way * look.curl * TAU * 1.5 * ease(age / 0.3) * (1 - ease((age - SPIN + 0.3) / 0.3))) / life;
    }
    return w;
  }

  /** The air at a place, `k` moments ago. */
  at(x: number, y: number, k: number, from: number): [number, number] {
    const [vx, vy] = this.base(x, y, k, from);
    let wx = 0, wy = 0;
    // `k` may fall between two moments
    const k0 = Math.floor(k), k1 = Math.ceil(k);
    for (const w of this.whirls) {
      if (k1 > w.from || !w.turn[k1]) continue;
      const dx = x - (w.x[k0]! + w.x[k1]!) / 2, dy = y - (w.y[k0]! + w.y[k1]!) / 2, r2 = (dx * dx + dy * dy) / (w.core * w.core);
      if (r2 > 10) continue;
      // turns as one piece in its heart and dies off outside it
      const a = ((w.turn[k0]! + w.turn[k1]!) / 2) * Math.exp(-r2 * 0.5);
      wx -= dy * a; wy += dx * a;
    }
    // a whirl may bend the gas on its way, never run off with it: without this a big one tears the fire to rags
    const most = this.pace * (0.95 - 0.68 * this.look.wrap), hold = most / Math.hypot(most, wx, wy);
    return [vx + wx * hold, vy + wy * hold];
  }
}

/** A place along the mouth, 0 its left end to 1 its right, in half widths from the middle. */
const mouth = (at: number): number => (at - 0.5) * 1.56;

/** Where the tongues stand at a moment: they close up, spread and slide along the bowl, and come and go at its two ends. */
function stand(look: FireLook, count: number, beat: number, seed: number): { n: number; slide: number } {
  const to = (pace: number, k: number): number => 2 * (noise2(beat * pace, k, seed + 80) - 0.5);
  return { n: Math.max(1, count * (1 + 0.5 * look.busy * to(0.75, 1))), slide: 1.6 * look.busy * to(0.55, 2) };
}

/** A spark at a moment: its place on the grid, how far it came since a moment ago, and its colour in the fire's run (1 to 6). */
export interface Spark { x: number; y: number; dx: number; dy: number; tone: number }

/** The fire at a moment: for each pixel of its grid 0 clear or 1 to 6, the fire's run (`EMBER` in `keriPalette.ts`), dark to light; and the sparks that fly over it, back to front. */
export interface Fire { tones: Uint8Array; sparks: Spark[] }

/** The fire over a pan at `t` ms. `wind` is asked for the last few seconds' wind. */
export function windFireAt(t: number, grid: FireGrid, look: FireLook, wind: Breeze, seed = 0): Fire {
  const { w, h, half } = grid;
  const big = Math.sqrt(half / SMALL);
  const life = (0.95 * big) / look.speed, now = t / 1000 + 100;
  const count = Math.max(1, look.tongues * (1 + 0.55 * (big - 1)));
  const air = new Air(look, now, life, (s) => wind(s - 100), seed);
  const hot = new Float32Array(w * h), own = new Float32Array(w * h);
  // the middle tongues behind and the outer ones before them, so that the fire is the same whichever way the wind goes
  const middle = (count - 1) / 2, order: number[] = [];
  for (let j = -3; j < count + 3; j++) order.push(j);
  order.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  for (const j of order) {
    own.fill(0);
    if (!tongue(own, grid, air, j, count)) continue;
    // one tongue over the last, its rim a soft seam on what lies behind it
    for (let i = 0; i < own.length; i++) if (own[i]) hot[i] = Math.max(own[i]!, hot[i]! - 0.34);
  }
  bed(hot, grid, now / life);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) if (hot[i]! > 0) out[i] = toneOf(hot[i]!, look);
  return { tones: out, sparks: sparks(out, grid, air) };
}

/** The colour of a heat: the flat bands. */
function toneOf(v: number, look: FireLook): number {
  const u = clamp01(v * (0.7 + 0.5 * look.heat));
  const n = Math.round(look.bands), k = Math.min(n - 1, Math.floor(u * n));
  return n >= 5 ? k + 2 : n === 4 ? k + 3 : n === 3 ? [3, 4, 6][k]! : [3, 5][k]!;
}

/** Follows the gas of one tongue and lays it down; false when it stands outside the bowl. */
function tongue(hot: Float32Array, grid: FireGrid, air: Air, j: number, count: number): boolean {
  const { look, dt, now, life, seed } = air;
  const xs = new Float64Array(STEPS + 1), ys = new Float64Array(STEPS + 1), rs = new Float64Array(STEPS + 1), hs = new Float64Array(STEPS + 1);
  const long = (0.92 + 0.3 * hash2(j, 8, seed)) * (0.75 + 0.45 * noise2(now / (life * 0.9), j * 5.3, seed + 30));
  let any = false, out = false;
  for (let a = 0; a <= STEPS; a++) {
    // the gas that left the bowl `a` moments ago, from where the tongue stood then, carried up to now
    const born = now - a * dt, { n, slide } = stand(look, count, born / life, seed);
    const from = 0.5 + (j + 0.5 + slide - count / 2) / n, here = ease(from / 0.16) * ease((1 - from) / 0.16);
    if (here <= 0) continue;
    any = true;
    const mid = 1 - Math.abs(mouth(from)) * 0.35;
    // the tongue at the downwind end is the great one that wraps the rest
    const u = a / STEPS / (long * mid * (1 + 0.9 * (from - 0.5) * air.blowAt(a)));
    // burnt out: nothing further up is seen, so its way is not worked out
    if (out) continue;
    out = u >= 1;
    let x = mouth(from) + 0.1 * (noise2(born / (life * 0.4), j, seed + 31) - 0.5), y = -0.12;
    for (let k = a; k > 0; k--) {
      const [ax, ay] = air.at(x, y, k, from), [bx, by] = air.at(x + (ax * dt) / 2, y + (ay * dt) / 2, k - 0.5, from);
      x += ((ax + bx) / 2) * dt; y += ((ay + by) / 2) * dt;
    }
    // what leaves the bowl comes in puffs; between two the tongue thins, and tears
    const puff = noise2(born / (life * 0.3), j * 3.7, seed + 32);
    const thin = 1 - look.torn * ease((0.62 - puff) / 0.3) * ease((u - 0.25) / 0.3);
    rs[a] = u >= 1 ? 0 : here * look.fat * mid * (0.62 + 0.38 * ease(u / 0.28)) * Math.pow(1 - u, 1.05) * thin;
    hs[a] = 1.08 - 0.7 * u;
    // it leaves through the mouth, never through the pan's side
    const room = Math.max(0, 0.97 - rs[a]!) + 3 * ease(y / 0.9);
    xs[a] = Math.max(-room, Math.min(room, x)); ys[a] = y;
  }
  if (!any) return false;
  // where the air pulls a tongue apart it thins, and at last parts
  const whole = (air.pace * life * 1.25) / STEPS;
  for (let a = STEPS; a > 0; a--) rs[a]! *= 1 - ease((Math.hypot(xs[a]! - xs[a - 1]!, ys[a]! - ys[a - 1]!) / whole - 1.9) / 2);
  for (let a = 0; a < STEPS; a++) {
    if (rs[a]! <= 0 || rs[a + 1]! <= 0) continue;
    const len = Math.hypot(xs[a + 1]! - xs[a]!, ys[a + 1]! - ys[a]!) * grid.half, n = Math.max(1, Math.ceil(len / 0.6));
    for (let q = 0; q < n; q++) {
      const f = q / n, mix = (v: Float64Array) => v[a]! + (v[a + 1]! - v[a]!) * f;
      stamp(hot, grid, bend(xs, a, f), bend(ys, a, f), mix(rs), mix(hs));
    }
  }
  return true;
}

/** A smooth line through the points of `v`, `f` of the way from point `a` to the next. */
function bend(v: Float64Array, a: number, f: number): number {
  const p0 = v[Math.max(0, a - 1)]!, p1 = v[a]!, p2 = v[a + 1]!, p3 = v[Math.min(v.length - 1, a + 2)]!;
  return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
}

/** One touch of the brush, hottest along its middle, so that strokes lying side by side keep a seam between them. */
function stamp(hot: Float32Array, grid: FireGrid, x: number, y: number, r: number, heat: number): void {
  const px = grid.cx + 0.5 + x * grid.half, py = grid.rim - y * grid.half, pr = r * grid.half;
  if (pr < 0.55) return;
  for (let j = Math.max(0, Math.floor(py - pr)); j <= Math.min(grid.rim - 1, Math.ceil(py + pr)); j++) for (let i = Math.max(0, Math.floor(px - pr)); i <= Math.min(grid.w - 1, Math.ceil(px + pr)); i++) {
    const d2 = ((i + 0.5 - px) ** 2 + (j + 0.5 - py) ** 2) / (pr * pr);
    if (d2 > 1) continue;
    const v = heat * (1 - 0.78 * d2), at = j * grid.w + i;
    if (v > hot[at]!) hot[at] = Math.max(0.01, v);
  }
}

/** The bed: the bowl is full of fire, low licks along its mouth. */
function bed(hot: Float32Array, grid: FireGrid, beat: number): void {
  const { half, cx, rim, w } = grid;
  for (let x = -half + 1; x <= half - 1; x++) {
    const u = x / half, lick = noise2((x / half) * 5, beat * 1.9, 40);
    const tall = half * 0.3 * (1 - u * u * 0.8) * (0.25 + lick);
    for (let k = 0; k < tall; k++) {
      const at = (rim - 1 - k) * w + cx + x;
      hot[at] = Math.max(hot[at]!, 0.8 - (0.6 * k) / tall);
    }
  }
}

/**
 * Sparks are thrown out of the bowl in bursts and dance up on the fire's own whirls, then slip out of them and drift off
 * with the wind. A young one is fast, pale and draws a short tail; an old one is a single dark pixel that winks out.
 */
function sparks(tones: Uint8Array, grid: FireGrid, air: Air): Spark[] {
  const { look, now, life, dt, seed } = air, { half } = grid, found: Spark[] = [];
  const count = Math.round(look.sparks * Math.sqrt(half / SMALL));
  for (let k = 0; k < count; k++) {
    // sparks that share a beat leave together: a burst, then a pause
    const span = life * (1.3 + 0.7 * hash2(k, 1, seed + 50)), beat = Math.floor(3 * hash2(k, 4, seed + 50)) / 3 + 0.07 * hash2(k, 2, seed + 50);
    const v = now / span + beat, n = Math.floor(v), age = v - n;
    if (hash2(k, n, seed + 54) < 0.3) continue;
    const from = 0.12 + 0.76 * hash2(k, n, seed + 51), lively = 0.7 + 0.6 * hash2(k, n, seed + 52);
    const steps = Math.max(1, Math.ceil((age * span) / (2 * dt))), step = (age * span) / steps;
    let x = mouth(from) * 0.85, y = 0.1, lx = x, ly = y;
    for (let q = 0; q < steps; q++) {
      const back = ((steps - q) * step) / dt, free = ease((((q + 0.5) / steps) * age - 0.14) / 0.3);
      const [ax, ay] = air.at(x, y, Math.min(PAST - 2, back), from), blow = air.blowAt(Math.min(PAST - 2, Math.floor(back)));
      lx = x; ly = y;
      // out of the fire it only rises, drifts and wavers
      x += (ax * (1 - free) + (free * (blow * (0.5 + look.wind) + 0.7 * Math.sin(age * span * 3 + k * 2.4 + q * step * 2))) / life) * step * lively;
      y += (ay * (1 - free) + (free * look.tall * 0.75) / life) * step * lively;
    }
    // it cools from pale to dark, and an old one glints now and then
    const glint = age > 0.45 && hash2(k, Math.floor(now * 9), seed + 53) > 0.82 ? 1 : 0;
    if (age > 0.75 && hash2(k, Math.floor(now * 12), seed + 55) < (age - 0.75) * 3) continue;
    const tone = Math.max(2, Math.min(6, Math.round(6.2 - 4.3 * age) + glint));
    // one that flies before the flame is not seen against it
    const col = Math.floor(grid.cx + 0.5 + x * half), row = Math.floor(grid.rim - y * half);
    if (col >= 0 && col < grid.w && row >= 0 && row < grid.h && tones[row * grid.w + col]) continue;
    const near = Math.min(1, (0.045 / step) * (1 - ease(age / 0.6)));
    found.push({ x: grid.cx + 0.5 + x * half, y: grid.rim - y * half, dx: (x - lx) * half * near, dy: -(y - ly) * half * near, tone });
  }
  return found;
}

/** Lays the sparks down through `put`, each with its tail, a step cooler. */
export function laySparks(found: readonly Spark[], rim: number, put: (x: number, y: number, tone: number) => void): void {
  for (const { x, y, dx, dy, tone } of found) {
    if (y >= rim) continue;
    const n = Math.min(4, Math.round(Math.hypot(dx, dy)));
    for (let q = n; q >= 0; q--) put(Math.floor(x - (n ? (dx * q) / n : 0)), Math.floor(y - (n ? (dy * q) / n : 0)), Math.max(2, tone - q));
  }
}
