
import { createBitmap, type Bitmap } from '../bitmap.ts';
import type { Overlay } from '../pack.ts';
import { fbm, hash2 } from '../paint/noise.ts';
import { tone } from './keriPalette.ts';

/**
 * The fisherman's rowing boat, afloat off the docks' shingle (ft_1_19, ft_1_21; taken from the southern port's boats,
 * which are shelved): seen side-on, bow to the right, in the 1991 game's manner: a banana of a hull with a sheer that
 * leaps at the bow, a rounded stem and a raked stern, its planks in flat bands under a lit rail, a little of its inside
 * showing, and nothing ruler-straight: masts lean and every edge wobbles a pixel. An ink line goes round each thing.
 */

/** The runs a boat is painted from: the port's palette (`portPicture.ts`). */
export interface BoatRuns {
  ink: number;
  hull: readonly number[];
  red: readonly number[];
  wood: readonly number[];
  stone: readonly number[];
  shingle: readonly number[];
  sponge: readonly number[];
  dry: readonly number[];
  sea: readonly number[];
  /** Tar and brown canvas: the rowing boat's hull, a furled sail. */
  tar: readonly number[];
  /** The lamp's glass when lit (dusk and night), else null. */
  lit: number | null;
}

/** Fine pixels per metre at the berths (about 17 m from the eye). */
const SCALE = 26;

interface Spec {
  /** Length and freeboard in the middle (metres), the sheer's rise at the bow and the stern, the bow's and stern's rake. */
  long: number;
  board: number;
  bow: number;
  stern: number;
  rake: number;
  aft: number;
  /** How full the stem's curve is (0 a straight raked stem, 1 a round tug's nose), and the stern's (0 a flat transom). */
  round: number;
  tuck: number;
  /** How far the far gunwale shows over the near one amidships (fine pixels): how much of the inside we see. */
  lift: number;
  /** The sheer's wobble (metres): a hand-drawn line, never a ruler's. */
  wob: number;
}

const SPEC: Spec = { long: 4.6, board: 0.72, bow: 0.9, stern: 0.66, rake: 0.72, aft: 0.6, round: 0.8, tuck: 0.8, lift: 7, wob: 0.04 };

/** How high over the water a boat's tallest part reaches (fine pixels): the picture's room above its waterline. */
const REACH = 126;
/** Room left of the stern and right of the bow (fine pixels), for an oar or a flag. */
const MARGIN = 26;

/** Puts colour `c` at a pixel; a colour below 0 leaves it as it is (a net's holes). */
type Put = (x: number, y: number, c: number) => void;
type Pt = readonly [number, number];

/** The colour at `t` along a run (0 its dark end, 1 its light end). */
const col = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;

/** A quadratic curve from `a` to `b` pulled toward `c`, as `n` + 1 points. */
function quad(a: Pt, c: Pt, b: Pt, n = 20): [number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, v = 1 - u;
    return [v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]];
  });
}

const lerp2 = (a: Pt, b: Pt, u: number): [number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];

/**
 * A polygon's edges cut into short pieces, each point nudged by a smooth noise up to `amp` pixels: the hand's wobble, so
 * no cabin or box is ruler-straight.
 */
function wonky(pts: readonly Pt[], amp: number, seed: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
    for (let k = 0; k < n; k++) {
      const [x, y] = lerp2(a, b, k / n);
      out.push([x + amp * (fbm(x / 7, y / 7, 2, seed) - 0.5) * 2, y + amp * (fbm(x / 7 + 9, y / 7, 2, seed + 1) - 0.5) * 2]);
    }
  }
  return out;
}

/** Fills a polygon (even-odd, pixel centres), each pixel's colour from `colour`. */
function fill(put: Put, pts: readonly Pt[], colour: (x: number, y: number) => number): void {
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs: number[] = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[i]!, [bx, by] = pts[j]!;
      if (ay > y + 0.5 !== by > y + 0.5) xs.push(ax + ((y + 0.5 - ay) * (bx - ax)) / (by - ay));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]!); x < Math.round(xs[k + 1]!); x++) put(x, y, colour(x, y));
  }
}

