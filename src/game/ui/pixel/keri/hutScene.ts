import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01, smoothstep as smooth } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { STAR_SKY, starField } from '../paint/stars.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { KERI_HOURS, scenePalette } from './keriPalette.ts';
import { bushAt } from './kit/bushes.ts';
import { optionsOf, type KitBrush } from './kit/kit.ts';
import { lampLit } from './kit/lights.ts';
import { boulder } from './kit/stones.ts';
import { rings, sea, type SeaGround, type SeaStand } from './kit/water.ts';
import { KIT_WOOD } from './kit/wood.ts';
import { paintRowBoat } from './rowBoat.ts';

/**
 * What lies round the docks hut in its picture from the sea (`hutPicture.ts`): the streaky sky and its clouds, Keri's
 * swelling land with the lighthouse and the sauna on it, the rocky beach and the boulders off it, the sea in the docks
 * picture's manner (the kit's water), the fisherman's rowing boat in the open water at the left. The viewer looks back at
 * the island, so the wind from the west blows to the left here.
 */

/** The rock: violet in its shade, a warm pale grey in the sun (the hue turns as MI2's cliff does). The lighthouse's limestone is the same stone. */
const CRAG = [0x120c18, 0x2a2238, 0x483c54, 0x6e6072, 0x968889, 0xbdb2a5, 0xe2dcc6] as const;
/** What weeps out of the rock's seams, and the lighthouse's iron. */
const RUST = [0x34161e, 0x683430, 0x9c5c46, 0xc89474] as const;
/** The sauna's boards, the crossroads' mint green. */
const BOARDS = [0x2a5a40, 0x48957a, 0x9ccec6] as const;
const THATCH = [0x180c12, 0x3a2220, 0x623e28, 0x8c663a, 0xb5904e, 0xd8b974, 0xeedfaa] as const;
export const SHARED = scenePalette({ wood: KIT_WOOD, thatch: THATCH, crag: CRAG, rust: RUST, boards: BOARDS }, ['far', 'bush', 'shingle'], { sky: 3 });
const R = SHARED.run, F = SHARED.fine;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;

type Put = (x: number, y: number, colour: number) => void;
/** The wind's way in this view: to the left. */
const WAY = -1;
/** The moon stands on the side the light comes from. */
const MOON = { x: 608, y: 40, r: 9 } as const;

// ---- the sky

/** The clouds, back to front, each its own (art-direction rule 13), their heads to the left: the wind's way. Left edge and top in fine pixels. */
const CLOUDS: readonly { at: readonly [number, number]; spec: CurlSpec }[] = [
  { at: [164, 132], spec: { length: 74, girth: 5, belly: 0.5, neck: 1, taper: 0.6, bend: 1, wave: 1, phase: 0.3 } },
  { at: [16, 12], spec: { length: 128, girth: 36, belly: 0.8, neck: 0.9, taper: 1.2, bend: 9, wave: 0.8, phase: 0.15, rise: 8, head: { size: 24, turns: 1.2 } } },
  { at: [436, 14], spec: { length: 128, girth: 13, belly: 0.7, neck: 0.9, taper: 0.9, bend: 6, wave: 1.2, phase: 0.6, head: { size: 14, turns: 1.25 } } },
];

/** The bare sky: level streaks, soft and wide, as if drawn with the side of a brush; at night the stars and the moon. */
export function paintSky(put: Put, w: number, horizon: number, phase: SkyPhase): void {
  for (let y = 0; y < horizon; y++) for (let x = 0; x < w; x++) {
    const row = y >> 1, len = 26 * (0.6 + 0.9 * hash2(row, 5, 97)), q = hash2(row * 131 + 5, Math.floor(x / len + 9 * hash2(row, 5, 98)), 96) - 0.5;
    put(x, y, of(F.sky, clamp01(Math.pow(y / horizon, 1.2) * 0.94 + 0.16 * (noise2(x / 90 + row * 0.13, row / 3.5, 76) - 0.5) + 0.045 * q)));
  }
  if (KERI_HOURS[phase].night) {
    starField({ x0: 0, x1: w, top: 0, bottom: Math.round(horizon * STAR_SKY), seed: 27 }, R.star, put);
    const wide = MOON.r + 6;
    for (let dy = -wide; dy <= wide; dy++) for (let dx = -wide; dx <= wide; dx++) {
      const far = Math.hypot(dx, dy), x = MOON.x + dx, y = MOON.y + dy;
      if (far <= MOON.r) put(x, y, Math.hypot(dx + 3, dy + 3) < MOON.r * 0.5 || hash2(x >> 1, y >> 1, 24) > 0.87 ? R.moon[1]! : R.moon[0]!);
      else if (far < MOON.r + 3.5 + 1.5 * hash2(Math.round(Math.atan2(dy, dx) * 6), 1, 25)) put(x, y, R.sky[4]!);
    }
  }
}

