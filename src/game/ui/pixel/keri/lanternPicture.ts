import { paintSky as paintKeriSky } from './kit/sky.ts';
import { LANTERN, LANTERN_SHAPE, LANTERN_WAY, lanternEye, lanternGround, lanternProject, lanternSight, type LanternPlan } from '../../../../core/layout/lantern.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { insideRing, type World, type WorldPoint } from '../../../../core/world/world.ts';
import { createBitmap, type Bitmap } from '../bitmap.ts';
import { cropTogether, type Overlay } from '../pack.ts';
import { clamp01, smoothstep as smooth } from '../paint/ease.ts';
import { paintLooks, SkyMask, swing } from '../paint/motion.ts';
import { LiveRecorder, type LiveWater } from '../paint/live.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { STAR_SKY, starField } from '../paint/stars.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { KERI_HOURS, scenePalette, tone, type Hour } from './keriPalette.ts';
import { optionsOf, type KitBrush } from './kit/kit.ts';
import { lamp, lampLit } from './kit/lights.ts';
import { part } from './kit/shape.ts';
import { boulder, pebble } from './kit/stones.ts';
import { rings, sea, type SeaGround, type SeaOptions, type SeaStand } from './kit/water.ts';
import { KIT_WOOD } from './kit/wood.ts';

/**
 * The picture of the main menu (ft_1_07): the lantern of Keri's lighthouse over the open sea south-west of it, seen from
 * the air a little over its glass. Pixel art painted back to front as the docks are (d111): the bare sky (its clouds are
 * their own pictures and drift over it), the sea of the kit, the strip of the southern shore from the world model (each
 * pixel under the horizon asks what lies there), the rocks in the water, the stone drum's railed top, and before it all
 * the lantern: an iron pot of a dome on a cage of glass, its lens inside, its gallery and rail, as large as the picture
 * is high (in every scene the lighthouse is drawn grand). The hour changes the colours, not the drawing; only the moon,
 * the stars, the glints and the light in the lens are drawn for an hour.
 */

/**
 * Keri's shared palette and what only this view has. The iron is the crossroads' own, from a darker foot to a paler
 * edge, for the lantern is the picture's largest thing. The lens is brass in the meadow's dry gold, the glass's frame in
 * the shingle's greys.
 */
const SHARED = scenePalette({
  iron: [0x1a0a12, 0x481816, 0x802c20, 0xac4e32, 0xe49c62],
  wood: KIT_WOOD,
}, ['grass', 'dry', 'far', 'shingle', 'stone', 'bush', 'near'], { sky: 6 }); // the finest sky the palette's 256 places leave room for
const R = SHARED.run;
const F = SHARED.fine;

/** The meadow's greens and its dry gold, as the knoll paints the same summer grass (the knoll is the model for grass, bushes and foliage). */
const TURF = part(F.grass, R.grass[0]!, R.grass[3]!);
const TURF_DRY = part(F.dry, R.dry[0]!, R.dry[2]!);
const PEBBLE = part(F.shingle, R.shingle[0]!, R.shingle[3]!);
/** The runs the grain of scanned paint goes over: not the sky (its tones lie far apart at dusk; the room taught that grain there reads as noise), not the clouds, not the lights. */
const GRAIN_RUNS = [F.grass, F.dry, F.shingle, F.stone, F.bush, F.wood];

export function lanternPalette(phase: SkyPhase): readonly number[] {
  return SHARED.at(phase);
}

/** The picture's runs, for the art tools and the rules' test. */
export const lanternRuns = (): Readonly<Record<string, readonly number[]>> => F;

/** The looks of the sea and the pennant in one gust's loop. */
export const LANTERN_FRAMES = 4;
/** The light in the lens: how many looks its glow has. */
export const LIGHT_LOOKS = 3;

/** The moon's place in the night's sky: over the island's far end, clear of the scroll of names, which covers the picture's left in the game. */
const MOON = { x: 338, y: 62, r: 8 } as const;

/**
 * Where the light is in this view (south-west) at each hour: the side it comes from (-1 left, 1 right), the column
 * where it lies on the water (off the picture when the sun is behind or beside the viewer), and the side on which a low
 * sun warms the sky. By day the sun stands high in the south, ahead and to the left; at dusk it sets in the north-west,
 * past the picture's right edge; at dawn it rises behind the viewer on the left.
 */
const LIGHT: Record<SkyPhase, { side: number; glint: number; warm: number; face: number }> = {
  day: { side: -0.6, glint: -999, warm: 0, face: 0 },
  dawn: { side: -0.8, glint: -999, warm: -1, face: 0 },
  dusk: { side: 1, glint: -999, warm: 1, face: -0.15 },
  night: { side: -0.6, glint: MOON.x, warm: 0, face: -0.2 },
};

/**
 * The sky's clouds, back to front (d111): each one stroke that rolls up into a head leading the way the wind
 * blows, no two alike, the big fat one behind the long thin ones, flat streaks low over the sea. Each has its left
 * edge and top in fine pixels; they drift over the bare sky in the game.
 */
export const LANTERN_CLOUDS: readonly { at: readonly [number, number]; spec: CurlSpec }[] = [
  // low over the sea, far off: flat streaks
  { at: [30, 134], spec: { length: 86, girth: 6, belly: 0.4, neck: 1, taper: 0.6, bend: 2, wave: 1, phase: 0.5 } },
  { at: [330, 140], spec: { length: 56, girth: 5, belly: 0.6, neck: 1, taper: 0.6, bend: 1, wave: 1, phase: 1.5 } },
  { at: [70, 60], spec: { length: 134, girth: 15, belly: 0.5, neck: 1, taper: 0.7, bend: 3, wave: 1.4, phase: 0.2 } },
  // the big fat one low over the sea, under the sky the game's name will stand in; a small one behind the scroll and one right of the lantern
  { at: [214, 88], spec: { length: 150, girth: 30, belly: 0.74, neck: 0.9, taper: 1.2, bend: 8, wave: 0.7, phase: 0, rise: 8, head: { size: 21, turns: 1.25 }, curls: [{ at: 0.55, size: 16, turns: 1.15 }] } },
  { at: [2, 96], spec: { length: 122, girth: 9, belly: 0.8, neck: 0.9, taper: 0.9, bend: 5, wave: 1.3, phase: 0.2, head: { size: 11, turns: 1.3 } } },
  { at: [566, 56], spec: { length: 74, girth: 17, belly: 0.7, neck: 0.95, taper: 0.9, bend: 6, wave: 1.2, phase: 0.45, head: { size: 14, turns: 1.2 } } },
];

export interface LanternCloud {
  x: number;
  y: number;
  bitmap: Bitmap;
}

export interface LanternPicture {
  palette: readonly number[];
  /** The whole picture in each look of the sea (`LANTERN_FRAMES`), the sky bare: the clouds drift over it. */
  frames: Bitmap[];
  /** In each look, what stands before the sky where the clouds go (the lantern, the mast's top). */
  fore: Overlay;
  /** The clouds, back to front (`LANTERN_CLOUDS`). */
  clouds: LanternCloud[];
  /** The light in the lens, a frame for each flicker (`LIGHT_LOOKS`): a glint by day, a glow and its beam at dusk and night. */
  light: Overlay;
  /** What moves on the water (its strokes, the bands round the boulders, the glints), lit as the game runs (`paint/live.ts`). */
  water: LiveWater;
}

/** What lies under a pixel of the picture: nothing (the sky), the sea, the shingle or the meadow. */
const enum Kind { Sky = 0, Sea = 1, Shingle = 2, Meadow = 3 }

/**
 * How high the island stands over the sea, in metres (the island looks flat but the central
 * grassy part is at least 3 if not 4 metres higher than the waterline): the shingle rises from the water to its top,
 * and the meadow stands on a bank over it, drawn a little higher than true as the houses are drawn larger. The knoll
 * with the bonfire place rises a little more (a plateau that gradually rises).
 */
const RISE = { shingle: 1.6, meadow: 5.6, knoll: 1.3 } as const;
/** The bank between the shingle and the meadow: from this far outside the grass's edge to this far inside it, in metres. Broad enough that the viewer, who looks out over the meadow's lip from behind it, still sees its slope. */
const BANK = { foot: -11, lip: 3 } as const;
/** The grassy knoll with the bonfire place: its given place, the top right corner of cell L9 of the Keri grid. */
const KNOLL: WorldPoint = { x: -68, y: 10 };

type Ring = readonly (readonly [number, number])[];

/** How far a point is from a line of points (a ring when `closed`), in metres. */
function reach(line: Ring, x: number, y: number, closed: boolean): number {
  let best = Infinity;
  for (let i = closed ? 0 : 1, j = closed ? line.length - 1 : 0; i < line.length; j = i++) {
    const [ax, ay] = line[j]!, [bx, by] = line[i]!;
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
    const t = clamp01(((x - ax) * dx + (y - ay) * dy) / l);
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

/** How far along a line of points the place nearest to a point lies, in metres from the line's start. */
function along(line: Ring, x: number, y: number): number {
  let best = Infinity, at = 0, run = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]!, [bx, by] = line[i]!;
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
    const t = clamp01(((x - ax) * dx + (y - ay) * dy) / l);
    const d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d < best) { best = d; at = run + t * Math.sqrt(l); }
    run += Math.sqrt(l);
  }
  return at;
}

