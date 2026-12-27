import { paintSky as paintKeriSky } from './kit/sky.ts';
import { LANTERN_SHAPE, LANTERN_WAY, lanternGround, type LanternPlan } from '../../../../core/layout/lantern.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { createBitmap, type Bitmap } from '../bitmap.ts';
import { cropTogether, type Overlay } from '../pack.ts';
import { clamp01 } from '../paint/ease.ts';
import { paintLooks, SkyMask, swing } from '../paint/motion.ts';
import { LiveRecorder, type LiveWater } from '../paint/live.ts';
import { grain } from '../paint/grain.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { STAR_SKY, starField } from '../paint/stars.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { seaRock, type SeaRock } from './seaRock.ts';
import { KERI_HOURS, scenePalette, tone, type Hour } from './keriPalette.ts';
import { optionsOf, type KitBrush } from './kit/kit.ts';
import { lampLit } from './kit/lights.ts';
import { rings, sea, type SeaGround, type SeaOptions } from './kit/water.ts';
import { KIT_WOOD } from './kit/wood.ts';

/**
 * The picture of the main menu (ft_1_07): the lantern of Keri's lighthouse over the open sea south-west of it, seen from
 * the air a little over its glass. Pixel art painted back to front as the docks are (d111): the bare sky (its clouds are
 * their own pictures and drift over it), the sea of the kit down to the picture's foot with rocks standing in it and no
 * land at all, and before it all the lantern: an iron pot of a dome on a cage of glass, its lens inside, its gallery and rail, as large as the picture
 * is high (in every scene the lighthouse is drawn grand). The hour changes the colours, not the drawing; only the moon,
 * the stars, the glints and the light in the lens are drawn for an hour.
 */

/**
 * Keri's shared palette and what only this view has. The iron is the crossroads' own, from a darker foot to a paler
 * edge, for the lantern is the picture's largest thing. The lens is brass in the meadow's dry gold, the glass's frame in
 * the shingle's greys. The crag is the rocks': nearly black with a violet turn, to a cool pale grey.
 */
const SHARED = scenePalette({
  iron: [0x1a0a12, 0x481816, 0x802c20, 0xac4e32, 0xe49c62],
  crag: [0x120e18, 0x2e2836, 0x625c6c, 0x9a9ca6, 0xdce2e0],
  wood: KIT_WOOD,
}, ['dry', 'far', 'shingle', 'stone', 'near'], { sky: 6 }); // the finest sky the palette's 256 places leave room for
const R = SHARED.run;
const F = SHARED.fine;

/** The runs the grain of scanned paint goes over: not the sky (its tones lie far apart at dusk; the room taught that grain there reads as noise), not the clouds, not the lights. */
const GRAIN_RUNS = [F.dry, F.shingle, F.stone, F.wood];

export function lanternPalette(phase: SkyPhase): readonly number[] {
  return SHARED.at(phase);
}

/** The picture's runs, for the art tools and the rules' test. */
export const lanternRuns = (): Readonly<Record<string, readonly number[]>> => F;

/** The looks of the sea and the pennant in one gust's loop. */
export const LANTERN_FRAMES = 4;
/** The light in the lens: how many looks its glow has. */
export const LIGHT_LOOKS = 3;

/** The moon's place in the night's sky: over the open sea, clear of the scroll of names, which covers the picture's left in the game. */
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

/**
 * The rocks out in the water, ours: where any lies off Keri's shore is not known. In groups that lean one way, a big one
 * with small ones by it; far teeth under the horizon, one stack far too tall where the scroll of names and the lantern leave the
 * sea open, and large ones cut by the picture's foot. Far to near.
 */