export function paintClouds(put: Put): void {
  for (const { at, spec } of CLOUDS) {
    const b = tintedCloud(spec, true, R.cloud);
    b.pixels.forEach((c, i) => { if (c) put(at[0] + (i % b.width), at[1] + Math.floor(i / b.width), c); });
  }
}

// ---- the shore

/** The sea as the viewer sees it: the eye's height over it and the picture's pixels per metre at one metre. */
export interface Lens { horizon: number; eye: number; k: number; middle: number }

type Line = readonly (readonly [number, number])[];
/** A line through its points, bending softly from one to the next. */
const curve = (t: Line, x: number): number => {
  if (x <= t[0]![0]) return t[0]![1];
  for (let i = 1; i < t.length; i++) if (x <= t[i]![0]) {
    const [a, p] = t[i - 1]!, [b, q] = t[i]!, f = (x - a) / (b - a), before = t[Math.max(0, i - 2)]![1], after = t[Math.min(t.length - 1, i + 1)]![1];
    return 0.5 * (2 * p + (q - before) * f + (2 * before - 5 * p + 4 * q - after) * f * f + (3 * p - before - 3 * q + after) * f * f * f);
  }
  return t[t.length - 1]![1];
};
/** The horizon's row in the picture (`hutPicture.ts` looks from there); the shore's lines are told from it, down is positive. */
export const HORIZON = 255;
/**
 * Keri's north shore, seen low over the water: one long land that runs behind the boulder from side to side, pot
 * bellied under the lighthouse, its beach close along it in small bays and tongues of grass. In rows from the horizon:
 * the water's edge, where the grass begins over the stones, and the land's round top.
 */
const EDGE: Line = [[-60, 5], [0, 8], [30, 15], [62, 17], [92, 9], [128, 7], [164, 12], [200, 18], [232, 16], [266, 9], [320, 7], [430, 9], [500, 13], [536, 12], [566, 20], [600, 31], [640, 34], [680, 40]];
const GRASS: Line = [[-60, -4], [0, -2], [22, 4], [44, 1], [70, -4], [96, -1], [126, 2], [150, -4], [190, -3], [216, 3], [250, -1], [290, -5], [430, -5], [500, -4], [534, 3], [560, -1], [596, 6], [640, 12], [680, 10]];
/** The big swell the lighthouse village stands on, overfull and steep to the left; and the lower one before it, which the sauna stands on. */
const BELLY: Line = [[-60, -4], [-16, -8], [-2, -18], [14, -35], [40, -48], [86, -54], [132, -50], [170, -40], [208, -29], [262, -22], [340, -21], [430, -21], [500, -23], [546, -31], [592, -38], [640, -34], [680, -26]];
const SWELL: Line = [[128, 0], [156, -13], [188, -23], [218, -26], [250, -22], [288, -15], [340, -9], [400, 0]];
const edgeRow = (x: number): number => HORIZON + curve(EDGE, x) + 1.6 * (noise2(x / 9, 3, 121) - 0.5);
const grassRow = (x: number): number => HORIZON + curve(GRASS, x) + 2.6 * (noise2(x / 8, 5, 120) - 0.5);
const swellRow = (x: number): number => (x < 128 || x > 400 ? 999 : HORIZON + curve(SWELL, x) + 1.2 * (noise2(x / 12, 4, 122) - 0.5));
const bellyRow = (x: number): number => HORIZON + curve(BELLY, x) + 1.4 * (noise2(x / 14, 2, 123) - 0.5);
const crownRow = (x: number): number => Math.min(bellyRow(x), swellRow(x));
/** How the ground leans at a column (rows per column): what stands on the belly leans out with it. */
const slope = (x: number): number => (crownRow(x + 12) - crownRow(x - 12)) / 24;

/**
 * A stone of the shore: a broken lump with a flat-lit top, one face to the light and one from it, no outline of its own
 * but a dark foot; `wet` ones stand in the water with a dark wet band and a broken pale lap.
 */
function lump(put: Put, cx: number, foot: number, wide: number, seed: number, wet: boolean): void {
  const h = (k: number): number => hash2(seed, k, 191), high = wide * (0.3 + 0.24 * h(1)), half = wide / 2, l = 0.12 + 0.2 * h(2), r = 0.68 + 0.2 * h(4), tilt = 0.5 * (h(5) - 0.5), split = l + (r - l) * (0.35 + 0.4 * h(6));
  const run = h(3) > 0.4 ? F.shingle : F.crag;
  for (let dx = -Math.floor(half); dx <= Math.floor(half); dx++) {
    const u = (dx + half) / wide;
    // a steep end, a broken back that slopes one way, a steep end: never a dome or a cone
    const back = u < l ? (u + 0.03) / (l + 0.03) : u > r ? (1.03 - u) / (1.03 - r) : 1, top = Math.round(high * back ** 0.6 * (1 + tilt * (u - 0.5) + (wide > 7 ? 0.36 * (noise2(u * 4 + seed, 1, 192) - 0.5) : 0)));
    for (let k = 0; k <= top; k++) {
      const low = k / Math.max(1, top), face = u - split + 0.12 * (low - 0.5);
      let t = low > 0.6 ? 0.96 : face > 0 ? 0.66 : 0.42;
      if (wide > 8 && Math.abs(face) < 0.6 / wide && low < 0.7) t = 0.16;
      if (wide > 9 && noise2((cx + dx) / 2.6, (foot - k) / 1.3, 193) > 0.74) t -= 0.18;
      if (wet && k < 1 + wide * 0.06) { put(cx + dx, foot - k, R.crag[1]!); continue; }
      put(cx + dx, foot - k, !wet && k === 0 ? of(F.crag, 0.36) : of(run, clamp01(t)));
    }
  }
  if (wet) for (let dx = -Math.floor(half) - 1; dx <= half + 1; dx++) if (hash2((cx + dx) >> 1, seed, 194) > 0.45) put(cx + dx, foot + 1, of(F.sea, wide > 6 ? 0.9 : 0.7));
}