/** A straight stroke of `width` pixels. */
function stroke(put: Put, ax: number, ay: number, bx: number, by: number, c: number, width = 1): void {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
  const steep = Math.abs(by - ay) > Math.abs(bx - ax);
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
    for (let k = 0; k < width; k++) put(x + (steep ? k : 0), y + (steep ? 0 : k), c);
  }
}

/** A line along points, each pixel's colour from `colour` (its place along the line, 0 to 1). */
function trace(put: Put, pts: readonly Pt[], colour: (u: number) => number): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i]!, [bx, by] = pts[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
    for (let k = 0; k <= n; k++) put(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, colour((i + k / n) / (pts.length - 1)));
  }
}

class BoatPainter {
  readonly bitmap: Bitmap;
  private readonly owner: Uint8Array;
  private thing = 0;
  private readonly w: number;
  private readonly h: number;
  /** The waterline's row in the bitmap, and the stern's column at the water. */
  readonly water: number;
  readonly stern: number;
  private readonly s: Spec;
  private readonly seed: number;
  private readonly darkest = new Map<number, number>();

  constructor(private readonly r: BoatRuns) {
    this.s = SPEC;
    this.seed = 18;
    this.w = Math.ceil(this.s.long * SCALE) + 2 * MARGIN;
    this.h = REACH + 14;
    this.water = REACH;
    this.stern = MARGIN;
    this.bitmap = createBitmap(this.w, this.h);
    this.owner = new Uint8Array(this.w * this.h);
    for (const run of [r.hull, r.red, r.wood, r.stone, r.shingle, r.sponge, r.dry, r.sea, r.tar]) for (const c of run) if (!this.darkest.has(c)) this.darkest.set(c, run[0]!);
  }