const SEA_ROCKS: readonly SeaRock[] = [
  { x: 262, foot: 176, wide: 9, high: 8, lean: 0.6, dip: 0.2, seed: 1 },
  { x: 277, foot: 178, wide: 14, high: 14, lean: 0.7, dip: 0.2, seed: 2 },
  { x: 294, foot: 179, wide: 6, high: 4, lean: 0.4, dip: 0.2, seed: 3 },
  { x: 626, foot: 184, wide: 13, high: 17, lean: -0.5, dip: -0.2, seed: 4 },
  { x: 610, foot: 186, wide: 7, high: 5, lean: -0.6, dip: -0.2, seed: 5 },
  { x: 96, foot: 206, wide: 18, high: 13, lean: 0.6, dip: 0.24, seed: 6 },
  { x: 118, foot: 209, wide: 8, high: 6, lean: 0.5, dip: 0.24, seed: 7 },
  { x: 316, foot: 241, wide: 21, high: 30, lean: 0.8, dip: 0.34, seed: 8 },
  { x: 290, foot: 247, wide: 20, high: 70, lean: 0.6, dip: 0.34, seed: 9 },
  { x: 263, foot: 252, wide: 19, high: 15, lean: 0.8, dip: 0.34, seed: 10 },
  { x: 329, foot: 254, wide: 12, high: 9, lean: 0.6, dip: 0.3, seed: 11 },
  { x: 20, foot: 268, wide: 24, high: 24, lean: 0.6, dip: 0.26, seed: 12 },
  { x: 48, foot: 274, wide: 12, high: 9, lean: 0.7, dip: 0.26, seed: 13 },
  { x: 628, foot: 288, wide: 26, high: 34, lean: -0.6, dip: -0.28, seed: 14 },
  { x: 606, foot: 294, wide: 13, high: 11, lean: -0.7, dip: -0.28, seed: 15 },
  { x: 150, foot: 318, wide: 34, high: 24, lean: 0.7, dip: 0.24, seed: 16 },
  { x: 346, foot: 372, wide: 40, high: 58, lean: 0.7, dip: 0.42, seed: 17, near: 1 },
  { x: 278, foot: 376, wide: 50, high: 46, lean: 0.8, dip: 0.42, seed: 21, near: 1 },
  { x: 238, foot: 352, wide: 15, high: 12, lean: 0.8, dip: 0.3, seed: 19 },
];

