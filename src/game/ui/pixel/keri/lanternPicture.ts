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
import { CLOUDS } from './kit/cloudShapes.ts';
import { grown, paintClouds, type SkyCloud } from './kit/clouds.ts';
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

/** The least length of a moonlit edge, in fine pixels: anything shorter reads as crumbs. */
const MOON_LINE = 32;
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
const MOON = { x: 398, y: 40, r: 8 } as const;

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
 * The sky's clouds, back to front (d111, `kit/clouds.ts`): all lead the way the wind blows, no two alike, the fat ones
 * behind the long thin ones, small flat ones low over the sea. The largest stands in the gap between the scroll and the lantern;
 * behind the game's name only thin ones pass at first. They drift over the bare sky in the game.
 */
export const LANTERN_CLOUDS: readonly SkyCloud[] = [
  // low over the sea, far off, small and close together
  { at: [10, 144], shape: grown(CLOUDS.lens, 0.9, 1), far: 1 },
  { at: [120, 142], shape: grown(CLOUDS.pair, 0.8, 2), far: 1 },
  { at: [226, 148], shape: grown(CLOUDS.streak, 0.9, 3, 1.3), far: 1 },
  { at: [330, 145], shape: grown(CLOUDS.pair, 0.7, 4), far: 1 },
  { at: [572, 143], shape: grown(CLOUDS.lens, 0.8, 5), far: 1 },
  // the heaps behind
  { at: [262, 74], shape: grown(CLOUDS.heap, 0.72, 6), far: 0.2 },
  { at: [546, 88], shape: grown(CLOUDS.stack, 0.62, 7), far: 0.4 },
  // the long ones before them
  { at: [4, 70], shape: grown(CLOUDS.hook, 0.7, 9) },
  { at: [372, 12], shape: grown(CLOUDS.ribbon, 0.66, 10) },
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
    // the moon draws whole lines only: a rim broken into dots or short ticks goes dark with the other edges
    const left = new Set(rim), whole: number[] = [];
    for (const start of rim) {
      if (!left.delete(start)) continue;
      const line = [start];
      for (const i of line) for (const d of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) if (left.delete(i + d)) line.push(i + d);
      (line.length < MOON_LINE ? edge : whole).push(...line);
    }
    for (const i of edge) px[i] = this.darkest.get(px[i]!) ?? px[i]!;
    for (const i of whole) px[i] = this.lit.get(px[i]!) ?? px[i]!;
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

  clouds(): { x: number; y: number; bitmap: Bitmap }[] {
    return paintClouds(LANTERN_CLOUDS, LANTERN_WAY, F.cloud);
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

  /** The railing's posts, from the gallery's edge up to its top hoop: few and thin, each leaning its own way. `spots` are shares of the ring's half width. */
  private posts(spots: readonly number[], foot: number, top: number, front: boolean, wide: number, lit: number, dark: number): void {
    const r = this.plan.lantern.ring, way = front ? 1 : -1;
    spots.forEach((share, i) => {
      const deep = Math.sqrt(1 - share * share) * r * way, x = share * r, yb = foot + deep * this.flat(foot) - 1, yt = top + deep * this.flat(top);
      const lean = (hash2(i, front ? 3 : 4, 404) - 0.5) * 8 - share * 3;
      for (let y = Math.round(yt); y <= yb; y++) for (let d = 0; d < wide; d++) this.put(LANTERN_SHAPE.x + x + (lean * (y - yt)) / (yb - yt) + d, y, d === 0 && x * this.hour.side > -r * 0.3 ? lit : dark);
    });
  }

  /** The corners of a ring of the lantern's ten sides, as angles from the viewer (0 the near middle, over 90 on the far half). */
  private readonly corners: readonly number[] = Array.from({ length: LANTERN_SHAPE.sides }, (_, i) => {
    const a = ((i + 0.5) * 360) / LANTERN_SHAPE.sides + LANTERN_SHAPE.twist;
    return ((a > 180 ? a - 360 : a) * Math.PI) / 180;
  });

  /** How far toward the viewer (its near side) or away (its far side) a ten-sided ring of half width `r` reaches at `x`, and which way the side there faces (-1 left, 1 right). */
  private side(x: number, r: number, front: boolean): { deep: number; faces: number } {
    let deep = 0, faces = Math.sign(x);
    this.corners.forEach((a, i) => {
      const b = this.corners[(i + 1) % this.corners.length]!, x0 = Math.sin(a) * r, x1 = Math.sin(b) * r;
      if (Math.abs(x1 - x0) < 1 || x < Math.min(x0, x1) || x > Math.max(x0, x1)) return;
      const at = Math.cos(a) * r + ((x - x0) / (x1 - x0)) * (Math.cos(b) - Math.cos(a)) * r;
      if (front ? at > deep : at < deep) { deep = at; faces = Math.sin(a) + Math.sin(b); faces /= Math.hypot(faces, Math.cos(a) + Math.cos(b)); }
    });
    return { deep, faces };
  }

  /**
   * The lantern of the real lighthouse (`LANTERN_SHAPE`), seen a little from above: the riveted column, the gallery's
   * round floor, the glass of ten panes with the lens on its red drum in it, the ten-cornered cornice with a small boss
   * at each corner, the dark dome with its ribs, the vent pipe under its pointed cap, and round it all the railing of three
   * wide hoops.
   */
  private lantern(): void {
    this.cage = this.things + 1;
    const s = LANTERN_SHAPE, k = s.glass, { floor: fy, ring, top } = this.plan.lantern;
    const dark = R.iron[0]!, mid = s.x, rows = s.hoops.map((share) => Math.round(this.hz + share * k));
    this.column(fy);
    // the gallery: a round floor of worn iron, its lip dark
    const deck = s.deckWide * k, bow = (x: number, r: number, y: number) => Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * r * this.flat(y);
    this.as(() => {
      const lip = 8;
      for (let x = -deck; x <= deck; x++) {
        const b = bow(x, deck, fy);
        for (let y = Math.round(fy - b); y <= fy + b + lip; y++) {
          const down = y - (fy + b);
          this.put(mid + x, y, down < 0 ? this.worn(x * this.hour.side > -k * 0.3 + noise2(y / 7, 1, 402) * 14 ? 2 : 1, x, y) : down < 1.5 ? R.iron[3]! : down > lip - 1 ? dark : tone(F.iron, this.round(x / deck, x, y, 0.3, true), x, y, 0));
        }
      }
    });
    this.as(() => this.toLamp(Facing.Upright, () => {
      this.posts([-0.78, -0.3, 0.42, 0.86], fy, rows[0]!, false, 2, R.iron[2]!, dark);
      for (const y of rows) this.hoop(y, ring, false, 2, R.iron[2]!, dark);
    }));
    this.as(() => this.panes(mid, k));
    this.roof(mid, top);
    // the railing's near half, over everything
    this.as(() => {
      this.posts([-0.965, -0.82, -0.43, 0.2, 0.67, 0.92], fy, rows[0]!, true, 2, R.iron[2]!, dark);
      for (const y of rows) this.hoop(y, ring, true, 3, R.iron[3]!, dark);
    });
  }

  /** The tower's head under the gallery: riveted plates, and the brackets that carry the floor. */
  private column(fy: number): void {
    const { h } = this, half = LANTERN_SHAPE.glass, mid = LANTERN_SHAPE.x;
    this.as(() => {
      for (let y = Math.round(fy); y < h; y++) for (let x = -half; x <= half; x++) {
        const turn = Math.asin(x / half), seam = Math.abs(((turn * 3 + 9.3) % 1) - 0.5) < 0.012;
        const rivet = Math.abs(((turn * 3 + 9.3) % 1) - 0.5) < 0.05 && !seam && y % 5 === 0;
        this.put(mid + x, y, seam ? R.iron[0]! : tone(F.iron, this.round(x / half, x, y, 0.3) + (rivet ? 0.12 : 0), x, y, 0));
      }
    });
    this.as(() => {
      for (const share of [-0.86, -0.48, 0.06, 0.6, 0.93]) for (let y = fy; y < h; y++) {
        const x = mid + share * half, foot = fy + 8 + Math.sqrt(1 - share * share) * LANTERN_SHAPE.deckWide * half * this.flat(fy), reach = 13 - (y - foot);
        if (y >= foot) for (let d = 0; d < reach; d++) this.put(x + d * (share < 0 ? -0.6 : 0.6), y, d === 0 ? R.iron[2]! : R.iron[0]!);
      }
    });
  }

  /** What stands on the glass: the cornice, the dome, the vent. */
  private roof(mid: number, top: number): void {
    const s = LANTERN_SHAPE, k = s.glass, dark = R.iron[0]!, { glass } = this.plan.lantern;
    const corniceTop = glass.top - s.cornice * k, cr = s.corniceWide * k, domeR = s.domeWide * k, domeH = s.dome * k;
    const iron = (u: number, x: number, y: number, base: number, along = false) => tone(F.iron, this.round(u, x, y, base, along), x, y, 0);
    const near = this.corners.filter((a) => Math.abs(a) < 1.6);
    // the cornice: a flat plate for each side, each in its own light, a lit upper edge and a boss at each corner
    this.as(() => {
      for (let x = -Math.ceil(cr); x <= cr; x++) {
        const { deep, faces } = this.side(x, cr, true), lower = this.side(x * 0.93, k, true).deep;
        const y0 = corniceTop + deep * this.flat(corniceTop), y1 = glass.top + 2 + lower * this.flat(glass.top);
        for (let y = Math.round(y0); y <= y1; y++) this.put(mid + x, y, y - y0 < 1.5 ? R.iron[3]! : y - y0 < 3 ? R.iron[1]! : y1 - y < 2 ? dark : iron(faces, x, y, 0.36, true));
      }
      for (const a of near) {
        const x = mid + Math.sin(a) * cr * 0.95, y = corniceTop + Math.cos(a) * cr * this.flat(corniceTop) + 5;
        for (let e = 0; e < 8; e++) for (let d = -2; d <= 2; d++) if (Math.abs(d) <= (e < 2 ? 2 : e < 5 ? 2.5 - (e - 2) * 0.4 : 1)) this.put(x + d, y + e, d === 2 || e > 5 || e === 2 ? dark : d * this.hour.side > 0 ? R.iron[3]! : R.iron[2]!);
      }
    });
    // the dome: dark iron in broad gores between ribs, a hair lopsided (half a row at a time: its foot's bow stretches the rows)
    this.as(() => {
      for (let y = -Math.ceil(domeH); y <= 3; y += 0.5) {
        const up = Math.min(0, y) / domeH, half = domeR * Math.sqrt(Math.max(0, 1 - Math.abs(up) ** 2.15)) * (1 + 0.025 * Math.sin(up * 3));
        const foot = (x: number) => Math.sqrt(Math.max(0, 1 - (x / (half || 1)) ** 2)) * domeR * this.flat(corniceTop) * (1 + up);
        for (let x = -Math.ceil(half); x <= half; x++) {
          const at = corniceTop + y + foot(x), u = x / (half || 1);
          // soot: a few long thin strokes down the gores
          const worn = noise2(Math.asin(Math.max(-1, Math.min(1, u))) * 16, y / 34, 415) > 0.76 ? 0.1 : 0;
          this.put(mid + x, at, iron(u, x, at, 0.4 - worn));
        }
        for (const a of near) { const x = Math.sin(a) * half * 0.985; for (let d = 0; d < 3; d++) this.put(mid + x + d - 1, corniceTop + y + foot(x), d === (this.hour.side < 0 ? 0 : 2) ? R.iron[3]! : dark); }
      }
      // two small capped vents at its foot
      for (const share of [-0.56, 0.6]) for (let e = 0; e < 8; e++) for (let d = -6; d <= 6; d++) if (Math.abs(d) <= [2, 4, 5, 6, 6, 4, 4, 4][e]!) this.put(mid + share * k + d, corniceTop - 11 + Math.sqrt(1 - share * share) * domeR * this.flat(corniceTop) + e, e === 4 || Math.abs(d) === [2, 4, 5, 6, 6, 4, 4, 4][e] ? dark : e > 4 ? R.iron[1]! : d * this.hour.side > 1 ? R.iron[3]! : R.iron[2]!);
    });
    // the vent: a straight pipe with a collar at its foot, a wide pointed cap, its spike
    this.as(() => {
      const foot = corniceTop - domeH + 3, pipe = s.neck * k, cap = s.cap * k, wide = 0.095 * k;
      for (let y = -Math.round(pipe); y <= 0; y++) {
        const half = y > -4 ? wide + 2 + (y + 4) * 0.6 : wide;
        for (let x = -Math.ceil(half); x <= half; x++) this.put(mid + x, foot + y, y === -4 ? dark : y > -pipe + 0 && y < -pipe + 4 ? dark : iron(x / half, x, y, 0.36));
      }
      const rim = foot - pipe;
      for (let y = 0; y <= cap; y++) {
        const half = 0.17 * k * (1 - (y / cap) ** 0.85) + 1.2;
        for (let x = -Math.ceil(half); x <= half; x++) this.put(mid + x, rim - y + 1, y < 1.5 ? dark : iron(x / half, x, y, 0.42));
      }
      for (let y = top - 5; y < rim - cap + 2; y++) for (let d = 0; d < 2; d++) this.put(mid + d - 0.5, y, d === 0 ? R.iron[1]! : dark);
    });
  }

  /** The lens's half width at `v` (-1 its top, 1 its foot), as a share of its widest: a pear of glass rings, closing to a narrow head and cut off at its foot. */
  private lensHalf(v: number): number {
    return v < 0 ? 0.26 + 0.74 * (1 - Math.abs(v) ** 1.4) : 1 - 0.4 * v ** 2;
  }

  /** Whether a pixel, from the lens's middle, lies in it. */
  private brassAt(x: number, y: number, lensW: number, lensH: number): boolean {
    return Math.abs(y) <= lensH && Math.abs(x) <= this.lensHalf(y / lensH) * lensW;
  }

  /**
   * The lens in the glass, as the real one: a small pear of brass and glass rings with a clear belt round its middle,
   * brass bars crossed over the belt; it stands on short legs on a red drum with a white rim.
   */
  private lens(mid: number): void {
    const s = LANTERN_SHAPE, { hour } = this, lensY = this.plan.light.y, lensW = s.lens.wide * s.glass, lensH = s.lens.high * s.glass;
    const lit = lampLit(this.brush(0));
    this.drum(mid, lensY + lensH, s.lens.drum * s.glass, (x, y) => this.brassAt(x, y - lensY, lensW, lensH));
    for (let y = -Math.ceil(lensH); y <= lensH; y++) {
      const v = y / lensH, belt = Math.abs(v + 0.02) < 0.24, row = y + Math.ceil(lensH), seam = row % 4 === 0;
      // each ring of glass stands out over the seam under it
      const half = this.lensHalf(v) * lensW - (seam && !belt ? 1.5 : 0);
      for (let x = -Math.ceil(half); x <= half; x++) {
        const u = x / Math.max(1, half), rim = Math.abs(x) > half - 1.2;
        const cross = Math.abs(Math.abs(((u * 2 + 4) % 2) - 1) - Math.abs(v + 0.02) / 0.24) < 0.14 || Math.abs(u) < 0.05;
        const eye = Math.hypot(x, y * 1.1) / (lensH * 0.24), bar = belt ? cross || Math.abs(Math.abs(v + 0.02) - 0.22) < 0.03 : seam;
        let c: number;
        if (eye < 0.6) c = lit ? R.ember[5]! : R.shingle[R.shingle.length - 1]!;
        // the burning lamp shows through all the rings: round steps from the middle out, the seams and bars a step darker
        else if (lit) c = R.ember[rim ? 1 : (eye < 1.2 ? 4 : eye < 2.4 ? 3 : 2) - (bar ? 1 : 0)]!;
        else if (rim || (bar && belt)) c = R.dry[0]!;
        else if (belt) c = tone(F.shingle, clamp01(0.7 + u * hour.side * 0.3), x, y, 0);
        // the glass of the rings catches the sky in short pale strokes on the light's side and one thin one on the other
        else if (!seam && row % 4 !== 3 && (Math.abs(u - hour.side * 0.5) < 0.16 || Math.abs(u + 0.7 * Math.sign(hour.side)) < 0.05)) c = R.shingle[R.shingle.length - (row % 4 === 1 ? 1 : 2)]!;
        else c = seam ? R.dry[1]! : tone(F.dry, clamp01(0.62 + u * hour.side * 0.4), x, y, 0);
        this.put(mid + x, lensY + y, c);
      }
    }
  }

  /** The red drum the lens stands on, its rim painted white, a low white balustrade round its foot, and the keeper's stool beside it. */
  private drum(mid: number, topY: number, half: number, behind: (x: number, y: number) => boolean): void {
    const { hour } = this, k = LANTERN_SHAPE.glass, footY = this.plan.lantern.glass.bottom - 0.02 * k;
    const pale = (step: number) => F.shingle[Math.max(0, F.shingle.length - 1 - step * 2)]!;
    const deep = (x: number, r: number, y: number) => Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * r * Math.max(0.12, this.flat(y));
    // the stool, a little behind
    this.toLamp(Facing.Upright, () => {
      const x0 = mid + 0.34 * k, y0 = topY + 1;
      for (const [from, to] of [[1, -1], [7, 6], [13, 13], [19, 21]] as const) for (let y = 0; y < 24; y++) for (let d = 0; d < 2; d++) this.put(x0 + from + ((to - from) * y) / 24 + d, y0 + y, d === 0 ? R.wood[3]! : R.wood[0]!);
      for (let d = 0; d < 21; d++) this.put(x0 + d, y0 + 13, R.wood[2]!);
      for (let d = -1; d < 23; d++) for (let y = 0; y < 4; y++) this.put(x0 + d, y0 + y - 2, y < 2 ? R.wood[R.wood.length - 1]! : R.wood[1]!);
    });
    const fence = (from: number, to: number, r: number, front: boolean) => this.toLamp(Facing.Upright, () => {
      for (let x = Math.round(from * k); x <= to * k; x++) {
        const y = footY + deep(x, r * k, footY) * (front ? 1 : -1);
        for (let e = 0; e < 10; e++) this.put(mid + x, y - e, e > 7 ? pale(0) : e < 1 ? pale(2) : ((x % 4) + 4) % 4 < 2 ? pale(1) : R.iron[0]!);
      }
    });
    fence(-0.44, -0.2, 0.46, false);
    for (let x = -Math.ceil(half); x <= half; x++) {
      const round = deep(x, half, topY), foot = footY + deep(x, half, footY);
      for (let y = Math.round(topY - round); y <= foot; y++) {
        if (behind(x, y)) continue;
        const down = y - (topY + round);
        this.face = down < 0 ? Facing.Floor : Facing.Upright;
        this.put(mid + x, y, down < 0 ? pale(1) : down < 2.5 ? pale(0) : foot - y < 1 ? R.iron[0]! : tone(F.iron, 0.3 + this.round(x / half, x, y, 0.5) * 0.5, x, y, 0));
      }
    }
    this.face = Facing.Away;
    // the lens's short legs on the drum's top
    for (const x of [-8, 0, 8]) for (let y = 0; y < 4; y++) this.put(mid + x, topY + y - 1, hour.night ? R.dry[0]! : R.dry[1]!);
    fence(-0.2, 0.36, 0.42, true);
  }

  /**
   * The glass: ten clear panes from the gallery's floor to the roof. The sky and the sea show through a tone darker; inside
   * lie the worn boards of the floor, the lens on its drum, the spare lamp hanging from the roof; pale slants of shine lie
   * on one pane. The posts at the corners are dark iron without and peeling white within, so the white shows on the side
   * toward the middle, the more the further round the post stands.
   */
  private panes(mid: number, k: number): void {
    const { glass } = this.plan.lantern, { hour } = this, sky = F.sky, seaRun = F.sea;
    const barY = this.hz + 0.27 * k, base = glass.bottom + 0.055 * k;
    const edge = (x: number, y: number, front: boolean) => y + this.side(x, k, front).deep * this.flat(y);
    for (let x = -k + 1; x < k; x++) {
      const sill = edge(x, glass.bottom, true), back = edge(x, glass.bottom, false), foot = base + this.side(x, k, true).deep * 1.04 * this.flat(base);
      for (let y = glass.top - 4; y < back; y++) {
        const c = this.at(mid + x, y), skyAt = sky.indexOf(c), seaAt = seaRun.indexOf(c), rock = F.crag.indexOf(c);
        this.face = this.facing[y * this.w + mid + x] as Facing;
        this.put(mid + x, y, skyAt >= 0 ? sky[Math.max(0, skyAt - 1)]! : seaAt >= 0 ? seaRun[Math.max(0, seaAt - 1)]! : rock >= 0 ? F.crag[Math.max(0, rock - 1)]! : c);
      }
      // the floor's boards, running away from the viewer and closing toward the back
      this.face = Facing.Floor;
      for (let y = Math.round(back); y < sill; y++) {
        const away = 1 - (y - glass.bottom) / (k * 0.9), board = (x * away) / 11 + 40, joint = board % 1 < 0.1;
        this.put(mid + x, y, joint ? R.wood[1]! : tone(F.wood, clamp01(0.3 + hour.face * 0.6 + (hash2(Math.floor(board), 3, 416) - 0.5) * 0.24 + (noise2(board * 3, y / 7, 417) - 0.5) * 0.2), x, y, 0));
      }
      // the step the panes stand on
      this.face = Facing.Away;
      for (let y = Math.round(sill); y <= foot; y++) this.put(mid + x, y, y - sill < 1 ? R.iron[3]! : foot - y < 1 || Math.round(y - sill) === 4 ? R.iron[0]! : tone(F.iron, this.round(this.side(x, k, true).faces, x, y, 0.34, true), x, y, 0));
    }
    this.face = Facing.Away;
    const pale = (step: number) => F.shingle[Math.max(0, F.shingle.length - 1 - step)]!;
    const post = (a: number, i: number): void => {
      const near = Math.cos(a) > -0.1, u = Math.sin(a), x = u * k * (near ? 1 : 0.84);
      const y0 = edge(x, glass.top, near), y1 = edge(x, glass.bottom, near), inner = near ? Math.round(1.4 + Math.abs(u) * 3.4) : 2, outer = near ? (Math.abs(u) > 0.95 ? 2 : 3) : 1;
      for (let y = Math.round(y0); y <= y1; y++) for (let d = 0; d < inner + outer; d++) {
        const white = d >= outer, at = mid + x + (u < 0 ? d : -d), peeled = noise2(y / 5, i * 7 + d * 0.6, 406) > (d === outer ? 0.7 : 0.86);
        this.toLamp(white ? Facing.Upright : Facing.Away, () => this.put(at, y, !white ? R.iron[d === 1 && near ? 1 : 0]! : peeled ? R.iron[2]! : pale(u * hour.side < 0 ? 2 : 5)));
      }
    };
    const bar = (front: boolean): void => {
      for (let x = -k; x <= k; x++) { const y = edge(x, barY, front); this.put(mid + x, y, R.iron[front ? 1 : 2]!); if (front) this.put(mid + x, y + 1, R.iron[0]!); }
    };
    // the roof seen from below, boarded, and the spare lamp in its red socket
    this.toLamp(Facing.Roof, () => {
      for (let x = -k; x <= k; x++) for (let y = Math.round(edge(x, glass.top, true)); y <= edge(x, glass.top, false) + 1; y++) this.put(mid + x, y, y > edge(x, glass.top, false) - 1 ? R.iron[2]! : R.iron[(x + 200) % 13 < 1 ? 0 : 1]!);
      for (let y = 0; y < 16; y++) { const half = y < 9 ? 5 : 3 - (y - 9) * 0.25; for (let x = -Math.round(half); x <= half; x++) this.put(mid + 3 + x, glass.top + 1 + y, y < 9 ? R.iron[x < 0 ? 3 : 2]! : pale(x < 0 ? 1 : 4)); }
    });
    this.toLamp(Facing.Upright, () => {
      this.corners.forEach((a, i) => { if (Math.cos(a) <= -0.1) post(a, i); });
      bar(false);
    });
    this.lens(mid);
    // the panes' shine: two parallel slants across one pane, a broad one and a thin one
    if (!hour.night) for (let y = glass.top + 12; y < barY + 40; y++) for (const [from, wide] of [[0, 5], [9, 2]] as const) for (let d = 0; d < wide; d++) {
      const x = -k * 0.5 + from + (barY - y) * 0.42 + d, c = this.at(mid + x, y);
      if (x > -k * 0.72 && x < -k * 0.34 && (sky.includes(c) || seaRun.includes(c))) this.put(mid + x, y, skyAtOf(sky, seaRun, c));
    }
    this.corners.forEach((a, i) => { if (Math.cos(a) > -0.1) post(a, i); });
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
      const d = (lx - x) / lx, mid = ly - 1 - d * (ly - this.hz), half = 3 + d * 26 + look;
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
    const runs = [F.iron, F.stone, F.shingle, F.wood], hot = F.ember.length - 1;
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
  const clouds = p.clouds();
  const { frames, fore } = p.frames(Math.max(...clouds.map((c) => c.y + c.bitmap.height)));
  return { palette: p.palette, frames, fore, clouds, light: p.light(), water: p.water! };
}