/** The land itself: the meadow in a few flat tones that follow its round, pale on the crown and darker as it rolls down, over a broad beach of pale stones. */
function land(put: Put, w: number): void {
  for (let x = 0; x < w; x++) {
    const crown = Math.round(crownRow(x)), grass = grassRow(x), edge = Math.round(edgeRow(x)), deep = Math.max(1, grass - crown);
    for (let y = crown; y <= edge; y++) {
      if (y < grass) {
        // the tones run along each swell's own round: pale on its back, dark where it rolls under, darkest where one meets the next
        const swell = swellRow(x), front = y >= swell, top = front ? swell : crown, v = front ? (y - swell) / Math.max(1, grass - swell) : (y - crown) / deep;
        const stroke = noise2(x / 6, (y - top) / 1.1, 129) - 0.5, under = front || y < swell - 5 ? 0 : 0.42 * clamp01(1 - (swell - y) / 6);
        const c = 0.86 - 0.7 * v ** 0.8 + 0.1 * Math.sin(v * 9 + x / 30) + 0.42 * stroke - under;
        put(x, y, c > 0.72 ? of(F.far, 0.78) : c > 0.5 ? of(F.far, 0.5) : c > 0.3 ? of(F.far, 0.2) : c > 0.12 ? of(F.bush, 0.62) : of(F.bush, 0.42));
        continue;
      }
      // the beach: pale cobbles in level bands, a darker line of weed the storms left, the wet stones at the edge
      const v = (y - grass) / Math.max(1, edge - grass), cobble = hash2((x + 3 * (y & 3)) >> 1, y, 126), band = noise2(x / 18, v * 5, 125);
      put(x, y, y > edge - 2 ? of(F.crag, 0.4 + 0.2 * cobble) : v > 0.52 && v < 0.64 && band > 0.45 ? of(F.crag, 0.42 + 0.12 * cobble) : of(F.shingle, 0.62 + 0.26 * band + (cobble > 0.7 ? 0.18 : cobble < 0.16 ? -0.32 : 0)));
    }
  }
}

/** The bushes, each heap its leafy lumps: a column, how far down the slope it stands (0 the land's top, 1 the beach) and how big it is. */
const BUSHES: readonly (readonly [number, number, number])[] = [
  [10, 0.55, 8], [30, 0.34, 6], [66, 0.8, 11], [84, 0.6, 7], [116, 0.42, 6], [204, 0.86, 9], [252, 0.26, 7], [266, 0.62, 11], [318, 0.3, 6],
  [540, 0.5, 9], [556, 0.86, 7], [598, 0.2, 6], [622, 0.62, 14],
];
/** What grows on the land: a few big bushes in loose heaps, by the kit's bush (`bushes-and-foliage.md`). */
function growth(brush: KitBrush): void {
  for (const [i, [x, v, r]] of BUSHES.entries()) {
    const crown = crownRow(x), foot = Math.round(crown + v * (grassRow(x) - crown)), h = (k: number): number => hash2(i, k, 198);
    // no two heaps alike: a high side and a long low tail, now to the left, now to the right
    const way = h(1) > 0.5 ? 1 : -1, tail = 1 + Math.round(2 * h(2));
    const lumps = [{ x, y: foot - r * 0.72, r }, { x: x - way * r * 0.8, y: foot - r * 0.4, r: r * (0.5 + 0.2 * h(3)) }];
    for (let k = 1; k <= tail; k++) lumps.push({ x: x + way * r * (0.2 + 0.78 * k), y: foot - r * 0.5 * (1 - 0.2 * k), r: r * (0.78 - 0.16 * k) * (0.9 + 0.3 * h(3 + k)) });
    bushAt(brush, lumps, F.bush.slice(0, -1), 60 + i, foot, 0.85);
  }
}

