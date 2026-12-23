import { hash2, noise2 } from '../paint/noise.ts';

/**
 * A living fire in a pan of any size, blown by the wind. The fire is made as a real one is: each tongue is the trail of
 * hot gas that left one place in the bowl, a moment ago at its root and longest ago at its tip. The gas rises, the wind
 * leans it, the bowl's own eddy carries it round, and small whirls rise with it and roll it up, so a curl grows, turns
 * and tears off by itself. Every tongue is laid as one full brush stroke that ends in a point, in flat bands, with a
 * soft seam where it lies on itself: the manner of the clouds (`curlCloud.ts`). Lengths are in the pan's half width,
 * so one look serves a small pan and a great one; a great pan has more tongues, and burns slower. Pure, from the time
 * and a seed (d156, d314).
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
/** Moments a tongue is followed through, root to tip. */
const STEPS = 44;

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
  /** The wind's gust and the sway's beat at each moment of the past. */
  private readonly gusts = new Float64Array(STEPS + 9);
  constructor(readonly look: FireLook, readonly now: number, readonly life: number, readonly seed: number, tongues: number) {
    this.dt = life / STEPS;
    for (let k = 0; k < this.gusts.length; k++) this.gusts[k] = 0.55 + 0.9 * noise2((now - k * this.dt) / (life * 1.7), 1, seed + 20);
    const every = life * 0.62;
    for (let j = 0; j < tongues; j++) for (let k = 0; k < 3; k++) {
      // each tongue sheds a whirl in turn, now on its one side and now on the other; a wrapped fire's all turn with the wrap
      const beat = now / every + hash2(j, 3, seed), n = Math.floor(beat) - k, born = (n - hash2(j, 3, seed)) * every;
      if (now - born > life * 1.1) continue;
      const back = look.wrap > 0.3 || hash2(n, j, seed + 5) < 0.5 + 0.35 * Math.min(1, look.wind) ? 1 : -1;
      this.whirls.push(this.follow(rootAt(j, tongues, seed) - back * look.roll * 0.62, born, back * (0.75 + 0.5 * hash2(n, j, seed + 6)), ringOf(j, tongues)));
    }
  }

  /**
   * The air without the whirls at a place, `k` moments ago: the rise, the wind above the rim, and the bowl's eddy, on
   * the circle `ring` (1 the outermost) of it.
   */
  base(x: number, y: number, k: number, ring: number): [number, number] {
    const { look, life } = this, t = (this.now - k * this.dt) / life;
    const gust = this.gusts[Math.max(0, Math.min(this.gusts.length - 1, Math.round(k)))]!;
    const open = ease((y + 0.15) / 1.1);
    const sway = 0.6 * Math.sin(y * 2.3 - t * 6.1 + x * 0.8 + this.seed) + 0.4 * Math.sin(y * 3.9 - t * 9.7 + x * 1.7 + this.seed * 2.3);
    // the fire draws in over the pan, as every fire does
    let vx = (look.wind * gust * open * 1.5 + sway * 0.6 * ease(y / 0.8) - 0.45 * x * ease(y) * (1 - clamp01(look.wind))) / life;
    let vy = (look.tall * (0.75 + 0.5 * ease(1 - y / look.tall))) / life;
    if (look.wrap > 0) {
      // the bowl's eddy: along the bottom with the wind, up the far side, back over the top
      const full = 0.46 * look.tall, r0 = full * ring, dx = x - 0.1 - 0.12 * (1 - ring), dy = y - full * 0.94, r = Math.hypot(dx, dy) + 1e-6;
      const round = (look.wrap * TAU * 0.74 * Math.min(r, (r0 * r0) / r) * gust) / life, keep = 1 - 0.92 * look.wrap;
      // it holds the gas on its circle, winding slowly in
      const pull = (look.wrap * (r0 * 0.94 - r) * 1.6) / life;
      vx = vx * keep - (dy / r) * round + (dx / r) * pull;
      vy = vy * keep + (dx / r) * round + (dy / r) * pull;
    }
    return [vx, vy];
  }

  private follow(x0: number, born: number, way: number, ring: number): Whirl {
    const { dt, now, life, look } = this;
    const first = Math.min(STEPS + 6, Math.floor((now - born) / dt));
    const w: Whirl = { x: new Float64Array(STEPS + 8), y: new Float64Array(STEPS + 8), turn: new Float64Array(STEPS + 8), core: look.roll * 0.55, from: first };
    let x = x0, y = 0.1, t = born;
    for (let k = first; k >= 0; k--) {
      const next = now - k * dt, step = next - t, [vx, vy] = this.base(x, y, k + 0.5, ring);
      x += vx * step; y += vy * step; t = next;
      const age = (now - k * dt - born) / life;
      w.x[k] = x; w.y[k] = y;
      w.turn[k] = (way * look.curl * TAU * 1.5 * ease(age / 0.3) * (1 - ease((age - 0.8) / 0.3))) / life;
    }
    return w;
  }

  /** The air at a place, `k` moments ago. */
  at(x: number, y: number, k: number, ring: number): [number, number] {
    let [vx, vy] = this.base(x, y, k, ring);
    // `k` may fall between two moments
    const k0 = Math.floor(k), k1 = Math.ceil(k);
    for (const w of this.whirls) {
      if (k1 > w.from) continue;
      const dx = x - (w.x[k0]! + w.x[k1]!) / 2, dy = y - (w.y[k0]! + w.y[k1]!) / 2, r2 = (dx * dx + dy * dy) / (w.core * w.core);
      if (r2 > 10) continue;
      // turns as one piece in its heart and dies off outside it
      const a = ((w.turn[k0]! + w.turn[k1]!) / 2) * Math.exp(-r2 * 0.5);
      vx -= dy * a; vy += dx * a;
    }
    return [vx, vy];
  }
}