/**
 * The island on a grid of 2 m: at each crossing, the metres to the coast and to the grass's edge, counted up inside and
 * down outside, and no further than `FIELD_REACH` either way (nothing in the picture asks further).
 */
interface Field { x0: number; y0: number; cols: number; rows: number; coast: Float32Array; grass: Float32Array }
const CELL = 2;
const FIELD_REACH = 30;

function fieldOf(world: World): Field {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of world.coast) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  x0 -= 12; y0 -= 12;
  const cols = Math.ceil((x1 + 12 - x0) / CELL) + 1, rows = Math.ceil((y1 + 12 - y0) / CELL) + 1;
  const f: Field = { x0, y0, cols, rows, coast: ringField(world.coast, x0, y0, cols, rows), grass: ringField(world.grass, x0, y0, cols, rows) };
  return f;
}

/**
 * The signed distance to a ring on the grid: inside and outside row by row from where the ring crosses each row, the
 * distance only near the ring, segment by segment, over the crossings it can reach.
 */
function ringField(ring: Ring, x0: number, y0: number, cols: number, rows: number): Float32Array {
  const out = new Float32Array(cols * rows).fill(FIELD_REACH);
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j]!, [bx, by] = ring[i]!;
    const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - FIELD_REACH - x0) / CELL)), c1 = Math.min(cols - 1, Math.ceil((Math.max(ax, bx) + FIELD_REACH - x0) / CELL));
    const r0 = Math.max(0, Math.floor((Math.min(ay, by) - FIELD_REACH - y0) / CELL)), r1 = Math.min(rows - 1, Math.ceil((Math.max(ay, by) + FIELD_REACH - y0) / CELL));
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const px = x0 + c * CELL - ax, py = y0 + r * CELL - ay, t = clamp01((px * dx + py * dy) / l);
      const d = Math.hypot(px - t * dx, py - t * dy), k = r * cols + c;
      if (d < out[k]!) out[k] = d;
    }
  }
  // the sign: a crossing is inside where an odd number of the ring's edges lie left of it on its row
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * CELL, cuts: number[] = [];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
      if (yi > y !== yj > y) cuts.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
    }
    cuts.sort((p, q) => p - q);
    for (let c = 0, n = 0; c < cols; c++) {
      const x = x0 + c * CELL;
      while (n < cuts.length && cuts[n]! <= x) n++;
      if (n % 2 === 0) out[r * cols + c] = -out[r * cols + c]!;
    }
  }
  return out;
}

/** A value of the field at a point, between its crossings; outside the grid, the grid's nearest edge. */
function fieldAt(f: Field, of: Float32Array, x: number, y: number): number {
  const u = Math.max(0, Math.min(f.cols - 1.001, (x - f.x0) / CELL)), v = Math.max(0, Math.min(f.rows - 1.001, (y - f.y0) / CELL));
  const c = Math.floor(u), r = Math.floor(v), a = u - c, b = v - r, i = r * f.cols + c;
  return (of[i]! * (1 - a) + of[i + 1]! * a) * (1 - b) + (of[i + f.cols]! * (1 - a) + of[i + f.cols + 1]! * a) * b;
}

/** How high the ground stands over the sea at a point, in metres. */
function riseAt(f: Field, x: number, y: number): number {
  const coast = fieldAt(f, f.coast, x, y);
  if (coast <= 0) return 0;
  const knoll = RISE.knoll * smooth(17, 5, Math.hypot(x - KNOLL.x, y - KNOLL.y));
  return RISE.shingle * smooth(0, 12, coast) + (RISE.meadow - RISE.shingle + knoll) * smooth(BANK.foot, BANK.lip, fieldAt(f, f.grass, x, y));
}

/** The ground under every pixel, asked of the world model once: what lies there, where it is and how high, how far it is from the water's edge and from a path. */
interface Ground {
  field: Field;
  kind: Uint8Array;
  gx: Float32Array;
  gy: Float32Array;
  /** Metres ahead of the eye: where this jumps from a row to the one over it, the land ends in a crest and what is seen over it lies behind and lower. */
  far: Float32Array;
  /** Metres to the coast, on either side of it. */
  shore: Float32Array;
  /** Metres to the grass's edge, counted up inside: the bank lies between `BANK.foot` and `BANK.lip`. */
  edge: Float32Array;
  /** Metres to the nearest track's middle and how far along that track, and metres to the nearest footpath's middle. */
  track: Float32Array;
  slab: Float32Array;
  foot: Float32Array;
}

/**
 * The concrete tracks as the picture paints them: the world model's, and the short way from the track's end to the
 * terrace before the house's door, which the reference photograph shows.
 */
function tracksOf(world: World): Ring[] {
  const terrace = (world.landmarks ?? []).find((l) => l.id === 'terrace');
  return world.paths.filter((p) => p.kind === 'track').map((p) => (p.id === 'track-to-lighthouse' && terrace
    ? [[terrace.x + 5, terrace.y + 1.5], [terrace.x + 9.5, terrace.y - 0.5], ...p.points]
    : p.points));
}

const GROUNDS = new WeakMap<World, Ground>();

/** The ground of the picture for a world; the same at every hour, so it is asked once. */
function groundOf(world: World, plan: LanternPlan): Ground {
  const known = GROUNDS.get(world);
  if (known) return known;
  const { w, h } = plan.fine, n = w * h;
  const big = () => new Float32Array(n).fill(999);
  const field = fieldOf(world);
  const g: Ground = { field, kind: new Uint8Array(n), gx: new Float32Array(n), gy: new Float32Array(n), far: big(), shore: big(), edge: new Float32Array(n).fill(-999), track: big(), slab: new Float32Array(n), foot: big() };
  const eye = lanternEye(world);
  const tracks = tracksOf(world), footpaths = world.paths.filter((p) => p.kind === 'footpath');
  const top = RISE.meadow + RISE.knoll + 0.2;
  for (let y = plan.horizon + 1; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    // the line of sight: straight, so two of its points give them all
    const from = lanternSight(eye, x, y, 0), step = lanternSight(eye, x, y, 1);
    const sx = step.x - from.x, sy = step.y - from.y, fall = from.up - step.up;
    const sea = from.up / fall;
    // the shore's line wavers a little, more far off, so the island's edge is lumpy and no traced line (rule 3)
    const wob = Math.min(7, sea / 34);
    const ox = from.x + (noise2(x / 23, y / 9, 311) - 0.5) * wob, oy = from.y + (noise2(x / 19, y / 11, 312) - 0.5) * wob;
    // further off than the island reaches there is only sea: no need to ask
    let far = sea;
    if ((from.up - top) / fall < 470) {
      // out from the eye until the line goes under the ground, then halved down to the place
      let near = Math.max(0, (from.up - top) / fall);
      const stride = (sea - near) / 40, across = Math.hypot(sx, sy);
      while (near < sea) {
        // over the sea the line may stride as far as the coast is: it cannot meet the land sooner
        const out = -fieldAt(field, field.coast, ox + sx * near, oy + sy * near);
        const t = Math.min(sea, near + Math.max(stride, out > 1 ? (out - 0.5) / across : 0));
        if (from.up - t * fall <= riseAt(field, ox + sx * t, oy + sy * t)) { far = t; break; }
        near = t;
      }
      for (let k = 0; k < 7; k++) {
        const t = (near + far) / 2;
        if (from.up - t * fall <= riseAt(field, ox + sx * t, oy + sy * t)) far = t; else near = t;
      }
    }
    const q = { x: ox + sx * far, y: oy + sy * far };
    g.gx[i] = q.x; g.gy[i] = q.y; g.far[i] = far;
    if (sea > 470 && far === sea) { g.kind[i] = Kind.Sea; continue; }
    // the field knows the way to the coast well enough, and nothing in the picture asks further than it reaches; right
    // at the water's edge the coast itself is asked
    const coast = fieldAt(field, field.coast, q.x, q.y);
    const land = coast > 0.6 || (coast > -0.6 && insideRing(world.coast, q));
    g.shore[i] = Math.abs(coast) > 0.6 ? Math.abs(coast) : reach(world.coast, q.x, q.y, true);
    if (!land) { g.kind[i] = Kind.Sea; continue; }
    g.edge[i] = fieldAt(field, field.grass, q.x, q.y);
    // the meadow's edge is ragged with blade tips: each pixel asks a little off its place
    const j = { x: q.x + (hash2(x, y, 313) - 0.5) * 1.6, y: q.y + (hash2(x, y, 314) - 0.5) * 1.6 };
    g.kind[i] = insideRing(world.grass, j) ? Kind.Meadow : Kind.Shingle;
    for (const t of tracks) {
      const d = reach(t, q.x, q.y, false);
      if (d < g.track[i]!) { g.track[i] = d; g.slab[i] = d < 3 ? along(t, q.x, q.y) + t.length * 37 : 0; }
    }
    for (const t of footpaths) g.foot[i] = Math.min(g.foot[i]!, reach(t.points, q.x, q.y, false));
  }
  GROUNDS.set(world, g);
  return g;
}

/** A point on the picture. */
interface Pt { x: number; y: number }

/** A rock on the shore or in the water: where, how large (metres), and how high for its width. */
interface Rock { p: WorldPoint; r: number; wet: boolean; seed: number; tall?: number }