/** The beach's few big stones, each a column, how far down the beach it lies and its width. */
const BEACH: readonly (readonly [number, number, number])[] = [[12, 0.8, 15], [42, 0.5, 10], [84, 1, 20], [176, 0.7, 13], [246, 0.95, 18], [270, 0.5, 9], [536, 0.75, 13], [556, 1, 20], [600, 0.6, 24], [632, 0.95, 17]];
function stones(put: Put): void {
  for (const [i, [x, v, wide]] of BEACH.entries()) { const grass = grassRow(x); lump(put, x, Math.round(grass + v * (edgeRow(x) - grass)), wide, i + 200, false); }
}

/**
 * The boulders that stand in the water, each a column, the row of its foot from the horizon, its half width and its height:
 * a few big ones, none alike. None under the ledge the fisherman sits on.
 */
const SKERRIES: readonly (readonly [number, number, number, number])[] = [[64, 25, 11, 9], [6, 38, 17, 15], [34, 86, 27, 27], [566, 32, 12, 10], [640, 97, 34, 30]];
export const skerryStands = (): SeaStand[] => SKERRIES.map(([x, y, wide]) => ({ x, y: HORIZON + y, r: wide, leg: false }));
export function paintSkerries(brush: KitBrush): void {
  // the kit's boulder in this picture's own stone, its lap in the sea's pale tone
  const run = { ...brush.run, stone: R.crag, near: R.crag, foam: of(F.sea, 0.9) }, fine = { ...brush.fine, stone: F.crag };
  for (const [i, [x, y, wide, high]] of SKERRIES.entries()) boulder.paint({ ...brush, run, fine }, x, HORIZON + y, optionsOf(boulder, 'in-water', { wide, high }), 31 + i * 7);
}
/** The brown and olive weed on the bottom off the beach, showing through the shallows in level dabs. */
export function paintShallows(put: Put, w: number): void {
  for (let x = 0; x < w; x++) for (let y = Math.round(edgeRow(x)) + 1, foot = y; y < foot + 9; y++) {
    const near = 1 - (y - foot) / 9, weed = noise2(x / 8, y / 1.7, 188) * 0.6 + 0.4 * fbm(x / 26, y / 5, 2, 187);
    if (weed > 0.78 - 0.32 * near) put(x, y, weed > 0.66 ? of(F.bush, 0.3) : of(F.far, 0));
  }
}

/** The sauna standing upright: its colour at a place, `x` from its corner (the gable left of -1, the long side right of it) and `up` over its foot; 0 where it is not. */
function saunaWall(x: number, up: number, burns: boolean): number {
  const gable = x < -1, top = gable ? 15 + 12 * (1 - Math.abs(x + 7.5) / 6.5) : 15;
  if (x < -14 || x > 15 || up < 0 || up > top) return 0;
  if (x === -1) return R.rust[0]!;
  if (gable && x > -12 && x < -3 && up > 6 && up < 15) {
    if (x === -11 || x === -4 || up === 7 || up === 14) return R.shingle[3]!;
    if (x === -8 || up === 11) return R.shingle[2]!;
    return burns ? of(F.ember, 0.85) : R.sky[1]!;
  }
  if (!gable && x > 3 && x < 9 && up < 11) return x === 4 || up === 10 ? R.wood[1]! : R.rust[1]!;
  // clapboards, a shadow line under each; the gable faces away from the light
  if (up % 3 === 0) return of(F.boards, gable ? 0.18 : 0.5);
  return of(F.boards, gable ? 0.42 : up > 12 ? 0.4 : 0.84);
}
/** Its roof: the barge boards over the gable, and the heavy slope over the long side, sagging in its middle, orange with lichen. */
function saunaRoof(x: number, up: number): number {
  const barge = up - 14 - 13 * (1 - Math.abs(x + 7.5) / 7.5);
  if (x > -17 && x < -1 && barge >= 0 && barge < 3) return barge >= 2 ? R.rust[3]! : R.rust[1]!;
  const v = (up - 12) / 17, from = 1 - 8.5 * v, to = 19 - 5 * v, u = (x - from) / (to - from);
  if (u < 0 || u > 1 || v < 0 || up + Math.sin(u * Math.PI) * 1.6 * v > 29.5) return 0;
  if ((x + Math.round(v * 5)) % 4 === 0) return R.rust[1]!;
  const lichen = noise2(x / 3, up / 2, 186);
  return lichen > 0.62 ? R.rust[3]! : lichen > 0.3 ? R.rust[2]! : of(F.thatch, 0.4);
}
function saunaChimney(x: number, up: number): number {
  const i = x - 6;
  if (i < 0 || i > 4 || up < 22 || up > 36) return 0;
  return up > 34 ? R.crag[2]! : up % 3 === 0 ? R.crag[4]! : R.rust[i > 2 ? 2 : 1]!;
}

/**
 * The sauna between the lighthouse and the boulder, as the crossroads has it (`crossroadsPicture.ts`): a tall little hut of
 * mint-green clapboards under a steep heavy roof, its window, its door and its crooked chimney; it leans with the round of the land.
 */