  readonly put: Put = (x, y, c) => {
    x = Math.round(x); y = Math.round(y);
    if (c < 0 || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.bitmap.pixels[y * this.w + x] = c;
    this.owner[y * this.w + x] = this.thing;
  };

  private as(draw: () => void): void {
    this.thing++;
    draw();
  }

  /** The column at `m` metres from the stern, and the row at `up` metres over the water. */
  private X(m: number): number { return this.stern + m * SCALE; }
  private Y(up: number): number { return this.water - up * SCALE; }

  /** The sheer (the gunwale's height over the water, metres) at `t` from stern (0) to bow (1): a banana, a little wobbly. */
  private sheer(t: number): number {
    const s = this.s;
    return s.board + s.bow * t ** 2.4 + s.stern * (1 - t) ** 2.6 + s.wob * Math.sin(t * 9.5 + this.seed);
  }

  /** The gunwale's point at `t`: its column and row. */
  private gunwale(t: number): [number, number] {
    return [this.X(-this.s.aft * (1 - t) + t * this.s.long), this.Y(this.sheer(t))];
  }

  /** Where along the boat (0 stern, 1 bow) column `x` lies, and the near gunwale's row there. */
  private tOf(x: number): number { return Math.max(0, Math.min(1, (x - this.X(-this.s.aft)) / ((this.s.long + this.s.aft) * SCALE))); }
  private top(x: number): number { return Math.round(this.Y(this.sheer(this.tOf(x)))); }

  /** The hull: the sheer on top, a rounded stem, a raked stern; each pixel's colour from `paint` (`d` rows under the rail's top). */
  hull(paint: (x: number, y: number, d: number, up: number) => number): void {
    const s = this.s;
    const bottom = this.Y(0) + 3;
    const top = Array.from({ length: 61 }, (_, i) => this.gunwale(i / 60));
    const bowTop = top[60]!, sternTop = top[0]!;
    const fore: Pt = [this.X(s.long - s.rake), bottom], aft: Pt = [this.X(0), bottom];
    const stem = quad(bowTop, lerp2(lerp2(bowTop, fore, 0.5), [bowTop[0] + 2, bottom - 4], s.round), fore);
    const back = quad(aft, lerp2(lerp2(aft, sternTop, 0.5), [sternTop[0], bottom - 2], s.tuck), sternTop);
    this.as(() => fill(this.put, [...top, ...stem, ...back], (x, y) => paint(x, y, y - this.top(x), this.water - y)));
  }

  /** The rail along the sheer: a lit wooden (or metal) strip with an ink line over and under it, poking past the stem. */
  rail(run: readonly number[]): void {
    this.as(() => {
      for (let x = Math.round(this.X(-this.s.aft)) - 1; x <= Math.round(this.X(this.s.long)) + 2; x++) {
        const g = this.top(x);
        for (let k = -1; k <= 2; k++) this.put(x, g + k, k <= 0 ? col(run, 0.95) : col(run, 0.6));
      }
    });
  }

  /** The inside past the near gunwale: we look down into the boat a little, its far gunwale higher, its ribs in a row. */
  inside(c: readonly number[], ribs = 9): void {
    const s = this.s;
    this.as(() => {
      for (let x = Math.ceil(this.X(-s.aft)) + 2; x <= this.X(s.long) - 3; x++) {
        const t = this.tOf(x), g = this.top(x);
        const lift = Math.round(s.lift * Math.sin(Math.PI * t) ** 0.5);
        if (lift < 1) continue;
        for (let y = g - lift - 1; y <= g + 1; y++) {
          const k = y - (g - lift - 1);
          this.put(x, y, k <= 1 ? col(c, 0.9) : k === 2 ? col(c, 0.6) : ribs && x % ribs === 0 ? col(c, 0.45) : (g - y) % 3 === 0 ? col(c, 0) : col(c, 0.2));
        }
      }
    });
  }

  /** A mast at `t` along the boat, `tall` metres over the water, leaning `lean` pixels at its top: three pixels wide, lit on its left. */
  mast(t: number, tall: number, lean: number, c: readonly number[], from = 4): { x: number; y: number } {
    const [x0, y0] = this.gunwale(t);
    const top = { x: x0 + lean, y: Math.max(3, this.Y(tall)) };
    this.as(() => {
      stroke(this.put, x0 - 1, y0 + from, top.x - 1, top.y, col(c, 0.4), 3);
      stroke(this.put, x0, y0 + from, top.x, top.y, col(c, 0.85), 1);
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 0; dy++) this.put(top.x + dx, top.y + dy, col(c, dy === -1 && dx < 1 ? 0.85 : 0.5));
    });
    return top;
  }

  /** The mooring lines: from the bow and the stern, sagging down behind the quay's parapet to the bollards on its far side. */
  moor(): void {
    const s = this.s;
    this.as(() => {
      for (const [t, reach] of [[0.98, 30], [0.02, -26]] as const) {
        const [x0, y0] = this.gunwale(t);
        const x1 = x0 + reach + (t < 0.5 ? -s.aft * SCALE * 0.3 : 0), y1 = this.water + 2;
        for (let i = 0; i <= 40; i++) {
          const u = i / 40, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + 6 * Math.sin(Math.PI * u);
          this.put(x, y, this.r.dry[1]!);
        }
      }
    });
  }