/**
 * The rocks out in the water, ours and larger than true: the shallows off Keri's shore are strewn with boulders, where
 * each lies is not known. Each by the pixel its foot stands on, its width in fine pixels and its height for its width.
 * They stand where the scroll of names and the lantern leave the sea open: one stack far too tall, low ones round it.
 */
const SEA_ROCKS: readonly (readonly [x: number, y: number, wide: number, tall: number])[] = [
  [274, 187, 7, 0.8], [283, 189, 4, 0.7],
  [310, 238, 13, 1.9], [303, 246, 21, 0.95], [332, 250, 8, 0.8],
  [280, 303, 15, 0.7], [298, 311, 8, 0.7],
  [24, 286, 16, 0.9], [44, 292, 6, 0.7],
  [622, 226, 11, 1.3], [635, 230, 7, 0.8], [621, 314, 14, 0.8],
];

/** The colour of the sky or the sea under a stroke of shine on the glass: some places lighter along its own run. */
function skyAtOf(sky: readonly number[], sea: readonly number[], c: number): number {
  const at = sky.indexOf(c);
  return at >= 0 ? sky[Math.min(sky.length - 1, at + 5)]! : sea[Math.min(sea.length - 1, sea.indexOf(c) + 4)]!;
}

class LanternPainter {
  readonly palette: readonly number[];
  readonly sky: SkyMask;
  private readonly hour: Hour & (typeof LIGHT)[SkyPhase];
  private readonly w: number;
  private readonly h: number;
  private readonly hz: number;
  private readonly eye: WorldPoint;
  private readonly ground: Ground;
  private px: Uint8Array = new Uint8Array(0);
  /** Which thing painted each pixel (0 the sky, the sea and the bare ground): the ink outlines go where things meet. */
  private owner: Uint16Array = new Uint16Array(0);
  private thing = 0;
  /** The runs lit air lifts a colour along. */
  private readonly liftRuns: readonly (readonly number[])[] = [F.iron, F.stone, F.shingle, F.grass, F.dry, F.bush, F.wood, F.far, F.near];
  /** The beam's pale blues, dark to light: the sea's lighter half and then the shingle's, paler than any the night's sea has. */
  private readonly beamRun: readonly number[] = [...F.sea.slice(5), ...F.shingle.slice(4, 8)];
  /** The first thing of the lantern: what is numbered from here on is the lantern's own iron and glass. */
  private cage = 0;
  private things = 0;
  /** The things that carry no ink line: small stones (their dark underside is their line). */
  private readonly plain = new Set<number>();
  private stands: SeaStand[] = [];
  /** What moves on the water, recorded in the first look (`paint/live.ts`). */
  private readonly live: LiveRecorder;
  water: LiveWater | null = null;
  private readonly darkest = new Map<number, number>();
  private readonly lit = new Map<number, number>();

  constructor(private readonly world: World, private readonly plan: LanternPlan, phase: SkyPhase) {
    this.w = plan.fine.w;
    this.h = plan.fine.h;
    this.hz = plan.horizon;
    this.hour = { ...KERI_HOURS[phase], ...LIGHT[phase] };
    this.palette = lanternPalette(phase);
    this.eye = lanternEye(world);
    this.ground = groundOf(world, plan);
    this.sky = new SkyMask(this.w, this.h);
    this.live = new LiveRecorder(this.w, this.h, () => this.px, this.hz, LANTERN_WAY, R.foam);
    for (const run of Object.values(F)) for (const c of run) if (!this.darkest.has(c)) {
      this.darkest.set(c, run[0]!);
      this.lit.set(c, run[Math.max(0, run.length - 2)]!);
    }
  }

  private as(draw: () => void): void {
    const was = this.thing;
    this.thing = ++this.things;
    draw();
    this.thing = was;
  }