function sauna(put: Put, burns: boolean): void {
  const cx = 224, foot = Math.round(swellRow(cx)) + 8, k = slope(cx) * 0.55, lean = slope(cx) * 0.9, wide = 60, high = 52;
  const shown = new Uint8Array(wide * high);
  // each pixel of the picture asks which place of the upright hut it shows, so the lean leaves no holes
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
    const dx = i - wide / 2, dy = high - 10 - j, x = (dx - lean * dy) / (1 + lean * k), up = dy + x * k;
    shown[j * wide + i] = saunaRoof(Math.round(x), up) || saunaWall(Math.round(x), Math.round(up), burns) || saunaChimney(Math.round(x - Math.max(0, up - 25) * 0.16), Math.round(up));
  }
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
    const c = shown[j * wide + i]!;
    if (!c) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !shown[(j + b!) * wide + i + a!]);
    put(cx + i - wide / 2, foot - (high - 10) + j, edge ? R.rust[0]! : c);
  }
  // the grass stands up round its foot
  for (let x = -22; x <= 22; x++) {
    const y = foot + Math.round(x * k), tall = 1 + Math.round(3 * hash2(x, 1, 184));
    for (let up = -1; up <= tall; up++) put(cx + x, y - up, up < 0 ? of(F.bush, 0.42) : of(up === tall ? F.far : F.bush, up === tall ? 0.6 : 0.5));
  }
}

/**
 * Keri lighthouse from the water, after the crossroads' (`crossroadsPicture.ts`): the fat limestone drum with its two
 * hoops, the flat top's rim and railing, the slim rust-red column with its gallery, the lantern, the dome and its ball;
 * lit from the right in a few flat bands. Drawn grand, as in every scene. `T` is its height without the rod, `lean` how many pixels its top stands off its foot.
 */
function lighthouse(put: Put, cx: number, foot: number, T: number, lean: number, lit: boolean): void {
  const drumTop = foot - T * 0.54, rFoot = T * 0.165, rTop = T * 0.14, iron = F.rust;
  const mid = (y: number): number => cx + ((foot - y) / T) * lean + Math.sin(((foot - y) / T) * Math.PI);
  // everything round is seen from below: `arch` lifts the middle of a level edge
  const across = (y: number, r: number, tone: (u: number, x: number) => number, arch = 0): void => {
    for (let x = Math.ceil(mid(y) - r); x <= Math.floor(mid(y) + r); x++) { const u = (x - mid(y)) / r; put(x, y - Math.round(arch * (1 - u * u)), tone(u, x)); }
  };
  const band = (u: number, x: number, y: number): number => Math.round(clamp01(0.5 + 0.46 * u + 0.16 * (noise2(x / 3, y / 5, 154) - 0.5)) * 4) / 4;
  for (let y = Math.round(drumTop); y <= foot; y++) {
    const s = (y - drumTop) / (foot - drumTop), r = rTop + (rFoot - rTop) * s + Math.sin(s * Math.PI) * 0.8;
    across(y, r, (u, x) => {
      if (Math.abs(u) > 1 - 0.8 / r) return R.crag[1]!;
      const row = y + (1 - u * u) * (1.4 + 1.6 * (1 - s)), at = (row - drumTop) / (foot - drumTop);
      if (Math.abs(at - 0.4) < 0.016 || Math.abs(at - 0.7) < 0.016) return u > 0.1 ? R.rust[2]! : R.rust[1]!;
      const course = Math.floor(row) % 4 === 0 && hash2(x >> 2, Math.floor(row), 153) > 0.4;
      return of(F.crag, 0.36 + 0.58 * band(u, x, y) - (course ? 0.09 : 0) - (fbm(x / 2.5, y / 10, 2, 152) > 0.7 ? 0.1 : 0));
    });
  }
  const top = Math.round(drumTop);
  for (let k = 0; k < 3; k++) across(top - 1 + k, rTop + 1.6, (u) => (k === 2 ? R.crag[1]! : u > -0.1 ? R.crag[6]! : R.crag[4]!), 2);
  const rail = (y: number, r: number, tall: number): void => across(y - tall, r, (u, x) => { for (let k = 1; k < tall; k++) if ((x - Math.round(mid(y))) % 3 === 0) put(x, y - k - Math.round((r / 9) * (1 - u * u)), R.ink); return R.ink; }, r / 9);
  rail(top - 2, rTop + 0.6, 3);
  // the window high on the drum
  for (let k = 0; k < 4; k++) for (const dx of [2, 3]) put(mid(top + 8) + dx, top + 7 + k, R.ink);
  const gallery = Math.round(drumTop - T * 0.26);
  const metal = (y: number, r: number): void => across(y, r, (u, x) => (u < -0.75 ? iron[0]! : of(iron, 0.18 + 0.66 * band(u, x, y))));
  for (let y = gallery; y < top - 1; y++) metal(y, 3.4 + 0.9 * ((y - gallery) / (top - gallery)) + 3 * clamp01(1 - (top - y) / 6) ** 2);
  for (const dx of [0, 1]) for (let k = 0; k < 2; k++) put(mid(gallery + 10) + dx, gallery + 10 + k, R.ink);
  for (let k = 1; k <= 3; k++) across(gallery + k + 1, 6.6 - k, (u) => (Math.abs(u) > 0.7 ? R.ink : of(iron, 0.3)));
  for (let k = 0; k < 2; k++) across(gallery + k, 6.8, (u) => (k ? iron[1]! : u > 0 ? R.rust[3]! : R.rust[2]!));
  rail(gallery - 1, 6, 3);
  for (let y = gallery - 4; y < gallery; y++) metal(y, 2.8);
  const lens = gallery - 11;
  for (let y = lens; y < gallery - 4; y++) across(y, 3.7, (u, x) => (Math.abs(u) > 0.8 || x === Math.round(mid(y)) ? R.ink : lit ? of(F.ember, 0.95) : u > 0 ? R.sky[4]! : R.sky[2]!));
  across(gallery - 4, 5, (u) => (u > 0 ? R.rust[2]! : R.rust[1]!));
  for (let k = 0; k < 4; k++) across(lens - 1 - k, 4.6 * Math.sqrt(1 - (k / 4.2) ** 2), (u) => (u > 0.1 ? R.rust[2]! : u > -0.5 ? R.rust[1]! : R.rust[0]!));
  for (let k = 5; k < 12; k++) put(mid(lens), lens - k, k < 7 ? R.rust[1]! : R.ink);
}