/** Where along the mouth tongue `j` of `n` stands, -1 to 1. */
function rootAt(j: number, n: number, seed: number): number {
  return n === 1 ? 0 : -0.72 + (1.44 * j) / (n - 1) + 0.12 * (hash2(j, 1, seed) - 0.5);
}

/** Which circle of the bowl's eddy tongue `j` of `n` rides, 1 the outermost. */
function ringOf(j: number, n: number): number {
  return n === 1 ? 1 : 0.42 + (0.58 * j) / (n - 1);
}

/** The fire over a pan at `t` ms: for each pixel of `grid` 0 clear or 1 to 6, the fire's run (`EMBER` in `keriPalette.ts`), dark to light. `way` is where the wind blows. */
export function windFireAt(t: number, grid: FireGrid, look: FireLook, way: 1 | -1 = 1, seed = 0): Uint8Array {
  const { w, h, half } = grid;
  const big = Math.sqrt(half / SMALL);
  const life = (0.95 * big) / look.speed, now = t / 1000 + 100;
  const count = Math.max(1, Math.round(look.tongues * (1 + 0.55 * (big - 1))));
  const air = new Air(look, now, life, seed, count);
  const hot = new Float32Array(w * h), own = new Float32Array(w * h);
  for (let j = 0; j < count; j++) {
    // one tongue over the last, its rim a soft seam on what lies behind it
    own.fill(0);
    tongue(own, grid, air, j, count, way);
    for (let i = 0; i < own.length; i++) if (own[i]) hot[i] = Math.max(own[i]!, hot[i]! - 0.34);
  }
  bed(hot, grid, look, now / life, way);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) if (hot[i]! > 0) out[i] = toneOf(hot[i]!, look);
  sparks(out, grid, air, way);
  return out;
}

/** The colour of a heat: the flat bands. */
function toneOf(v: number, look: FireLook): number {
  const u = clamp01(v * (0.7 + 0.5 * look.heat));
  const n = Math.round(look.bands), k = Math.min(n - 1, Math.floor(u * n));
  return n >= 5 ? k + 2 : n === 4 ? k + 3 : n === 3 ? [3, 4, 6][k]! : [3, 5][k]!;
}