  /** The ink line of the 1991 game: where a thing lies over what was painted before it, its edge pixel takes the darkest tone of its own colour; at night the moon catches its top and its left edge. */
  private outline(): void {
    const { w, h, px, owner } = this;
    const edge: number[] = [], rim: number[] = [];
    const moonlit = this.hour.night;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, a = owner[i]!;
      if (a === 0 || this.plain.has(a)) continue;
      for (const [d, o] of [[-w, w], [1, -1], [-1, 1], [w, -w]] as const) {
        const b = owner[i + d]!;
        if (b < a && owner[i + o] === a) { (moonlit && (d === -w || d === -1) ? rim : edge).push(i); break; }
      }
    }
    for (const i of edge) px[i] = this.darkest.get(px[i]!) ?? px[i]!;
    for (const i of rim) px[i] = this.lit.get(px[i]!) ?? px[i]!;
  }

  private put(x: number, y: number, c: number): void {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = c;
    this.owner[y * this.w + x] = this.thing;
    this.sky.put(y * this.w + x);
  }

  private at(x: number, y: number): number {
    x = Math.round(x); y = Math.round(y);
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.px[y * this.w + x]!;
  }

  private kind(x: number, y: number): Kind {
    x = Math.round(x); y = Math.round(y);
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? Kind.Sky : (this.ground.kind[y * this.w + x] as Kind);
  }

  /** Where a point of the world lands, `up` metres over the ground it stands on. */
  private project(p: WorldPoint, up = 0): Pt & { far: number } {
    return lanternProject(this.eye, p, up + riseAt(this.ground.field, p.x, p.y));
  }

  cloud(spec: CurlSpec): Bitmap {
    return tintedCloud(spec, LANTERN_WAY, R.cloud);
  }

  private brush(look: number): KitBrush {
    return {
      put: (x, y, c) => this.put(x, y, c), run: R, fine: F, hour: this.hour, side: this.hour.side,
      sway: (phase) => swing(look, LANTERN_FRAMES, phase), beat: look / LANTERN_FRAMES, live: this.live,
      under: (x, y) => {
        const px = Math.round(x), py = Math.round(y);
        if (px < 0 || py < 0 || px >= this.w || py >= this.h) return undefined;
        const i = py * this.w + px;
        return { colour: this.px[i]!, thing: this.owner[i] !== 0 || this.ground.kind[i] !== Kind.Sea };
      },
    };
  }

  // ---- the sky

  private paintSky(): void {
    const { w, hz, hour } = this;
    this.sky.sky = true;
    // a low sun warms the sky's foot on its side
    const warm = (x: number, down: number): number => 0.3 * clamp01(hour.warm > 0 ? (x - w * 0.3) / (w * 0.7) : 1 - x / (w * 0.7)) * down ** 2 - 0.12;
    paintKeriSky((x, y, c) => this.put(x, y, c), F.sky, { width: w, horizon: hz, ...(hour.warm === 0 ? {} : { warm }) });
    if (hour.night) this.stars();
    this.sky.sky = false;
    // the haze over the far water
    for (let x = 0; x < w; x++) this.put(x, hz - 1, R.sky[4]!);
  }

  private stars(): void {
    const { w, hz } = this;
    starField({ x0: 0, x1: w, top: 0, bottom: Math.round(hz * STAR_SKY), seed: 321 }, R.star, (x, y, c) => this.put(x, y, c));
    for (let dy = -MOON.r - 9; dy <= MOON.r + 9; dy++) for (let dx = -MOON.r - 9; dx <= MOON.r + 9; dx++) {
      const far = Math.hypot(dx, dy), x = MOON.x + dx, y = MOON.y + dy;
      if (far <= MOON.r) this.put(x, y, Math.hypot(dx - 3, dy + 3) < MOON.r * 0.55 || hash2(x >> 1, y >> 1, 324) > 0.86 ? R.moon[1]! : R.moon[0]!);
      else if (far < MOON.r + 3.5 + 1.5 * hash2(Math.round(Math.atan2(dy, dx) * 6), 1, 325)) this.put(x, y, R.sky[4]!);
    }
  }

  // ---- the sea

  /** The sea's ground for the kit's water: the shallows are drawn five times as broad as true, a pale band round the island that reads from up here. */
  private seaGround(): SeaGround {
    const { w, h, hz, ground } = this;
    return {
      width: w,
      height: h,
      horizon: hz,
      glint: this.hour.glint,
      stands: this.stands,
      place: (x, y) => {
        const i = Math.round(y) * w + Math.round(x);
        return ground.kind[i] === Kind.Sea ? { shore: ground.shore[i]! / 5, gx: ground.gx[i]! / 5, gz: ground.gy[i]! / 5 } : null;
      },
    };
  }

  private seaOptions(): SeaOptions {
    return optionsOf(sea, undefined, { way: LANTERN_WAY });
  }

  /** Glints where the sun or the moon lies on the water, each flashing on its own beat as the game runs (`paint/live.ts`). */
  private seaLights(): void {
    const { w, hz, hour } = this;
    if (hour.glint < 0) return;
    for (let gy = hz + 2; gy < hz + 70; gy++) for (let gx = Math.max(0, hour.glint - 110); gx < Math.min(w, hour.glint + 110); gx++) {
      if (this.kind(gx, gy) !== Kind.Sea || this.owner[gy * w + gx] !== 0) continue;
      const near = Math.exp(-(((gx - hour.glint) / (10 + (gy - hz) * 0.9)) ** 2));
      if (hash2(gx, gy, 341) > 1 - 0.3 * near) {
        const glint = hour.night ? R.moon[0]! : R.cloud[0]!, beat = hash2(gx, gy, 342);
        this.live.glint(gx, gy, glint, beat);
        if (hash2(gx, gy, 343) > 0.4) this.live.glint(gx + 1, gy, glint, beat);
      }
    }
  }

  // ---- the island's ground

  /**
   * The shingle, the bank, the meadow and the paths, pixel by pixel from the world model. The meadow stands on a bank
   * over the shingle: where the land ends in a crest against what lies lower behind it, the turf's lip catches the light.
   */
  private paintLand(): void {
    const { w, h, hz, ground, hour } = this;
    // the side the light comes from, as a step on the ground (metres east and north): swells are lit on that side
    const turn = ((LANTERN.heading + 90 * Math.sign(hour.side || -1)) * Math.PI) / 180;
    const toLight = { x: Math.sin(turn) * 5, y: Math.cos(turn) * 5 };
    const swell = (x: number, y: number) => fbm(x / 24, y / 24, 3, 351);
    for (let y = hz + 1; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, kind = ground.kind[i] as Kind;
      if (kind !== Kind.Shingle && kind !== Kind.Meadow) continue;
      const gx = ground.gx[i]!, gy = ground.gy[i]!, shore = ground.shore[i]!, edge = ground.edge[i]!;
      const track = ground.track[i]!;
      // the concrete track, worn: slab after slab (the paths' note), a little wider than true so it reads from up here
      if (kind === Kind.Meadow && track < 1.3 + (noise2(gx / 1.6, gy / 1.6, 359) - 0.5) * 0.7) { this.put(x, y, this.slabTone(x, y, track, ground.slab[i]!)); continue; }
      if (edge > BANK.foot && edge < BANK.lip + (noise2(gx / 2.1, gy / 2.1, 365) - 0.5) * 0.9) { this.put(x, y, this.bankTone(x, y, gx, gy, smooth(BANK.foot, BANK.lip, edge), toLight)); continue; }
      if (kind === Kind.Shingle) {
        if (shore < 1.4) { this.put(x, y, hash2(x, y, 352) > 0.5 ? R.shingle[0]! : R.stone[1]!); continue; }
        // the wrack line the sea left: dark dried weed in a broken line
        if (shore > 3 && shore < 5.2 + noise2(gx / 6, gy / 6, 353) && fbm(gx / 2.2, gy / 2.2, 2, 354) > 0.58 && hash2(x, y, 355) > 0.3) { this.put(x, y, hash2(x >> 1, y, 356) > 0.5 ? R.bush[1]! : R.dry[0]!); continue; }
        // pale stones in flat bands that follow the shore, a darker dash here and there
        const band = fbm(gx / 13, gy / 13, 2, 357);
        // dry and pale high on the beach, a step darker down toward the water: the beach slopes
        const t = Math.round((0.1 + 0.5 * smooth(0.2, 0.8, band) + 0.3 * smooth(4, 26, shore)) * 4) / 4;
        this.put(x, y, hash2(x >> 1, y, 358) > 0.9 ? R.stone[2]! : tone(PEBBLE, t, x, y, 0.25));
        continue;
      }
      if (ground.foot[i]! < 0.55 && hash2(x, y, 360) > 0.25) { this.put(x, y, hash2(x, y >> 1, 361) > 0.5 ? R.dry[1]! : R.shingle[2]!); continue; }
      // the meadow: swells of light and dark, lit on the light's side, in flat steps; dry gold where the ground is thin
      const lift = swell(gx, gy), slope = lift - swell(gx - toLight.x, gy - toLight.y);
      // and the ground's own rises (the knoll) are lit on that side too
      const relief = riseAt(ground.field, gx, gy) - riseAt(ground.field, gx - toLight.x * 0.8, gy - toLight.y * 0.8);
      const light = clamp01(0.5 + slope * 4.5 + (lift - 0.5) * 0.5 - relief * 0.7);
      // the lip over the bank catches the light
      const step = edge < BANK.lip + 1.6 ? 1 : Math.round(light * 4) / 4;
      const dry = fbm(gx / 31, gy / 31, 3, 362) + (edge < BANK.lip + 4 ? 0.1 : 0);
      // broken marks: a pixel now and then a step off its band
      const mark = (hash2(x, y, 363) > 0.72 ? 0.16 : 0) - (hash2(x >> 1, y, 364) > 0.8 ? 0.16 : 0);
      if (dry > 0.6) this.put(x, y, tone(TURF_DRY, clamp01(0.15 + step * 0.75 + mark), x, y, 0));
      else this.put(x, y, tone(TURF, clamp01(0.12 + step * 0.72 + mark), x, y, 0));
    }
    this.crests();
  }

  /**
   * A slab of the concrete track: each its own length and its own pale tone, a dark joint between two, its shade side
   * and its worn edges a tone darker, a tuft in a joint now and then (the paths' note: stones, never one even band).
   */
  private slabTone(x: number, y: number, off: number, run: number): number {
    const u = run / 3.3 + (noise2(run / 6, 1, 366) - 0.5) * 0.9, k = Math.floor(u), f = u - k;
    if (f < 0.13) return hash2(k, 2, 367) > 0.6 ? R.grass[1]! : R.stone[1]!;
    const pale = hash2(k, 3, 367), worn = off > 0.9 || f > 0.9 ? 1 : 0;
    const crack = hash2(k, 4, 367) > 0.7 && Math.abs(f - 0.5 - (off - 0.6) * 0.3) < 0.05;
    if (crack) return R.stone[2]!;
    return [R.stone[3]!, R.shingle[2]!, R.shingle[3]!, R.stone[4]!][Math.max(0, Math.min(3, (pale > 0.66 ? 3 : pale > 0.25 ? 2 : 1) - worn - (hash2(x >> 1, y, 368) > 0.88 ? 1 : 0)))]!;
  }

  /**
   * The bank the meadow stands on (`t` 0 at its foot on the shingle, 1 at its lip), as the reference photograph shows it
   * on the island's left: a dark slope of low scrub and rough grass, earth and stones showing through, pebbles and
   * tufts at its foot; lighter where it faces the light.
   */
  private bankTone(x: number, y: number, gx: number, gy: number, t: number, toLight: WorldPoint): number {
    const f = this.ground.field;
    // which way the bank faces: down the grass's own slope
    const dx = fieldAt(f, f.grass, gx - 1.5, gy) - fieldAt(f, f.grass, gx + 1.5, gy), dy = fieldAt(f, f.grass, gx, gy - 1.5) - fieldAt(f, f.grass, gx, gy + 1.5);
    const lit = (dx * toLight.x + dy * toLight.y) / (Math.hypot(dx, dy) * Math.hypot(toLight.x, toLight.y) || 1) > -0.1;
    const u = t + (noise2(gx / 1.8, gy / 1.8, 369) - 0.5) * 0.24;
    const blot = fbm(gx / 2.8, gy / 2.8, 2, 372);
    // its foot: the shingle's darker stones, tufts among them
    if (u < 0.22) return blot < 0.36 ? R.grass[1]! : blot > 0.56 ? R.stone[2]! : hash2(x >> 1, y, 371) > 0.5 ? R.shingle[0]! : R.stone[1]!;
    if (blot > 0.68) return lit ? R.stone[3]! : R.stone[2]!;
    if (blot > 0.58 && u < 0.7) return lit ? R.dry[0]! : R.wood[1]!;
    // under the lip rough grass a step darker than the meadow; lower down low scrub, dark, a lit leaf here and there
    if (u > 0.72 || blot < 0.3) return lit ? R.grass[u > 0.86 ? 3 : 2]! : R.grass[1]!;
    return lit && hash2(x, y, 370) > 0.86 ? R.bush[3]! : hash2(x >> 1, y >> 1, 373) > 0.55 ? R.bush[2]! : R.bush[1]!;
  }

  /** Where the land ends against what lies further off and lower (the bank's far side is hidden): the lip of the turf in its light, a blade standing over it here and there. */
  private crests(): void {
    const { w, h, hz, ground } = this;
    for (let y = hz + 2; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (ground.kind[i] === Kind.Sea || ground.edge[i]! < BANK.foot + 2) continue;
      const far = ground.far[i]!;
      if (ground.far[i - w]! - far < 3 + far * 0.035) continue;
      // the 1991 game's contour: a dark line where the land stops, the lit lip under it, a blade over it here and there
      this.put(x, y, R.near[1]!);
      this.put(x, y + 1, hash2(x, y, 374) > 0.3 ? R.grass[4]! : R.dry[2]!);
      if (hash2(x, y, 376) > 0.7) this.put(x, y - 1, R.grass[hash2(x, y, 377) > 0.5 ? 1 : 2]!);
    }
  }

  // ---- the stones of the shore

  /**
   * The boulders of Keri's shore (the reference photographs: the shallows and the shingle strewn with them, a bundle of
   * big ones by the helicopter pad), each where the coast is, drawn larger than true. Placed by a fixed scatter along
   * the coast: where exactly each one lies is not known.
   */
  private rocks(): Rock[] {
    const out: Rock[] = [];
    const { coast, grass } = this.world;
    for (let k = 0; k < 260; k++) {
      const [cx, cy] = coast[Math.floor(hash2(k, 1, 371) * coast.length)]!;
      const p = { x: cx + (hash2(k, 2, 371) - 0.5) * 38, y: cy + (hash2(k, 3, 371) - 0.5) * 38 };
      if (insideRing(grass, p)) continue;
      out.push({ p, r: 0.8 + hash2(k, 4, 371) ** 3 * 3.4, wet: !insideRing(coast, p), seed: k });
    }
    for (const [k, [x, y, wide, tall]] of SEA_ROCKS.entries()) {
      const p = lanternGround(this.eye, x, y)!;
      out.push({ p, r: (wide * this.project(p).far) / (LANTERN.lens * 1.5), wet: true, seed: 900 + k, tall });
    }
    return out;
  }

  private placeRocks(look: number, rocks: readonly Rock[]): void {
    const brush = this.brush(look);
    const laid = rocks.map((r) => ({ ...r, at: this.project(r.p) })).filter((r) => r.at.far > 40 && r.at.y < this.h + 12 && r.at.x > -20 && r.at.x < this.w + 20).sort((a, b) => b.at.far - a.at.far);
    for (const r of laid) {
      const wide = (LANTERN.lens * r.r * 1.5) / r.at.far, high = wide * (r.tall ?? 0.85);
      const cx = r.at.x, foot = Math.round(r.at.y);
      this.as(() => {
        if (wide < 12) this.plain.add(this.thing);
        const draw = () => {
          if (wide >= 4) boulder.paint(brush, cx, foot, optionsOf(boulder, undefined, { wide, high, wet: false, dark: 0 }), r.seed);
          else this.pebbleRock(cx, foot, Math.max(1.2, wide), r.wet, r.seed);
          if (wide >= 6) this.hewn(cx, foot, wide, high, r.seed);
        };
        if (r.wet && wide >= 4) this.lapped(cx, foot, wide, high, r.seed, look, draw); else draw();
      });
    }
  }

  /** The brush on a rock just painted: slanting strokes that part its flat greys, and its shade side and foot nearly black, as the 1991 game's rocks are. */
  private hewn(cx: number, foot: number, wide: number, high: number, seed: number): void {
    const { w, h } = this, run = F.stone, side = this.hour.side;
    for (let y = Math.max(0, Math.floor(foot - high * 1.8)); y <= Math.min(h - 1, foot); y++) for (let x = Math.max(0, Math.floor(cx - wide * 1.7)); x <= Math.min(w - 1, cx + wide * 1.7); x++) {
      const i = y * w + x, at = this.owner[i] === this.thing ? run.indexOf(this.px[i]!) : -1;
      if (at < 0) continue;
      const u = ((x - cx) / wide) * side, up = (foot - y) / high;
      const stroke = noise2((x + y * 0.6) / 1.6, (y - x * 0.35) / 6, seed + 415) - 0.5 + (hash2(x, y, seed + 416) - 0.5) * 0.3;
      const shade = clamp01(0.25 - u * 0.55 - up * 0.3);
      this.px[i] = run[Math.max(0, Math.min(run.length - 1, Math.round(at + stroke * 5 - shade * 5 + (up > 0.7 && u > -0.2 && stroke > 0.1 ? 2 : 0))))]!;
    }
  }

  /**
   * A rock the sea laps: what `draw` paints is cut by a waterline that runs round its foot and in and out of its lumps
   * (never level), weed and wet stone mixed over its lowest rows, and round it a broken ring of foam with a paler ring
   * of shallow water outside it.
   */
  private lapped(cx: number, foot: number, wide: number, high: number, seed: number, look: number, draw: () => void): void {
    const { w, h } = this, reach = Math.ceil(wide * 1.7), x0 = Math.max(0, Math.floor(cx - reach)), x1 = Math.min(w - 1, Math.ceil(cx + reach));
    const y0 = Math.max(0, Math.floor(foot - high * 1.6)), y1 = Math.min(h - 1, foot);
    const was = this.px.slice(y0 * w, (y1 + 1) * w), whose = this.owner.slice(y0 * w, (y1 + 1) * w);
    draw();
    const sway = swing(look, LANTERN_FRAMES, seed * 0.13) * 0.5;
    for (let x = x0; x <= x1; x++) {
      const u = (x - cx) / (wide * 1.35);
      const line = foot - wide * 0.3 * Math.min(1.4, u * u) - (noise2(x / Math.max(3, wide * 0.32), seed, 236) - 0.2) * Math.min(4, wide * 0.2);
      let stone = false;
      for (let y = y1; y >= y0; y--) {
        const i = y * w + x, k = i - y0 * w;
        if (this.owner[i] !== this.thing) continue;
        if (y > line) { this.px[i] = was[k]!; this.owner[i] = whose[k]!; continue; }
        stone = true;
        const up = line - y, weed = 1.5 + wide * 0.07;
        if (up < weed && hash2(x, y, 234) > up / weed) this.px[i] = hash2(x >> 1, y, 237) > 0.5 ? R.bush[0]! : hash2(x, y, 238) > 0.4 ? R.stone[0]! : R.bush[1]!;
      }
      if (!stone && Math.abs(u) > 1.02) continue;
      const at = Math.round(line) + 1, ring = (row: number, c: number) => { if (row > 0 && row < h && this.owner[row * w + x] === 0) this.px[row * w + x] = c; };
      if (noise2(x / 4 + sway, seed, 239) > 0.42) ring(at, R.foam);
      if (wide > 7 && noise2(x / 7 + sway, seed + 3, 240) > 0.5) ring(at + 2 + Math.round((1 - u * u) * 1.2), R.sea[4]!);
    }
  }

  /** The strip of shore under the picture: stones of every size on the shingle, laid far to near, bigger toward the viewer. */
  private pebbles(look: number): void {
    const brush = this.brush(look), { w, h } = this;
    const spots: { x: number; y: number; k: number }[] = [];
    for (let k = 0; k < 2600; k++) {
      const x = Math.floor(hash2(k, 1, 430) * w), y = Math.floor(h * 0.86 + hash2(k, 2, 430) * h * 0.17);
      if (this.kind(x, Math.min(h - 1, y)) === Kind.Shingle && fbm(x / 26, y / 9, 2, 431) > 0.4) spots.push({ x, y, k });
    }
    spots.sort((a, b) => a.y - b.y);
    for (const { x, y, k } of spots) {
      const near = clamp01((y - h * 0.88) / (h * 0.13)), big = hash2(k, 3, 430) ** 5;
      const r = 1 + near * 1.2 + big * (3 + near * 5);
      this.as(() => { this.plain.add(this.thing); pebble.paint(brush, x, y, optionsOf(pebble, undefined, { r, flat: 0.55 + hash2(k, 4, 430) * 0.25, tones: hash2(k, 5, 430) > 0.55 ? 'shingle' : 'stone' }), k); });
    }
  }

  /** A far boulder, too small for its lumps to show: one flat lump of three tones, pale on top and toward the light, dark under. */
  private pebbleRock(cx: number, foot: number, wide: number, wet: boolean, seed: number): void {
    const high = Math.max(1, wide * 0.8);
    for (let y = -Math.ceil(high); y <= 0; y++) for (let x = -Math.ceil(wide * 1.3); x <= Math.ceil(wide * 1.3); x++) {
      if ((x / (wide * 1.3)) ** 2 + ((y + high * 0.2) / high) ** 2 > 1 + 0.2 * (hash2(x + seed, y, 373) - 0.5)) continue;
      const top = y < -high * 0.45, lit = x * this.hour.side > 0;
      this.put(cx + x, foot + y, y === 0 ? (wet ? R.near[1]! : R.stone[0]!) : top && lit ? R.stone[3]! : top || lit ? R.stone[2]! : R.stone[1]!);
    }
  }

  /** The boulders standing in the water, as the picture shows them: the sea's pale bands curl round them. */
  private standing(rocks: readonly Rock[]): SeaStand[] {
    const out: SeaStand[] = [];
    for (const r of rocks) {
      if (!r.wet) continue;
      const at = this.project(r.p), wide = (LANTERN.lens * r.r * 1.5) / at.far;
      if (at.far > 40 && wide >= 9 && at.x > -20 && at.x < this.w + 20 && at.y < this.h) out.push({ x: at.x, y: at.y, r: wide, leg: false });
    }
    return out;
  }

  // ---- the lantern

  /**
   * The light across a round body of the lantern at `u` (-1 its left flank, 1 its right): flat reds, one bent border
   * between each two (rule 12). The brush shows in them: a few strokes a tone apart that run with the form (down a round
   * wall, or `along` a ring), the border between two reds hatched by them, and the deepest shade nearly black. No pale
   * stroke in the shade: that reads as rust.
   */
  private round(u: number, x: number, y: number, base = 0.5, along = false): number {
    const side = this.hour.side;
    const rim = u * side > 0.72 ? 0.3 : 0;
    const t = base + this.hour.face * 0.8 + u * side * 0.46 + rim * (this.hour.face < 0 ? 1.6 : 0) + (noise2(x / 60, y / 40, 401) - 0.5) * 0.16;
    // the strokes' columns close toward the flanks as the form turns
    const turn = Math.asin(Math.max(-1, Math.min(1, u))) * 40;
    const stroke = (along ? noise2(x / 16, y / 1.4, 411) : noise2(turn / 1.6, y / 16, 411)) - 0.5;
    const flat = clamp01(Math.round((t + stroke * 0.05) * 4) / 4);
    if (flat <= 0.25) return flat === 0 || t + stroke * 0.12 < 0.16 ? 0.07 : 0.18;
    // inside a flat red only the strongest strokes show, one tone toward the red next to it
    const near = t * 4 - Math.round(t * 4);
    return clamp01(flat + (Math.abs(stroke) > 0.25 && stroke * near > 0 ? Math.sign(stroke) * 0.07 : 0) + near * 0.06);
  }

  /** A level sheet of iron, `place` its named red: strokes along it a tone darker here and there. */
  private worn(place: number, x: number, y: number): number {
    const at = F.iron.indexOf(R.iron[place]!), stroke = noise2(x / 24, y / 1.6, 413);
    return F.iron[at - (at > 0 && stroke > 0.72 ? 1 : 0)]!;
  }

  /** How far a level ring's near edge hangs under its middle at row `y`, as a share of its half width: the eye looks down on what lies under the horizon and a little up at what is over it. */
  private flat(y: number): number {
    return (y - this.hz) * LANTERN_SHAPE.round;
  }

  /** A hoop round the lantern at row `y`, its far half or its near one: `thick` pixels, the lowest dark, a lit top on the light's side. */
  private hoop(y: number, r: number, front: boolean, thick: number, lit: number, dark: number): void {
    const flat = this.flat(y), at = LANTERN_SHAPE.x;
    for (let x = -r; x <= r; x += 0.5) {
      const dy = Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * r * flat * (front ? 1 : -1) + Math.sin(x / 23 + y) * 0.8;
      for (let d = 0; d < thick; d++) this.put(at + x, y + dy + d, d === 0 && x * this.hour.side > -r * 0.3 ? lit : dark);
    }
  }

  /** The posts of a railing standing on a ring at row `foot`: unevenly spaced, each leaning its own way. */
  private posts(foot: number, r: number, tall: number, front: boolean, step: number, wide: number, lit: number, dark: number): void {
    const flat = this.flat(foot);
    for (let i = 0, a = front ? 6 : 14; a < 177; i++, a += step + (hash2(i, front ? 1 : 2, 403) - 0.5) * 6) {
      const c = Math.cos((a * Math.PI) / 180), x = c * r, yb = foot + Math.sin((a * Math.PI) / 180) * r * flat * (front ? 1 : -1);
      const up = tall + 1 + hash2(i, 5, 405) * 2, tilt = (hash2(i, front ? 3 : 4, 404) - 0.5) * 0.07 + c * 0.05;
      // the railing's top ring is seen flatter than its foot
      const top = foot - tall + Math.sin((a * Math.PI) / 180) * r * this.flat(foot - tall) * (front ? 1 : -1) - (up - tall);
      for (let y = Math.round(top); y < yb; y++) for (let d = 0; d < wide; d++) this.put(LANTERN_SHAPE.x + x + (yb - y) * tilt + d, y, d === 0 && x * this.hour.side > -r * 0.3 ? lit : dark);
      if (front) for (let d = -1; d <= wide; d++) for (let e = 0; e < 2; e++) this.put(LANTERN_SHAPE.x + x + (yb - top) * tilt + d, top - e, dark);
    }
  }

  /**
   * The stone drum's top under the gallery, only its far edge in the picture: a pale floor of big flags and its iron
   * railing, standing over the shore.
   */
  private rim(): void {
    const cx = LANTERN_SHAPE.x, cy = 422, rx = 196, ry = 84, dark = R.iron[0]!;
    const edge = (x: number) => cy - ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
    this.as(() => {
      for (let x = cx - rx; x <= cx + rx; x++) for (let y = Math.round(edge(x)); y < this.h; y++) {
        const d = y - edge(x);
        // the kerb round it, then the flags in their rings
        const u = Math.atan2(y - cy, (x - cx) * 0.43) * 9, ring = Math.floor(d / 9), k = Math.floor(u + ring * 0.5);
        const joint = d % 9 < 1 || u + ring * 0.5 - k < 0.07;
        this.put(x, y, d < 1 ? R.stone[1]! : d < 4 ? R.shingle[3]! : joint ? R.stone[2]! : hash2(k, ring, 408) > 0.6 ? R.shingle[2]! : R.stone[4]!);
      }
    });
    this.as(() => {
      const tall = 17;
      for (const up of [tall, tall * 0.5]) for (let x = cx - rx; x <= cx + rx; x++) {
        const y = edge(x) - up + 2 + Math.sin(x / 17 + up) * 0.6;
        this.put(x, y, x < cx ? R.iron[2]! : dark); this.put(x, y + 1, dark);
      }
      for (let i = 0, x = cx - rx + 8; x < cx + rx; i++, x += 15 + hash2(i, 1, 409) * 7) for (let y = Math.round(edge(x) - tall - 1); y < edge(x) + 3; y++) { this.put(x, y, dark); this.put(x + 1, y, dark); }
    });
  }

  /**
   * The lantern, after the reference photograph and seen a little from above: the stone drum's railed top far under
   * it, the iron column's head on its brackets, the gallery as a thick plate with its railing, a low iron wall, the cage
   * of glass with the lens on its red drum, a fat cornice with teeth, the dome in gores round as a pot lid, the vent's
   * ball with its cap and the rod.
   */
  private lantern(): void {
    this.rim();
    this.cage = this.things + 1;
    const s = LANTERN_SHAPE, k = s.ring, fy = s.floor, { h } = this;
    const { glass, top } = this.plan.lantern;
    const mid = s.x;
    const iron = (u: number, x: number, y: number, base = 0.5, along = false) => tone(F.iron, this.round(u, x, y, base, along), x, y, 0);
    const dark = R.iron[0]!, bright = R.iron[3]!;
    const glassR = s.glassWide * k, corniceTop = glass.top - s.cornice * k, domeR = s.domeWide * k, domeH = s.dome * k;
    const bow = (x: number, r: number, y: number) => Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * r * this.flat(y);
    // the column's head, and the brackets from it out to the gallery's edge
    this.as(() => {
      for (let y = Math.round(fy); y < h; y++) {
        const half = k * (0.42 + 0.3 * Math.exp(-(y - fy) / 26));
        for (let x = -Math.ceil(half); x <= half; x++) this.put(s.x + x, y, iron(x / half, x, y, 0.3));
      }
    });
    this.as(() => {
      for (const [from, to] of [[-0.88, -0.44], [-0.62, -0.3], [-0.2, -0.1], [0.27, 0.13], [0.66, 0.32], [0.9, 0.45]] as const) for (let y = fy + 6; y < h + 6; y++) {
        const t = (y - fy - 6) / 74, x = s.x + k * (from + (to - from) * t * 1.15);
        for (let d = 0; d < 5; d++) this.put(x + d, y, d === 0 ? bright : d < 3 ? R.iron[2]! : dark);
      }
    });
    // the gallery's far railing, then its plate: the lit top, the thick lip with its lower edge dark
    this.as(() => {
      const lip = 11;
      for (let x = -k; x <= k; x++) {
        const b = bow(x, k, fy), low = bow(x, k, fy + lip);
        for (let y = Math.round(fy - b); y <= fy + low + lip; y++) {
          const down = y - (fy + b);
          this.put(mid + x, y, down < 0 ? (x * this.hour.side > -k * 0.35 + noise2(y / 7, 1, 402) * 12 ? this.worn(3, x, y) : this.worn(2, x, y)) : down < 2 ? R.iron[4]! : down > lip - 1 ? dark : iron(x / k, x, y, 0.36, true));
        }
      }
      // bolts in the lip
      for (let a = 12; a < 172; a += 9) { const x = Math.cos((a * Math.PI) / 180) * k; this.put(mid + x, fy + bow(x, k, fy) + 6, dark); this.put(mid + x + 1, fy + bow(x, k, fy) + 6, dark); }
    });
    const rail = s.rail * k;
    this.as(() => {
      this.posts(fy, k * 0.97, rail, false, 19, 2, R.iron[2]!, dark);
      for (const up of [rail, rail * 0.5]) this.hoop(fy - up, k * 0.97, false, 2, R.iron[2]!, dark);
    });
    // the low iron wall and the sill on it, where the lens stands
    this.as(() => {
      for (let x = -Math.ceil(glassR); x <= glassR; x++) {
        const foot = fy + bow(x, glassR, fy), sill = glass.bottom + bow(x, glassR, glass.bottom);
        for (let y = Math.round(glass.bottom - bow(x, glassR, glass.bottom)); y <= foot; y++) {
          const at = y - sill, plate = Math.abs(((Math.asin(Math.max(-1, Math.min(1, x / glassR))) * 5.5 + 40.2) % 1)) < 0.05;
          this.put(mid + x, y, at < 0 ? this.worn(1, x, y) : at < 2 ? R.iron[4]! : at < 4 || y > foot - 2 || plate ? dark : iron(x / glassR, x, y, 0.44));
        }
      }
    });
    this.as(() => this.panes(mid, glassR));
    this.as(() => {
      // the cornice: a fat ring bowed upward, a row of teeth under it
      const cr = s.corniceWide * k;
      for (let x = -Math.ceil(cr); x <= cr; x++) {
        const y0 = corniceTop + bow(x, cr, corniceTop), y1 = glass.top + 3 + bow(x, cr, glass.top);
        for (let y = Math.round(y0); y <= y1; y++) this.put(mid + x, y, y - y0 < 2 ? bright : y1 - y < 2 ? dark : iron(x / cr, x, y, 0.42, true));
      }
      for (let a = 8; a < 176; a += 7.5) {
        const x = Math.cos((a * Math.PI) / 180) * cr * 0.97, y1 = glass.top + 4 + bow(x, cr, glass.top), wide = 2 + Math.round(3 * Math.sin((a * Math.PI) / 180));
        for (let y = 0; y < 5; y++) for (let d = 0; d < wide; d++) this.put(mid + x + d, y1 + y, y === 4 ? dark : d === 0 || y === 0 ? R.iron[1]! : R.iron[x * this.hour.side > 0 ? 3 : 2]!);
      }
      // the dome: gores between bowed seams, lit in bands, a hair lopsided; it sits on the cornice's bow
      // (half a row at a time: the bow stretches the rows)
      for (let y = -Math.ceil(domeH); y <= 6; y += 0.5) {
        const half = domeR * Math.sqrt(Math.max(0, 1 - (Math.min(0, y) / domeH) ** 2)) * (1 + 0.04 * Math.sin((y / domeH) * 3));
        for (let x = -Math.ceil(half); x <= half; x++) {
          const at = corniceTop + y + bow(x, cr, corniceTop) * (1 + y / domeH);
          if (y > 0 && at > corniceTop + bow(x, cr, corniceTop) - 1) continue;
          const u = x / (half || 1);
          const seam = Math.abs(Math.sin(Math.asin(Math.max(-1, Math.min(1, u))) * 4 + 0.3)) < 0.07;
          this.put(mid + x + 1, at, seam ? dark : iron(u, x, at, 0.44 - (y / domeH) * 0.06));
        }
      }
      // the vent: a neck, a ball, a peaked cap, the rod
      const neck = corniceTop - domeH, ball = s.ball * k;
      for (let y = -Math.round(ball); y <= 1; y++) {
        const t = -y / ball;
        const half = t < 0.28 ? 0.1 * k : t < 0.68 ? 0.14 * k : 0.18 * k * (1 - (t - 0.68) / 0.32) + 1;
        for (let x = -Math.ceil(half); x <= half; x++) this.put(mid + x + 1, neck + y, t > 0.66 && t < 0.72 ? dark : iron(x / half, x, y, 0.42));
      }
      for (let y = top - 3; y < neck - ball; y++) this.put(mid + 1, y, dark);
    });
    // the railing's near half, over everything
    this.as(() => {
      this.posts(fy, k * 0.97, rail, true, 17, 3, bright, dark);
      for (const up of [rail, rail * 0.5]) this.hoop(fy - up, k * 0.97, true, 3, bright, dark);
    });
  }

  /** Whether a pixel, from the lens's middle, lies in its beehive. */
  private brassAt(x: number, y: number, lensW: number, lensH: number): boolean {
    return Math.abs(y) <= lensH && Math.abs(x) <= lensW * (1 - Math.abs(y / lensH) ** 2.6) ** 0.55;
  }

  /**
   * The lens in the glass: a brass beehive of glass rings, fat in the middle and closing to its top and foot, a bull's
   * eye in its belt, three brass ribs down it; it stands on a red iron drum.
   */
  private lens(mid: number, glassR: number): void {
    const { glass } = this.plan.lantern, { hour } = this;
    const high = glass.bottom - glass.top;
    const { light } = this.plan, lensH = high * 0.375, lensW = glassR * 0.43;
    const lensY = light.y;
    const lit = lampLit(this.brush(0));
    for (let y = -Math.ceil(lensH); y <= lensH; y++) {
      const v = y / lensH, half = lensW * (1 - Math.abs(v) ** 2.6) ** 0.55 + (Math.abs(v) < 0.2 ? 1 : 0);
      const ring = Math.floor((y + lensH) / 3), seam = (y + Math.ceil(lensH)) % 3 === 0, belt = Math.abs(v) < 0.2;
      for (let x = -Math.ceil(half); x <= half; x++) {
        const u = x / Math.max(1, half), rim = Math.abs(x) > half - 1.2, rib = !belt && (Math.abs(Math.abs(u) - 0.52) < 0.07 || Math.abs(u) < 0.05);
        // the bull's eye: a round glass in the belt's middle
        const eye = Math.hypot(x, y * 1.1) / (lensH * 0.24);
        let c: number;
        if (eye < 0.5) c = lit ? R.ember[5]! : R.shingle[R.shingle.length - 1]!;
        else if (eye < 1) c = lit ? R.ember[4]! : R.dry[R.dry.length - 1]!;
        else if (eye < 1.25) c = lit ? R.ember[3]! : R.dry[0]!;
        // the burning lamp shows through the rings round the eye: two round steps, each ring's seam and the ribs a step darker
        else if (lit && eye < 3.1 && !rim) c = R.ember[(eye < 2.1 ? 3 : 2) - (rib || seam ? 1 : 0)]!;
        else if (rim || rib || (seam && !belt)) c = R.dry[0]!;
        else c = tone(F.dry, clamp01(0.6 + u * hour.side * 0.42 + (ring % 2 === 0 ? 0.12 : -0.08)), x, y, 0);
        this.put(mid + x, lensY + y, c);
      }
    }
    // the drum: its round top, its body
    const drum = lensW * 1.35, topY = lensY + lensH - 1, footY = glass.bottom - 4;
    for (let x = -Math.ceil(drum); x <= drum; x++) {
      const round = Math.sqrt(Math.max(0, 1 - (x / drum) ** 2)) * drum;
      for (let y = Math.round(topY - round * this.flat(topY)); y <= footY + round * this.flat(footY); y++) {
        const down = y - (topY + round * this.flat(topY));
        if (this.brassAt(x, y - lensY, lensW, lensH)) continue;
        this.put(mid + x, y, Math.abs(x) > drum - 1 || (down >= 0 && down < 1) ? R.iron[0]! : down < 0 ? this.worn(3, x, y) : tone(F.iron, this.round(x / drum, x, y, 0.5), x, y, 0));
      }
    }
  }

  /**
   * The cage of glass: the sky and the sea show through it a tone darker, the far uprights and the brass lens on its red
   * drum stand inside, pale slants of shine lie on the panes, and over them the near uprights and the bar round the middle.
   */
  private panes(mid: number, glassR: number): void {
    const { glass } = this.plan.lantern, { hour } = this;
    const high = glass.bottom - glass.top, sky = F.sky, seaRun = F.sea;
    const bow = (x: number, y: number) => Math.sqrt(Math.max(0, 1 - (x / glassR) ** 2)) * glassR * this.flat(y);
    // what is behind the glass, two places darker along its own run; anything else behind it goes to the sea's shade
    // (by the picture's own columns, so none is darkened twice)
    for (let y = glass.top - 6; y < glass.bottom; y++) for (let sx = Math.ceil(mid - glassR + 1); sx <= mid + glassR - 1; sx++) {
      if (y >= glass.bottom - bow(sx - mid, glass.bottom)) continue;
      const c = this.at(sx, y);
      const skyAt = sky.indexOf(c), seaAt = seaRun.indexOf(c), rock = F.stone.indexOf(c);
      this.put(sx, y, c === R.moon[0] ? c : skyAt >= 0 ? sky[Math.max(0, skyAt - 2)]! : seaAt >= 0 ? seaRun[Math.max(0, seaAt - 2)]! : rock >= 0 ? F.stone[Math.max(0, rock - 2)]! : F.iron.includes(c) ? c : seaRun[Math.min(seaRun.length - 1, 3)]!);
    }
    const upright = (a: number, i: number, front: boolean): void => {
      const x = Math.cos((a * Math.PI) / 180) * glassR, thin = hash2(i, 7, 406) > 0.6 ? 1 : 0;
      const y0 = glass.top + bow(x, glass.top) * (front ? 1 : -1), y1 = glass.bottom + bow(x, glass.bottom) * (front ? 1 : -1);
      const wide = front ? (Math.abs(x) > glassR * 0.9 ? 3 : 5 - thin) : 3;
      for (let y = Math.round(y0); y < y1 + (front ? 1 : 0); y++) {
        const at = mid + x - wide / 2, collar = front && (y - y0 < 4 || y1 - y < 4) ? 1 : 0;
        for (let d = -collar; d < wide + collar; d++) this.put(at + d, y, d <= 0 || d >= wide - 1 ? R.stone[front ? 0 : 1]! : d === (hour.side < 0 ? 1 : wide - 2) ? R.shingle[front ? 2 : 1]! : R.stone[2]!);
      }
    };
    // the bar round the middle of the panes
    const bar = (front: boolean): void => {
      const y0 = glass.top + high * 0.27;
      for (let x = -Math.ceil(glassR); x <= glassR; x++) { const y = y0 + bow(x, y0) * (front ? 1 : -1); this.put(mid + x, y, R.shingle[front ? 2 : 1]!); this.put(mid + x, y + 1, R.stone[1]!); }
    };
    // the roof's underside, seen a little from below, boarded
    for (let x = -Math.ceil(glassR); x <= glassR; x++) for (let y = glass.top - 4 + bow(x, glass.top); y <= glass.top - bow(x, glass.top); y++) this.put(mid + x, y, Math.abs(x - (y - glass.top) * x * 0.02) % 13 < 1 ? R.iron[1]! : R.iron[y > glass.top - bow(x, glass.top) - 2 ? 1 : 0]!);
    [28, 57, 84, 118, 149].forEach((a, i) => upright(a, i + 20, false));
    bar(false);
    this.lens(mid, glassR);
    // the panes' shine: two parallel slants across one pane, a broad one and a thin one, cut by its posts
    if (!hour.night) for (let y = glass.top + 14; y < glass.bottom; y++) for (const [from, wide] of [[-34, 5], [-24, 2]] as const) for (let d = 0; d < wide; d++) {
      const x = from + (glass.bottom - 34 - y) * 0.42 + d - 44, c = this.at(mid + x, y);
      if (x > -76 && x < -61 && (sky.includes(c) || seaRun.includes(c))) this.put(mid + x, y, skyAtOf(sky, seaRun, c));
    }
    [2, 24, 47, 72, 101, 128, 153, 178].forEach((a, i) => upright(a, i, true));
    bar(true);
  }

  // ---- the pictures

  private painted(look: number): Bitmap {
    const bitmap = createBitmap(this.w, this.h);
    this.px = bitmap.pixels;
    this.owner = new Uint16Array(this.w * this.h);
    this.things = 0;
    this.live.on = look === 0;
    const rocks = this.rocks();
    this.stands = this.standing(rocks);
    this.paintSky();
    // the sea of the kit (after the Phatt dock), its bands curling round the boulders, the light on it
    sea.paint(this.brush(look), this.seaGround(), this.seaOptions(), 0);
    this.paintLand();
    rings.paint(this.brush(look), this.seaGround(), this.seaOptions(), 0);
    this.seaLights();
    this.pebbles(look);
    this.placeRocks(look, rocks);
    // the live water is held to what shows before the grain; the lantern laid after it hides what lies under it
    const seen = this.px.slice();
    grain(this.px, this.w, GRAIN_RUNS, { seed: 420, strength: 0.2 });
    const grained = this.px.slice();
    this.lantern();
    this.outline();
    if (look === 0) this.water = this.live.seal({ width: this.w, height: this.h, pixels: seen }, (i) => this.px[i] !== grained[i]);
    this.live.on = false;
    return bitmap;
  }

  frames(band: number): { frames: Bitmap[]; fore: Overlay } {
    return paintLooks(LANTERN_FRAMES, this.sky, Math.min(band, this.hz + 1), (look) => this.painted(look));
  }

  /** A colour `places` lighter along its own run, as lit air over it shows it. -1 for a colour of no run (a light, the ink, the open sea and sky). */
  private lifted(c: number, places: number): number {
    for (const run of this.liftRuns) {
      const at = run.indexOf(c);
      if (at >= 0) return run[Math.min(run.length - 1, at + places)]!;
    }
    return -1;
  }

  /** A colour of the lantern's cage in the lamp's warm light: its iron goes to the embers' dark reds and its pale bars to their oranges, a step hotter near the lamp. -1 for any other colour. */
  private warmed(c: number, near: boolean): number {
    const iron = F.iron.indexOf(c);
    if (iron >= 0) return F.ember[Math.round((iron / (F.iron.length - 1)) * 3) + (near ? 3 : 1)]!;
    for (const run of [F.stone, F.shingle]) {
      const at = run.indexOf(c);
      if (at >= 0) return F.ember[near ? 4 + Math.round((at / (run.length - 1)) * 4) : 2 + Math.round((at / (run.length - 1)) * 3)]!;
    }
    return -1;
  }

  /**
   * The beam: one flat wedge of lit air from the lens out over the island to the left, near the eye's level, palest
   * where it leaves the lamp and thinning out over the sea. The open sea and sky under it (and what shows through the
   * glass) take the beam's own flat steps, a core and an edge; a thing in it goes lighter along its own run. Its two
   * edges are clean lines, so it reads as a beam and never as haze on the water.
   */
  private beam(put: (x: number, y: number, c: number) => void, look: number): void {
    const { w, h } = this, { x: lx, y: ly } = this.plan.light, run = this.beamRun;
    for (let x = 0; x < lx - 3; x++) {
      const d = (lx - x) / lx, mid = ly - 1 - d * 30, half = 3 + d * 21 + look;
      for (let y = Math.round(mid - half); y <= mid + half; y++) {
        if (y < 0 || y >= h) continue;
        const edge = Math.abs(y - mid) / half, core = edge < 0.45;
        const under = this.px[y * w + x]!, sky = F.sky.includes(under);
        // each step of the beam ends raggedly, as a brush would leave it
        const strength = 1 - d * 0.7 + (hash2(x >> 2, y >> 1, 433) - 0.5) * 0.07;
        const c = sky || F.sea.includes(under)
          ? run[Math.max(0, Math.round(strength * (core ? run.length - 1 : run.length - 3)))]!
          : this.lifted(under, (core ? 3 : 2) + (d < 0.3 ? 2 : d < 0.55 ? 1 : 0));
        if (c >= 0) put(x, y, c);
      }
    }
  }

  /**
   * The lamp lights its own cage: the bars, the cornice's underside and the rail round it go warm in two flat rings,
   * and a third ring beyond them lighter along its own colours. Only the lantern's own things: a boulder in the
   * shallows behind it stays in the night.
   */
  private glow(bitmap: Bitmap, put: (x: number, y: number, c: number) => void, look: number): void {
    const { w, h } = this, { x: lx, y: ly } = this.plan.light;
    // the rings are measured in the lantern's own size: the near one reaches the bars beside the lens, the far one the cornice and the rail
    const k = this.plan.lantern.ring / 100, reach = 96 * k;
    for (let dy = -Math.ceil(reach / 0.85); dy <= reach / 0.85; dy++) for (let dx = -Math.ceil(reach); dx <= reach; dx++) {
      const far = (Math.hypot(dx, dy * 0.85) + (hash2((lx + dx) >> 1, (ly + dy) >> 1, 432) - 0.5) * 5 - look) / k;
      const x = lx + dx, y = ly + dy;
      if (far > 94 || x < 0 || y < 0 || x >= w || y >= h || this.owner[y * w + x]! < this.cage) continue;
      const base = this.px[y * w + x]!, beamed = bitmap.pixels[y * w + x]!;
      // the beam's lit air behind the glass stays the beam's: only the cage's own iron and bars go warm
      if (beamed !== 0 && (F.sea.includes(base) || F.sky.includes(base))) continue;
      const under = beamed || base;
      const c = far < 66 ? this.warmed(under, far < 36) : this.lifted(under, 2);
      if (c >= 0) put(x, y, c);
    }
  }

  /**
   * The light in the lens. By day the sun's glint on the brass: a small star. At dusk and night the lamp burns: a hot
   * core with long thin rays, the kit's warm light on the lantern's iron round it, and its beam, one flat pale wedge
   * out over the island to the left. A frame for each flicker.
   */
  light(): Overlay {
    const { w, h, plan, hour } = this;
    const burns = lampLit(this.brush(0));
    const { x: lx, y: ly } = plan.light;
    return cropTogether(Array.from({ length: LIGHT_LOOKS }, (_, look) => {
      const bitmap = createBitmap(w, h);
      const put = (x: number, y: number, c: number) => {
        const px = Math.round(x), py = Math.round(y);
        if (px >= 0 && py >= 0 && px < w && py < h) bitmap.pixels[py * w + px] = c;
      };
      if (burns) {
        if (hour.night) this.beam(put, look);
        this.glow(bitmap, put, look);
        const brush: KitBrush = {
          ...this.brush(look), put,
          under: (x, y) => {
            const px = Math.round(x), py = Math.round(y);
            if (px < 0 || py < 0 || px >= w || py >= h) return undefined;
            const i = py * w + px;
            return { colour: this.px[i]!, thing: this.owner[i] !== 0 };
          },
        };
        lamp.paint(brush, lx, ly - 3, optionsOf(lamp, undefined, { reach: 58 + look * 3, water: 0, lantern: false }), look);
      }
      // the core and its rays
      const long = burns ? 22 + look * 3 : 9 + look;
      for (let r = 0; r <= long; r++) for (const [dx, dy, share] of [[1, 0, 1], [-1, 0, 1], [0, 1, 0.6], [0, -1, 0.6], [0.72, 0.5, 0.4], [-0.72, 0.5, 0.4], [0.72, -0.5, 0.4], [-0.72, -0.5, 0.4]] as const) {
        if (r > long * share) continue;
        put(lx + dx * r, ly + dy * r, r < 4 ? R.ember[5]! : r < long * share * 0.5 ? R.ember[4]! : R.ember[3]!);
      }
      const core = burns ? 5 : 2;
      for (let y = -core; y <= core; y++) for (let x = -core - 1; x <= core + 1; x++) if ((x / (core + 1)) ** 2 + (y / core) ** 2 <= 1) put(lx + x, ly + y, R.ember[5]!);
      return bitmap;
    }));
  }
}

/** Paints the lantern over the island of `world` as planned, for one hour of the sky. */
export function paintLantern(world: World, plan: LanternPlan, phase: SkyPhase): LanternPicture {
  const p = new LanternPainter(world, plan, phase);
  const clouds = LANTERN_CLOUDS.map(({ at, spec }) => ({ x: at[0], y: at[1], bitmap: p.cloud(spec) }));
  const { frames, fore } = p.frames(Math.max(...clouds.map((c) => c.y + c.bitmap.height)));
  return { palette: p.palette, frames, fore, clouds, light: p.light(), water: p.water! };
}