/** A house of the lighthouse village: its corner's column, its foot's row over the land's top there, the widths of its end and its long side, its walls and its roof. */
interface House { x: number; foot: number; end: number; long: number; wall: number; rise: number; hip: boolean; roof: readonly number[]; walls: readonly number[]; lean: number; chimney: number }
/** A house's roof at a place, `x` from its corner (its end left of 0, its long side right of it) and `up` over its foot, sagging in its middle; 0 where it is not. */
function houseRoof({ end, long, wall, rise, hip, roof }: House, x: number, up: number): number {
  const v = (up - wall + 1) / (rise + 1), sag = Math.sin(clamp01((x + end) / (long + end)) * Math.PI) * 1.2 * v;
  if (v < 0 || v + sag / rise > 1) return 0;
  const from = -end / 2 + (hip ? long * 0.3 : 0), to = long - end / 2 - (hip ? long * 0.12 : -1);
  const right = long + 2 + (to - long - 2) * v, corner = 1 + (from - 1) * v, left = -end - 2 + (from + end + 2) * v;
  if (x >= corner && x <= right) return of(roof, v < 0.14 ? 0.1 : v > 0.82 ? 1 : Math.round(x + v * end * 0.5) % 5 === 0 ? 0.42 : 0.64);
  return hip && x >= left && x < corner ? of(roof, v < 0.14 ? 0.12 : 0.42) : 0;
}
/** Its walls: the end in the shade with one window, the long side in the light with a row of them; lit from inside at dusk and night. */
function houseWall({ end, long, wall, rise, hip, walls }: House, x: number, up: number, burns: boolean): number {
  const gable = x < 0, off = Math.abs(x + end / 2), top = gable && !hip ? wall + rise * (1 - off / (end / 2)) + (x > -end / 2 ? 2.5 : 0) : wall;
  if (x < -end || x > long || up < 0 || up > top) return 0;
  const pane = up > wall * 0.35 && up < wall * 0.82 && (gable ? off < 1.6 : x % 8 >= 3 && x % 8 < 6 && x < long - 1);
  if (pane) return burns && x < 9 ? of(F.ember, 0.85) : R.crag[1]!;
  return of(walls, gable ? 0.42 : up > wall - 1.5 ? 0.5 : 0.8);
}
function houseChimney({ wall, rise, chimney }: House, x: number, up: number): number {
  if (!chimney || x < chimney || x > chimney + 2 || up <= wall + rise * 0.6 || up > wall + rise + 4) return 0;
  return up > wall + rise + 2.5 ? R.crag[1]! : of(F.rust, x === chimney ? 0.2 : 0.5);
}
function house(put: Put, o: House, burns: boolean): void {
  const foot = Math.round(bellyRow(o.x)) + o.foot, at = (px: number, up: number): number => { const x = Math.round(px - o.lean * up); return houseChimney(o, x, up) || houseRoof(o, x, up) || houseWall(o, x, up, burns); };
  for (let up = 0; up <= o.wall + o.rise + 6; up++) for (let px = -o.end - 6; px <= o.long + 8; px++) {
    const c = at(px, up);
    if (c) put(o.x + px, foot - up, [at(px + 1, up), at(px - 1, up), at(px, up + 1), up ? at(px, up - 1) : 1].includes(0) ? R.rust[0]! : c);
  }
  for (let px = -o.end - 1; px <= o.long + 1; px++) for (let up = -1; up <= Math.round(2.4 * hash2(o.x + px, 1, 184)); up++) put(o.x + px, foot - up, of(F.bush, up < 0 ? 0.42 : 0.6));
}