/** Follows the gas of one tongue and lays it down. */
function tongue(hot: Float32Array, grid: FireGrid, air: Air, j: number, count: number, way: 1 | -1): void {
  const { look, dt, now, life, seed } = air;
  const root = rootAt(j, count, seed), ring = ringOf(j, count), mid = 1 - Math.abs(root) * 0.35;
  const xs = new Float64Array(STEPS + 1), ys = new Float64Array(STEPS + 1), rs = new Float64Array(STEPS + 1), hs = new Float64Array(STEPS + 1);
  const long = mid * (0.78 + 0.34 * hash2(j, 8, seed)) * (0.75 + 0.45 * noise2(now / (life * 0.9), j * 5.3, seed + 30));
  for (let a = 0; a <= STEPS; a++) {
    // the gas that left the bowl `a` moments ago, carried up to now
    const born = now - a * dt;
    let x = root + 0.1 * (noise2(born / (life * 0.4), j, seed + 31) - 0.5), y = -0.12;
    for (let k = a; k > 0; k--) {
      const [ax, ay] = air.at(x, y, k, ring), [bx, by] = air.at(x + (ax * dt) / 2, y + (ay * dt) / 2, k - 0.5, ring);
      x += ((ax + bx) / 2) * dt; y += ((ay + by) / 2) * dt;
    }
    xs[a] = x; ys[a] = y;
    const u = a / STEPS / long;
    // what leaves the bowl comes in puffs; between two the tongue thins, and tears
    const puff = noise2(born / (life * 0.3), j * 3.7, seed + 32);
    const thin = 1 - look.torn * ease((0.62 - puff) / 0.3) * ease((u - 0.25) / 0.3);
    rs[a] = u >= 1 ? 0 : look.fat * mid * (0.62 + 0.38 * ease(u / 0.28)) * Math.pow(1 - u, 0.6) * thin;
    hs[a] = 1.08 - 0.7 * u;
  }
  // where the air pulls a tongue apart it thins, and at last parts
  const whole = ((Math.hypot(look.tall, look.wind) * 1.25 * (1 - look.wrap) + 2.6 * look.tall * look.wrap)) / STEPS;
  for (let a = STEPS; a > 0; a--) rs[a]! *= 1 - ease((Math.hypot(xs[a]! - xs[a - 1]!, ys[a]! - ys[a - 1]!) / whole - 1.9) / 2);
  for (let a = 0; a < STEPS; a++) {
    if (rs[a]! <= 0 && rs[a + 1]! <= 0) continue;
    const len = Math.hypot(xs[a + 1]! - xs[a]!, ys[a + 1]! - ys[a]!) * grid.half, n = Math.max(1, Math.ceil(len / 0.6));
    for (let q = 0; q < n; q++) {
      const f = q / n, mix = (v: Float64Array) => v[a]! + (v[a + 1]! - v[a]!) * f;
      stamp(hot, grid, bend(xs, a, f) * way, bend(ys, a, f), mix(rs), mix(hs));
    }
  }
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
function bed(hot: Float32Array, grid: FireGrid, look: FireLook, beat: number, way: 1 | -1): void {
  const { half, cx, rim, w } = grid;
  for (let x = -half + 1; x <= half - 1; x++) {
    const u = x / half, lick = noise2((x / half) * 5 - beat * way * (0.6 + look.wind), beat * 1.6, 40);
    const tall = half * 0.3 * (1 - u * u * 0.8) * (0.25 + lick);
    for (let k = 0; k < tall; k++) {
      const at = (rim - 1 - k) * w + cx + x;
      hot[at] = Math.max(hot[at]!, 0.8 - (0.6 * k) / tall);
    }
  }
}

/** Sparks ride the same air, single pixels, cooling as they go. */
function sparks(out: Uint8Array, grid: FireGrid, air: Air, way: 1 | -1): void {
  const { look, now, life, seed } = air, { w, h, half } = grid;
  const count = Math.round(look.sparks * Math.sqrt(half / SMALL));
  for (let k = 0; k < count; k++) {
    const span = life * (1.3 + 0.8 * hash2(k, 1, seed + 50)), v = now / span + hash2(k, 2, seed + 50), n = Math.floor(v), age = v - n;
    let x = (hash2(k, n, seed + 51) - 0.5) * 1.3, y = 0.2;
    // carried by the air without its whirls: a spark is heavy and cuts across them
    const steps = 24, dt = (age * span) / steps;
    for (let q = 0; q < steps; q++) {
      const [vx, vy] = air.base(x, y, ((steps - q) * dt) / air.dt, 1);
      x += (vx + (hash2(k, n, seed + 52) - 0.5) / life) * dt * 1.15; y += vy * dt * 1.05;
    }
    const px = Math.floor(grid.cx + 0.5 + x * way * half), py = Math.floor(grid.rim - y * half);
    if (px < 0 || py < 0 || px >= w || py >= h || out[py * w + px]) continue;
    out[py * w + px] = Math.max(2, 5 - Math.floor(age * 4));
  }
}