/** How a surface of the lantern stands to the lamp in it: turned away from it (its outside), upright and facing it (far posts and rail), or level, lit in a round pool (its floors, and the roof seen from below). */
const enum Facing { Away = 0, Upright = 1, Floor = 2, Roof = 3 }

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
  private px: Uint8Array = new Uint8Array(0);
  /** Which thing painted each pixel (0 the sky, the sea and the bare ground): the ink outlines go where things meet. */
  private owner: Uint16Array = new Uint16Array(0);
  private thing = 0;
  /** How each pixel's surface stands to the lamp (`Facing`), and what is being painted now. */
  private facing: Uint8Array = new Uint8Array(0);
  private face: Facing = Facing.Away;
  /** The runs lit air lifts a colour along. */
  private readonly liftRuns: readonly (readonly number[])[] = [F.iron, F.crag, F.stone, F.shingle, F.dry, F.wood, F.far, F.near];
  /** The blues of the night's air and water: the beam's lit air takes its colours from these, never from the clouds' greys. */
  private readonly airRun: readonly number[] = [...F.sky, ...F.sea];
  /** The first thing of the lantern: what is numbered from here on is the lantern's own iron and glass. */
  private cage = 0;
  private things = 0;
  /** What moves on the water, recorded in the first look (`paint/live.ts`). */
  private readonly live: LiveRecorder;
  water: LiveWater | null = null;
  private readonly darkest = new Map<number, number>();
  private readonly lit = new Map<number, number>();

  constructor(private readonly plan: LanternPlan, phase: SkyPhase) {
    this.w = plan.fine.w;
    this.h = plan.fine.h;
    this.hz = plan.horizon;
    this.hour = { ...KERI_HOURS[phase], ...LIGHT[phase] };
    this.palette = lanternPalette(phase);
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

  /** Paints surfaces that stand so to the lamp. */
  private toLamp(face: Facing, draw: () => void): void {
    const was = this.face;
    this.face = face;
    draw();
    this.face = was;
  }

  /** The ink line of the 1991 game: where a thing lies over what was painted before it, its edge pixel takes the darkest tone of its own colour; at night the moon catches its top and its left edge. */
  private outline(): void {
    const { w, h, px, owner } = this;
    const edge: number[] = [], rim: number[] = [];
    const moonlit = this.hour.night;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, a = owner[i]!;
      if (a === 0 || a < this.cage) continue;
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
    this.facing[y * this.w + x] = this.face;
    this.sky.put(y * this.w + x);
  }

  private at(x: number, y: number): number {
    x = Math.round(x); y = Math.round(y);
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.px[y * this.w + x]!;
  }

  private brush(look: number): KitBrush {
    return {
      put: (x, y, c) => this.put(x, y, c), run: R, fine: F, hour: this.hour, side: this.hour.side,
      sway: (phase) => swing(look, LANTERN_FRAMES, phase), beat: look / LANTERN_FRAMES, live: this.live,
      under: (x, y) => {
        const px = Math.round(x), py = Math.round(y);
        if (px < 0 || py < 0 || px >= this.w || py >= this.h) return undefined;
        const i = py * this.w + px;
        return { colour: this.px[i]!, thing: this.owner[i] !== 0 || py <= this.hz };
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

  /** The sea's ground for the kit's water: open water everywhere, paler where it shoals round the rocks. */
  private seaGround(): SeaGround {
    const { w, h, hz } = this;
    return {
      width: w,
      height: h,
      horizon: hz,
      glint: this.hour.glint,
      stands: SEA_ROCKS.filter((r) => r.foot > 200 && r.wide > 12 && r.foot < h).map((r) => ({ x: r.x, y: r.foot, r: r.wide, leg: false })),
      place: (x, y) => {
        const at = lanternGround(x, y);
        if (!at) return null;
        const off = Math.min(...SEA_ROCKS.map((r) => (Math.hypot(x - r.x, (y - r.foot) * 2.4) - r.wide) / (4 + r.wide * 0.4)));
        return { shore: 0.6 + Math.max(0, off + (noise2(x / 13, y / 5, 463) - 0.5) * 1.4), gx: at.x / 5, gz: at.y / 5 };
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
    for (let gy = hz + 2; gy < hz + 120; gy++) for (let gx = Math.max(0, hour.glint - 110); gx < Math.min(w, hour.glint + 110); gx++) {
      if (this.owner[gy * w + gx] !== 0) continue;
      const near = Math.exp(-(((gx - hour.glint) / (9 + (gy - hz) * 0.45)) ** 2));
      if (hash2(gx, gy, 341) > 1 - 0.3 * near * (1 - (gy - hz) / 120)) {
        const glint = hour.night ? R.moon[0]! : R.cloud[0]!, beat = hash2(gx, gy, 342);
        this.live.glint(gx, gy, glint, beat);
        if (hash2(gx, gy, 343) > 0.4) this.live.glint(gx + 1, gy, glint, beat);
      }
    }
  }

  cloud(spec: CurlSpec): Bitmap {
    return tintedCloud(spec, LANTERN_WAY, R.cloud);
  }

  // ---- the rocks

  private placeRocks(look: number): void {
    for (const r of SEA_ROCKS) this.as(() => this.lapped(r, look, () => seaRock((x, y, c) => this.put(x, y, c), F.crag, this.hour.side || -1, r)));
  }

  /**
   * The sea at a rock's foot: what `draw` paints is cut by a waterline that lifts at the rock's ends and runs in and out
   * of its beds (never level), and along it the water breaks in a broken line of foam, a paler stroke a little out.
   */
  private lapped({ x: cx, foot, wide, high, seed }: SeaRock, look: number, draw: () => void): void {
    const { w, h } = this, x0 = Math.max(0, Math.floor(cx - wide * 1.8)), x1 = Math.min(w - 1, Math.ceil(cx + wide * 1.8));
    const y0 = Math.max(0, Math.floor(foot - high * 1.2)), y1 = Math.min(h - 1, foot);
    const was = this.px.slice(y0 * w, (y1 + 1) * w), whose = this.owner.slice(y0 * w, (y1 + 1) * w);
    draw();
    const sway = swing(look, LANTERN_FRAMES, seed * 0.13) * 0.5;
    for (let x = x0; x <= x1; x++) {
      const u = (x - cx) / wide;
      const line = foot - wide * 0.2 * Math.min(1.3, u * u) - (noise2(x / Math.max(3, wide * 0.25), seed, 236) - 0.2) * Math.min(5, wide * 0.2);
      let stone = false;
      for (let y = y1; y >= y0; y--) {
        const i = y * w + x, k = i - y0 * w;
        if (this.owner[i] !== this.thing) continue;
        if (y > line) { this.px[i] = was[k]!; this.owner[i] = whose[k]!; } else { stone = true; break; }
      }
      if (!stone && Math.abs(u) > 1.12) continue;
      const at = Math.round(line) + 1;
      const lay = (row: number, c: number): void => { if (row > 0 && row < h && this.owner[row * w + x] === 0) this.px[row * w + x] = c; };
      if (noise2(x / 4 + sway, seed, 239) > 0.36) lay(at, R.foam);
      if (wide > 12 && noise2(x / 5 + sway, seed + 5, 241) > 0.62) lay(at + 1, R.foam);
      if (wide > 7 && noise2(x / 7 + sway, seed + 3, 240) > 0.45) lay(at + 2 + Math.round((1 - u * u) * 1.2), R.sea[4]!);
    }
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
   * The lantern, after the reference photograph and seen a little from above: the iron column's head on its brackets, the gallery as a thick plate with its railing, a low iron wall, the cage
   * of glass with the lens on its red drum, a fat cornice with teeth, the dome in gores round as a pot lid, the vent's
   * ball with its cap and the rod.
   */
  private lantern(): void {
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
    this.as(() => this.toLamp(Facing.Upright, () => {
      this.posts(fy, k * 0.97, rail, false, 19, 2, R.iron[2]!, dark);
      for (const up of [rail, rail * 0.5]) this.hoop(fy - up, k * 0.97, false, 2, R.iron[2]!, dark);
    }));
    // the low iron wall and the sill on it, where the lens stands
    this.as(() => {
      for (let x = -Math.ceil(glassR); x <= glassR; x++) {
        const foot = fy + bow(x, glassR, fy), sill = glass.bottom + bow(x, glassR, glass.bottom);
        for (let y = Math.round(glass.bottom - bow(x, glassR, glass.bottom)); y <= foot; y++) {
          const at = y - sill, plate = Math.abs(((Math.asin(Math.max(-1, Math.min(1, x / glassR))) * 5.5 + 40.2) % 1)) < 0.05;
          this.face = at < 0 ? Facing.Floor : Facing.Away;
          this.put(mid + x, y, at < 0 ? this.worn(1, x, y) : at < 2 ? R.iron[4]! : at < 4 || y > foot - 2 || plate ? dark : iron(x / glassR, x, y, 0.44));
        }
      }
      this.face = Facing.Away;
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
        // the burning lamp shows through all the rings: round steps from the eye out, each ring's seam and the ribs a step darker
        else if (lit) c = R.ember[rim ? 0 : (eye < 2 ? 3 : eye < 3.2 ? 2 : 1) - (rib || seam ? 1 : 0)]!;
        else if (rim || rib || (seam && !belt)) c = R.dry[0]!;
        else c = tone(F.dry, clamp01(0.6 + u * hour.side * 0.42 + (ring % 2 === 0 ? 0.12 : -0.08)), x, y, 0);
        this.put(mid + x, lensY + y, c);
      }
    }
    this.drum(mid, lensY, lensW, lensH);
  }

  /** The red iron drum the lens stands on: its round top, its body. */
  private drum(mid: number, lensY: number, lensW: number, lensH: number): void {
    const { glass } = this.plan.lantern;
    const drum = lensW * 1.35, topY = lensY + lensH - 1, footY = glass.bottom - 4;
    for (let x = -Math.ceil(drum); x <= drum; x++) {
      const round = Math.sqrt(Math.max(0, 1 - (x / drum) ** 2)) * drum;
      for (let y = Math.round(topY - round * this.flat(topY)); y <= footY + round * this.flat(footY); y++) {
        const down = y - (topY + round * this.flat(topY));
        if (this.brassAt(x, y - lensY, lensW, lensH)) continue;
        this.face = down < 0 ? Facing.Floor : Facing.Away;
        this.put(mid + x, y, Math.abs(x) > drum - 1 || (down >= 0 && down < 1) ? R.iron[0]! : down < 0 ? this.worn(3, x, y) : tone(F.iron, this.round(x / drum, x, y, 0.5), x, y, 0));
      }
    }
    this.face = Facing.Away;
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
      this.face = this.facing[y * this.w + sx] as Facing;
      const skyAt = sky.indexOf(c), seaAt = seaRun.indexOf(c), rock = F.crag.indexOf(c);
      this.put(sx, y, c === R.moon[0] ? c : skyAt >= 0 ? sky[Math.max(0, skyAt - 2)]! : seaAt >= 0 ? seaRun[Math.max(0, seaAt - 2)]! : rock >= 0 ? F.crag[Math.max(0, rock - 2)]! : F.iron.includes(c) ? c : seaRun[Math.min(seaRun.length - 1, 3)]!);
    }
    this.face = Facing.Away;
    const upright = (a: number, i: number, front: boolean): void => {
      const x = Math.cos((a * Math.PI) / 180) * glassR, thin = hash2(i, 7, 406) > 0.6 ? 1 : 0;
      const y0 = glass.top + bow(x, glass.top) * (front ? 1 : -1), y1 = glass.bottom + bow(x, glass.bottom) * (front ? 1 : -1);
      const wide = front ? (Math.abs(x) > glassR * 0.9 ? 3 : 5 - thin) : 3;
      for (let y = Math.round(y0); y < y1 + (front ? 1 : 0); y++) {
        const at = mid + x - wide / 2, collar = front && (y - y0 < 4 || y1 - y < 4) ? 1 : 0;
        // of a near post only the edge toward the lamp is lit: its lit face looks away from the viewer
        for (let d = -collar; d < wide + collar; d++) this.toLamp(!front || (x < 0 ? d >= wide - 2 : d < 2) ? Facing.Upright : Facing.Away, () => this.put(at + d, y, d <= 0 || d >= wide - 1 ? R.stone[front ? 0 : 1]! : d === (hour.side < 0 ? 1 : wide - 2) ? R.shingle[front ? 2 : 1]! : R.stone[2]!));
      }
    };
    // the bar round the middle of the panes
    const bar = (front: boolean): void => {
      const y0 = glass.top + high * 0.27;
      for (let x = -Math.ceil(glassR); x <= glassR; x++) { const y = y0 + bow(x, y0) * (front ? 1 : -1); this.put(mid + x, y, R.shingle[front ? 2 : 1]!); this.put(mid + x, y + 1, R.stone[1]!); }
    };
    // the roof's underside, seen a little from below, boarded
    this.toLamp(Facing.Roof, () => { for (let x = -Math.ceil(glassR); x <= glassR; x++) for (let y = glass.top - 4 + bow(x, glass.top); y <= glass.top - bow(x, glass.top); y++) this.put(mid + x, y, Math.abs(x - (y - glass.top) * x * 0.02) % 13 < 1 ? R.iron[1]! : R.iron[y > glass.top - bow(x, glass.top) - 2 ? 1 : 0]!); });
    this.toLamp(Facing.Upright, () => {
      [28, 57, 84, 118, 149].forEach((a, i) => upright(a, i + 20, false));
      bar(false);
    });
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
    this.facing = new Uint8Array(this.w * this.h);
    this.things = 0;
    this.live.on = look === 0;
    this.paintSky();
    // the sea of the kit (after the Phatt dock), its bands curling round the boulders, the light on it
    sea.paint(this.brush(look), this.seaGround(), this.seaOptions(), 0);
    rings.paint(this.brush(look), this.seaGround(), this.seaOptions(), 0);
    this.seaLights();
    this.placeRocks(look);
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

  /** A colour of the open air or water with the beam's pale light over it: the nearest the hour has to it, that much (0 to 1) of the way to the pale light. */
  private inBeam(c: number, share: number, pale: number): number {
    const { palette } = this, channels = (rgb: number) => [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255] as const;
    const from = channels(palette[c]!), to = channels(pale), aim = from.map((v, i) => v + (to[i]! - v) * share);
    const off = (at: number) => channels(palette[at]!).reduce((sum, v, i) => sum + (v - aim[i]!) ** 2, 0);
    return this.airRun.reduce((best, at) => (off(at) < off(best) ? at : best), this.airRun[0]!);
  }

  /**
   * The beam: one flat wedge of lit air from the lens out over the sea to the left, near the eye's level, palest
   * where it leaves the lamp and thinning out in flat steps. The sky and the water under it go paler and keep their own
   * marks, so the horizon and the waves show through; a rock in it goes lighter along its own run. A paler core lies in
   * it, and each step ends in a few long strokes along the beam.
   */
  private beam(put: (x: number, y: number, c: number) => void, look: number): void {
    const { w, h } = this, { x: lx, y: ly } = this.plan.light, seen = new Map<number, number>();
    const pale = 0xa8e0fc;
    for (let x = 0; x < lx - 3; x++) {
      const d = (lx - x) / lx, mid = ly - 1 - d * 36, half = 3 + d * 26 + look;
      for (let y = Math.max(0, Math.round(mid - half)); y <= Math.min(h - 1, mid + half); y++) {
        // across the beam a stroke is as wide as the beam is there: the strokes fan out from the lens
        const across = (y - mid) / half, core = Math.abs(across) < 0.45;
        const reach = d + (noise2(across * 7 + 9, x / 90, 433) - 0.5) * 0.24;
        const step = (reach < 0.38 ? 3 : reach < 0.72 ? 2 : 1) + (core ? 1 : 0);
        const under = this.px[y * w + x]!;
        if (!F.sky.includes(under) && !F.sea.includes(under)) {
          const c = this.lifted(under, step);
          if (c >= 0) put(x, y, c);
          continue;
        }
        const key = under * 8 + step;
        let c = seen.get(key);
        if (c === undefined) seen.set(key, c = this.inBeam(under, 0.2 + step * 0.09, pale));
        put(x, y, c);
      }
    }
  }

  /**
   * The lamp lights its own cage from within, only what is turned to it (`Facing`): the floor and the drum in a round
   * pool, the roof's boards over it, the far posts and rail, the near posts' inner edges. Its outside, the dome, the
   * cornice, the wall and the gallery's lip, keeps the hour's own light. Flat steps, hot near the lens, each border drawn
   * by the brush along the surface.
   */
  private glow(put: (x: number, y: number, c: number) => void, look: number): void {
    const { w, h, facing } = this, { x: lx, y: ly } = this.plan.light, { ring, glass } = this.plan.lantern;
    const runs = [F.iron, F.stone, F.shingle], hot = F.ember.length - 1;
    for (let y = 0; y < h; y++) for (let x = Math.max(0, lx - ring); x <= Math.min(w - 1, lx + ring); x++) {
      const i = y * w + x, face = facing[i] as Facing;
      if (face === Facing.Away || this.owner[i]! < this.cage) continue;
      const run = runs.find((r) => r.includes(this.px[i]!));
      if (!run) continue;
      const level = face === Facing.Floor ? glass.bottom - 6 : glass.top;
      const far = face === Facing.Upright ? Math.hypot(x - lx, (y - ly) * 0.8) : Math.hypot(x - lx, (y - level) / Math.max(0.12, Math.abs(this.flat(level))));
      const border = (face === Facing.Upright ? noise2(x / 5, y / 9, 432) : noise2(x / 14, y / 1.6, 432)) - 0.5;
      const lit = 1 - far / (ring * (1.02 + look * 0.03)) + border * 0.14;
      if (lit <= 0) continue;
      // three flat steps of warmth, the surface's own lights and darks kept within each
      const step = lit > 0.62 ? 3 : lit > 0.34 ? 2 : 1, own = run.indexOf(this.px[i]!) / (run.length - 1);
      put(x, y, F.ember[Math.min(hot, Math.round(own * hot * 0.28 + step * hot * 0.17 - hot * 0.1))]!);
    }
  }

  /**
   * The light in the lens. By day the sun's glint on the brass: a small star. At dusk and night the lamp burns: a hot
   * core with long thin rays, its warm light on the cage it stands in, and its beam, one flat pale wedge out over the sea
   * to the left. A frame for each flicker.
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
        this.glow(put, look);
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

/** Paints the lantern over the open sea as planned, for one hour of the sky. */
export function paintLantern(plan: LanternPlan, phase: SkyPhase): LanternPicture {
  const p = new LanternPainter(plan, phase);
  const clouds = LANTERN_CLOUDS.map(({ at, spec }) => ({ x: at[0], y: at[1], bitmap: p.cloud(spec) }));
  const { frames, fore } = p.frames(Math.max(...clouds.map((c) => c.y + c.bitmap.height)));
  return { palette: p.palette, frames, fore, clouds, light: p.light(), water: p.water! };
}