/**
 * The land with what stands on it. The lighthouse village as the world model places its houses, seen from the docks: the
 * side building at the lighthouse's foot and the cinema house to the left of it behind the swell's top, both under tin
 * roofs; the red shed and the old boat shed to the right of it; the sauna nearer, on its own swell.
 */
export function paintVillage(brush: KitBrush, w: number, burns: boolean): void {
  const put: Put = (x, y, c) => brush.put(Math.round(x), Math.round(y), c), tin = [of(F.sea, 0.1), of(F.sea, 0.3), of(F.sea, 0.42), of(F.sea, 0.52), of(F.shingle, 0.8)], foot = Math.round(bellyRow(94)) + 4;
  house(put, { x: 30, foot: 3, end: 11, long: 21, wall: 10, rise: 9, hip: true, roof: tin, walls: F.shingle, lean: -0.1, chimney: 0 }, burns);
  house(put, { x: 58, foot: 3, end: 6, long: 30, wall: 12, rise: 9, hip: false, roof: tin, walls: F.shingle, lean: -0.05, chimney: 8 }, burns);
  lighthouse(put, 94, foot, 118, -7, burns);
  land(put, w);
  house(put, { x: 172, foot: 5, end: 9, long: 15, wall: 7, rise: 8, hip: false, roof: F.crag, walls: F.wood.slice(0, 7), lean: 0.12, chimney: 0 }, false);
  house(put, { x: 130, foot: 6, end: 10, long: 25, wall: 10, rise: 9, hip: false, roof: F.wood.slice(2, 9), walls: F.thatch, lean: 0.07, chimney: 0 }, burns);
  sauna(put, burns);
  growth(brush);
  stones(put);
}

// ---- the sea

export function seaOf(l: Lens, w: number, h: number, stands: readonly SeaStand[]): SeaGround {
  return {
    width: w, height: h, horizon: l.horizon, glint: 604, stands,
    place(x, y) {
      if (y <= l.horizon) return null;
      // how far out is told in rows here: a stony shelf runs a dozen rows out from the whole beach
      const far = (l.eye * l.k) / (y + 0.5 - l.horizon), shore = (y + 0.5 - edgeRow(x)) * 0.17;
      return shore > 0 || x < 0 ? { shore: Math.max(0.01, shore), gx: ((x - l.middle) * far) / l.k, gz: far } : null;
    },
    moon: (x, y) => {
      const depth = y - l.horizon, wobble = 10 * (fbm(x / 30, depth / 5, 2, 215) - 0.5);
      return smooth(w * 0.72, w * 0.84, x + wobble * 2) * smooth(12, 26, depth + wobble);
    },
  };
}

/**
 * The dark of a leg on the water, as the kit's reflection tells it (`water.md` rule 5), for legs as near as these: a
 * first blob that touches the foot, then lens-shaped ones that shift aside, shrink and part, only their cores near black.
 */
function legShade(brush: KitBrush, { x, y, r }: SeaStand): void {
  const seed = Math.round(x * 7 + y * 3), step = 2 + r * 0.75;
  for (let j = 0; j < 5; j++) {
    const high = Math.max(0.8, r * (0.55 - 0.08 * j)), half = r * (1.5 - 0.17 * j) * (0.8 + 0.5 * hash2(seed, j, 239)) + 1;
    const cy = y + j * step, cx = x + (j ? (hash2(seed, j, 237) - 0.5) * r * 1.5 + WAY * j * 0.4 : 0);
    for (let dy = -Math.ceil(high); dy <= high; dy++) for (let dx = -Math.ceil(half); dx <= half; dx++) {
      const d = (dx / half) ** 2 + (dy / high) ** 2 + 0.3 * (hash2((dx + seed) >> 1, dy + j * 9, 238) - 0.5);
      if (d > 1) continue;
      const under = brush.under?.(cx + dx, cy + dy);
      if (under && !under.thing) brush.put(cx + dx, cy + dy, d < 0.35 && j < 3 ? R.wood[0]! : d < 0.7 ? of(F.sea, 0) : of(F.sea, 0.12));
    }
  }
}

/** The sea as the docks picture has it: the dark far band, the brighter body, the bands that curl round what stands in it, dark reflections under the legs. */
export function paintSea(brush: KitBrush, ground: SeaGround): void {
  const o = optionsOf(sea, undefined, { band: 33, way: WAY, mix: 0 });
  // a floor of one tone first, for the few pixels between the water's edge and the shingle
  for (let y = ground.horizon; y < ground.height; y++) for (let x = 0; x < ground.width; x++) brush.put(x, y, of(F.sea, 0.6));
  // no whitecaps in the cove: a lone white dash reads as a fault
  sea.paint({ ...brush, run: { ...brush.run, foam: of(F.sea, 0.8) } }, ground, o, 0);
  rings.paint(brush, ground, o, 0);
  for (const s of ground.stands) if (s.leg) legShade(brush, s);
}