  /** The ink line round each thing where it lies over another or over nothing. */
  outline(): void {
    const { w, h, owner } = this;
    const px = this.bitmap.pixels;
    const edge: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, a = owner[i]!;
      if (a === 0) continue;
      const near = [x > 0 ? owner[i - 1]! : 0, x < w - 1 ? owner[i + 1]! : 0, y > 0 ? owner[i - w]! : 0, y < h - 1 ? owner[i + w]! : 0];
      if (near.some((b) => b < a)) edge.push(i);
    }
    for (const i of edge) px[i] = this.darkest.get(px[i]!) ?? this.r.ink;
  }

  /**
   * The boat's dark reflection in a strip of the sea under its waterline, broken into level dashes, and a fleck of foam
   * at its ends; what lies lower is cleared (the quay hides it).
   */
  reflect(): void {
    const { w, h } = this;
    const px = this.bitmap.pixels;
    let l = w, r = -1;
    for (let x = 0; x < w; x++) if (px[this.water * w + x]) { l = Math.min(l, x); r = Math.max(r, x); }
    for (let y = this.water + 1; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, d = y - this.water;
      px[i] = 0;
      if (d > 5 || r < 0) continue;
      if (x < l || x > r) {
        if (d === 1 && x >= l - 4 && x <= r + 4 && hash2(x, 0, 42) > 0.4) px[i] = this.r.sea[this.r.sea.length - 1]!;
        continue;
      }
      if (hash2(x >> 2, y, 41) > 0.2 + d * 0.1) px[i] = this.r.sea[d < 3 ? 0 : 1]!;
    }
  }

  paint(oars: number): void {
    this.rowing(this.r, oars);
  }

  /**
   * The Prangli fisherman's rowing boat: tarred and clinker-built, high and round at both ends, a patch nailed on, an old
   * tyre for a fender; a net heaped in it and hanging over the side with its corks, a bucket, a fish crate with a tail
   * sticking out, two oars stood up crossed, and a short leaning mast with its brown sail brailed up to it.
   */
  private rowing(r: BoatRuns, oars: number): void {
    this.inside(r.wood, 7);
    // two oars stood up crossed against the stern, their blades' tips painted red
    for (const [t, lean, tall] of [[0.1, (-15 * oars) / 66, oars], [0.2, (9 * oars) / 66, oars - 6]] as const) {
      const [ox, oy] = this.gunwale(t);
      const tx = ox + lean, ty = oy - tall;
      this.as(() => {
        stroke(this.put, ox - 1, oy + 4, tx - 1, ty + 8, col(r.wood, 0.85), 3);
        for (let k = 0; k <= 17; k++) {
          const half = k < 12 ? 3 : k < 15 ? 2 : 1;
          const cx = tx - (lean / tall) * (10 - k);
          for (let dx = -Math.round(half); dx <= Math.round(half); dx++) this.put(cx + dx, ty - 10 + k, k < 3 ? col(r.red, dx < 0 ? 0.75 : 0.55) : col(r.wood, dx < 0 ? 1 : 0.8));
        }
      });
    }
    // the bucket on the stern thwart, its handle up
    const [kx, ky] = this.gunwale(0.25);
    this.as(() => {
      fill(this.put, wonky([[kx - 5, ky - 9], [kx + 5, ky - 10], [kx + 4, ky + 2], [kx - 4, ky + 2]], 0.5, 41), (x, y) => (y <= ky - 9 ? col(r.stone, 0.95) : col(r.stone, x < kx - 1 ? 0.85 : x < kx + 2 ? 0.65 : 0.45)));
      trace(this.put, quad([kx - 4, ky - 10], [kx + 1, ky - 19], [kx + 5, ky - 11]), () => col(r.stone, 0.3));
    });
    // the mast, leaning forward, with the brown sail brailed to it in lumps under rope ties, its sprit standing up aft
    const top = this.mast(0.66, 3.0, 5, r.wood);
    const [mx, my] = this.gunwale(0.66);
    this.as(() => {
      for (let y = Math.round(top.y + 14); y <= my - 2; y++) {
        const u = (y - top.y) / (my - top.y);
        const cx = mx + (top.x - mx) * (1 - u);
        const half = 1.5 + 1.6 * Math.sin(Math.PI * Math.min(1, (u - 0.15) * 1.25)) + 0.6 * Math.sin(y / 2.7);
        for (let dx = -Math.round(half) - 1; dx <= Math.round(half); dx++) {
          const tie = (y + 3) % 7 === 0;
          this.put(cx + dx, y, tie ? col(r.dry, dx < 0 ? 0.9 : 0.6) : col(r.tar, dx < -half / 2 ? 0.6 : dx < 1 ? 0.42 : 0.28));
        }
      }
    });
    this.as(() => stroke(this.put, mx + 2, my - 4, top.x - 22, top.y + 6, col(r.wood, 0.75), 2));
    // the net heaped amidships: a dark mesh, its holes letting the boat through, a line of corks along its top
    const [nx, ny] = this.gunwale(0.45);
    const heap = (x: number, y: number): boolean => (x + y) % 3 === 0 || (x - y) % 3 === 0 || hash2(x, y, 43) > 0.85;
    this.as(() => {
      fill(this.put, wonky([[nx - 26, ny + 2], [nx - 20, ny - 8], [nx - 8, ny - 13], [nx + 6, ny - 11], [nx + 16, ny - 4], [nx + 20, ny + 2]], 1.5, 44), (x, y) => (heap(x, y) || y > ny - 2 ? col(r.tar, 0.15) : -1));
    });
    this.as(() => {
      const line = quad([nx - 24, ny - 3], [nx - 4, ny - 18], [nx + 18, ny - 3], 6);
      for (const [i, [fx, fy]] of line.entries()) for (let dy = -1; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy - 0.5) < 3.4) this.put(fx + dx, fy + dy, i === 3 ? col(r.red, dy <= 0 ? 0.85 : 0.6) : col(r.sponge, dy <= 0 && dx < 1 ? 1 : 0.8));
    });
    // the fish crate up forward, a tail and a head sticking out of it
    const [cx, cy] = this.gunwale(0.82);
    this.as(() => {
      for (let dy = -3; dy <= 3; dy++) for (let dx = -10; dx <= 10; dx++) {
        const yy = dy + dx * 0.15;
        if (Math.hypot(dx / 10, yy / 3.2) > 1) continue;
        this.put(cx + 2 + dx, cy - 13 + dy, dx === 7 && dy === -1 ? r.ink : col(yy < -1 ? r.stone : r.hull, yy < -1 ? 0.7 : yy < 1 ? 1 : 0.6));
      }
      fill(this.put, [[cx - 7, cy - 13], [cx - 13, cy - 19], [cx - 11, cy - 13], [cx - 14, cy - 8]], () => col(r.stone, 0.75));
    });
    this.as(() => fill(this.put, wonky([[cx - 8, cy + 2], [cx - 9, cy - 8], [cx + 9, cy - 9], [cx + 8, cy + 2]], 0.6, 45), (x, y) => (Math.round(y - cy) === -5 ? col(r.wood, 0.4) : col(r.wood, x < cx - 5 ? 0.95 : 0.75))));
    // the clinker hull: tarred planks overlapping, each lit at its lower edge and shaded under the one above
    this.hull((x, y, d, up) => {
      if (up < 5) return col(r.tar, 0.05);
      if (d < 3) return col(r.tar, 0.3);
      const p = Math.floor((d - 3) / 5), k = (d - 3) % 5;
      if (k === 4) return col(r.tar, 0);
      if (k === 3) return col(r.tar, 0.6 - p * 0.06);
      return tone(r.tar, 0.3 - p * 0.04 + 0.2 * (fbm(x / 11, p, 2, 9) - 0.5), x, y);
    });
    this.rail(r.shingle);
    // a patch of new wood nailed over a split plank
    const [px] = this.gunwale(0.58), pg = this.top(px);
    this.as(() => fill(this.put, [[px - 6, pg + 6], [px + 6, pg + 5], [px + 7, pg + 13], [px - 5, pg + 14]], (x, y) => ((x === Math.round(px - 4) || x === Math.round(px + 5)) && (y === pg + 7 || y === pg + 12) ? col(r.stone, 0.95) : col(r.wood, y < pg + 8 ? 0.85 : 0.65))));
    // the net's end hanging out over the rail, a cork at its foot
    this.as(() => fill(this.put, wonky([[nx - 14, pg - 1], [nx - 2, pg - 2], [nx - 4, pg + 6], [nx - 9, pg + 12], [nx - 12, pg + 5]], 0.8, 46), (x, y) => (heap(x, y) ? col(r.tar, 0.2) : -1)));
    this.as(() => { for (let dy = 0; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) this.put(nx - 9 + dx, pg + 12 + dy, col(r.sponge, dy === 0 ? 1 : 0.7)); });
    // an old tyre on a rope for a fender
    const [tx] = this.gunwale(0.3), tg = this.top(tx);
    this.as(() => {
      stroke(this.put, tx, tg, tx + 1, tg + 4, col(r.dry, 0.5));
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= 4.8 && d > 2) this.put(tx + 1 + dx, tg + 9 + dy, col(r.stone, dx + dy < -3 ? 0.45 : 0.15));
      }
    });
  }

  /**
   * A railing from column `x0` to `x1`, standing on `foot` (the near gunwale unless told): fat posts of uneven height,
   * each leaning its own way, one snapped short, the top rail sagging from post to post.
   */
  private fence(x0: number, x1: number, c: readonly number[], seed: number, foot: (x: number) => number = (x) => this.top(x)): void {
    this.as(() => {
      const n = Math.max(2, Math.round((x1 - x0) / 10));
      const tops: [number, number][] = [];
      for (let i = 0; i <= n; i++) {
        const x = Math.round(x0 + ((x1 - x0) * i) / n + (hash2(i, seed, 85) - 0.5) * 3);
        const g = Math.round(foot(x));
        const snapped = i > 0 && i < n && hash2(i, seed, 86) > 0.78;
        const tall = snapped ? 6 : 11 + Math.round(hash2(i, seed, 87) * 3);
        const lean = Math.round((hash2(i, seed, 88) - 0.5) * 5);
        for (let k = 0; k <= tall; k++) {
          const cx = x + Math.round((lean * k) / tall);
          for (let dx = -1; dx <= 2; dx++) this.put(cx + dx, g - k, col(c, dx < 1 ? 0.95 : 0.6));
        }
        if (!snapped) tops.push([x + lean, g - tall]);
      }
      const first = tops[0]!, last = tops[tops.length - 1]!;
      const along: [number, number][] = [[first[0] - 4, first[1] + 1], ...tops, [last[0] + 5, last[1] + 1]];
      for (let i = 0; i + 1 < along.length; i++) {
        const a = along[i]!, b = along[i + 1]!;
        for (const [x, y] of quad(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2.5], b, 16)) for (let k = -1; k <= 2; k++) for (let dx = 0; dx <= 1; dx++) this.put(x + dx, y + k, col(c, k <= 0 ? 1 : 0.6));
      }
    });
  }

}