/** The fisherman's rowing boat (`rowBoat.ts`), moored at the walk's end: the stern at the water in fine pixels. */
export const BOAT = { x: 127, y: HORIZON + 41, long: 120 } as const;
export function paintBoat(put: Put): void {
  const { x, y, frames } = paintRowBoat({ ink: R.ink, hull: F.shingle, red: F.rust, wood: F.wood, stone: F.crag, shingle: F.shingle, sponge: F.thatch, dry: F.thatch, sea: F.sea, tar: F.wood, lit: null }, 1, 40);
  const b = frames[0]!, from = 1, to = BOAT.long - 13;
  // its dark on the water: lens-shaped bits of the hull's red-brown, long under the keel, parting further down
  for (let dy = -2; dy <= 12; dy++) for (let dx = from - 4; dx <= to + 6; dx++) {
    const u = (dx - (from + to) / 2) / ((to - from) / 2), d = dy / 12, gap = noise2((dx + 40) / 9, dy / 1.5, 141);
    if (Math.abs(u) > 1.03 - 0.32 * d * d || gap < 0.12 + 0.62 * Math.max(0, d)) continue;
    put(BOAT.x + dx, BOAT.y + dy, d < 0.3 ? R.wood[0]! : gap > 0.6 ? of(F.wood, 0.1) : of(F.sea, 0.05));
  }
  // the water bows up at both ends and laps over the lowest strake here and there
  const waterline = (dx: number): number => { const u = (dx - (from + to) / 2) / ((to - from) / 2); return -Math.round(2.6 * Math.min(1.2, u * u) + (noise2(dx / 7, 3, 142) > 0.66 ? 1.4 : 0)); };
  b.pixels.forEach((c, i) => {
    const dx = x + (i % b.width), dy = y + Math.floor(i / b.width);
    // its own mooring lines are for a quay; here it lies at anchor
    if (c && dx > -18 && dx < BOAT.long + 3 && dy <= waterline(dx)) put(BOAT.x + dx, BOAT.y + dy, c);
  });
  for (let dx = from - 3; dx <= to + 5; dx++) if (noise2(dx / 5, 8, 143) > 0.46) put(BOAT.x + dx, BOAT.y + waterline(dx) + 1, of(F.sea, 0.9));
}
/** Its rope, over the walk's end: slack from the bow to a turn round the landing's outer post. */
const POST = { x: 238, y: 291 } as const;
export function paintMooring(put: Put): void {
  const from = { x: BOAT.x + BOAT.long - 4, y: BOAT.y - 39 }, to = POST;
  for (let t = 0; t <= 1; t += 0.01) {
    const px = from.x + (to.x - from.x) * t, py = from.y + (to.y - from.y) * t + 7 * Math.sin(Math.PI * t);
    put(px, py + 1, of(F.thatch, 0.25)); put(px, py, of(F.thatch, 0.62));
  }
  for (let k = 0; k < 3; k++) for (let dx = 0; dx < 11; dx++) put(to.x - 1 + dx, to.y + k * 2 + (dx > 2 && dx < 8 ? 1 : 0), of(F.thatch, dx > 7 ? 0.7 : dx > 3 ? 0.55 : 0.3));
}

// ---- the fire's light

/**
 * The fire's halo at dusk and night, on the bare sky only: a warm heart, a ring with a ragged edge, and
 * single sparks of light that scatter out into the dark (`light-and-heat.md`; after Woodtick, mi2-bg-0-014).
 */
export function paintHalo(brush: KitBrush, LIGHT: { x: number; y: number }): void {
  if (!lampLit(brush)) return;
  for (let dy = -34; dy <= 34; dy++) for (let dx = -34; dx <= 34; dx++) {
    const x = LIGHT.x + dx, y = LIGHT.y + dy, under = brush.under?.(x, y);
    if (!under || under.thing) continue;
    const far = Math.hypot(dx, dy * 0.92) + 2.4 * (hash2(Math.round(Math.atan2(dy, dx) * 7), 1, 181) - 0.5), lone = hash2(x, y, 182);
    if (far < 14) brush.put(x, y, R.ember[4]!);
    else if (far < 18) brush.put(x, y, R.ember[3]!);
    else if (far < 32 && lone > 0.62 + 0.38 * ((far - 18) / 14)) brush.put(x, y, far < 23 ? R.ember[3]! : R.ember[2]!);
  }
}

/** The warm tone a lit plane takes from the fire: `level` 1 to 3, by how near it lies and how it faces the flame; `own` is its place in its own run. */
export const warmed = (level: number, own: number): number => of(F.ember, [0, 0.16, 0.34, 0.5][level]! + (own > 0.62 ? 0.09 : own < 0.4 ? -0.1 : 0));