/**
 * A picture drawn smaller by `k` (under 1), a cell of the old one for each pixel of the new: the ink line wins where it
 * fills a third of the cell (a thin line stays a line), else the colour most of the cell holds, and nothing where less
 * than half of it is painted.
 */
function shrink(src: Bitmap, k: number, ink: number): Bitmap {
  const out = createBitmap(Math.ceil(src.width * k), Math.ceil(src.height * k));
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const x0 = Math.floor(x / k), x1 = Math.min(src.width, Math.floor((x + 1) / k)), y0 = Math.floor(y / k), y1 = Math.min(src.height, Math.floor((y + 1) / k));
      const count = new Map<number, number>();
      let painted = 0, cells = 0;
      for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) {
        cells++;
        const c = src.pixels[sy * src.width + sx]!;
        if (c === 0) continue;
        painted++;
        count.set(c, (count.get(c) ?? 0) + 1);
      }
      if (cells === 0 || painted * 2 < cells) continue;
      if ((count.get(ink) ?? 0) * 3 >= cells) { out.pixels[y * out.width + x] = ink; continue; }
      let best = 0, most = 0;
      for (const [c, n] of count) if (n > most) { best = c; most = n; }
      out.pixels[y * out.width + x] = best;
    }
  }
  return out;
}

/**
 * The fisherman's rowing boat as an overlay whose (x, y) is from its berth's point (the stern at the water), drawn
 * `k` times the size it is painted at (the painter's hand is made for the near water, 26 pixels to the metre), its two
 * stood-up oars showing `oars` pixels over the rail.
 */
export function paintRowBoat(runs: BoatRuns, k = 1, oars = 66): Overlay {
  const p = new BoatPainter(runs);
  p.moor();
  p.paint(oars);
  p.outline();
  p.reflect();
  return { x: Math.round(-p.stern * k), y: Math.round(-REACH * k), frames: [k === 1 ? p.bitmap : shrink(p.bitmap, k, runs.ink)] };
}
