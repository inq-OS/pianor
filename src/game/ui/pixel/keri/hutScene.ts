import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01, smoothstep as smooth } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { STAR_SKY, starField } from '../paint/stars.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { KERI_HOURS, scenePalette } from './keriPalette.ts';
import { optionsOf, type KitBrush } from './kit/kit.ts';
import { lampLit } from './kit/lights.ts';
import { rings, sea, type SeaGround, type SeaStand } from './kit/water.ts';
import { KIT_WOOD } from './kit/wood.ts';
import { paintRowBoat } from './rowBoat.ts';

/**
 * What lies round the docks hut in its picture from the sea (`hutPicture.ts`): the streaky sky and its clouds, Keri's low
 * shore with the lighthouse on it, the sea in the docks picture's manner (the kit's water), the fisherman's rowing boat
 * in the open water at the left, and the lantern on its crooked pole at the top of the stair. The viewer looks back at
 * the island, so the wind from the west blows to the left here.
 */

/** The rock: violet in its shade, a warm pale grey in the sun (the hue turns as MI2's cliff does). The lighthouse's limestone is the same stone. */
const CRAG = [0x120c18, 0x2a2238, 0x483c54, 0x6e6072, 0x968889, 0xbdb2a5, 0xe2dcc6] as const;
/** What weeps out of the rock's seams, and the lighthouse's iron. */
const RUST = [0x34161e, 0x683430, 0x9c5c46, 0xc89474] as const;
const THATCH = [0x180c12, 0x3a2220, 0x623e28, 0x8c663a, 0xb5904e, 0xd8b974, 0xeedfaa] as const;
export const SHARED = scenePalette({ wood: KIT_WOOD, thatch: THATCH, crag: CRAG, rust: RUST }, ['far', 'bush', 'shingle', 'stone', 'near'], { sky: 3 });
const R = SHARED.run, F = SHARED.fine;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;

type Put = (x: number, y: number, colour: number) => void;
/** The wind's way in this view: to the left. */
const WAY = -1;
/** The moon stands on the side the light comes from. */
const MOON = { x: 566, y: 44, r: 9 } as const;

// ---- the sky

/** The clouds, back to front, each its own (art-direction rule 13), their heads to the left: the wind's way. Left edge and top in fine pixels. */
const CLOUDS: readonly { at: readonly [number, number]; spec: CurlSpec }[] = [
  { at: [70, 172], spec: { length: 74, girth: 5, belly: 0.5, neck: 1, taper: 0.6, bend: 1, wave: 1, phase: 0.3 } },
  { at: [560, 152], spec: { length: 60, girth: 5, belly: 0.45, neck: 1, taper: 0.55, bend: 1, wave: 1.1, phase: 1.2 } },
  { at: [28, 34], spec: { length: 128, girth: 36, belly: 0.8, neck: 0.9, taper: 1.2, bend: 9, wave: 0.8, phase: 0.15, rise: 8, head: { size: 24, turns: 1.2 } } },
  { at: [524, 66], spec: { length: 128, girth: 13, belly: 0.7, neck: 0.9, taper: 0.9, bend: 6, wave: 1.2, phase: 0.6, head: { size: 14, turns: 1.25 } } },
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

/** How far off the shore's water edge is in a column (metres): the shore the walk comes from at the right, bending away to the left. */
const COAST: readonly (readonly [number, number])[] = [[-40, 330], [30, 230], [120, 165], [240, 120], [400, 78], [500, 54], [570, 41], [700, 33]];
const between = (t: readonly (readonly [number, number])[], x: number): number => {
  for (let i = 1; i < t.length; i++) if (x <= t[i]![0]) { const [a, p] = t[i - 1]!, [b, q] = t[i]!; return p + (q - p) * clamp01((x - a) / (b - a)); }
  return t[t.length - 1]![1];
};
/** The sea as the viewer sees it: the eye's height over it and the picture's pixels per metre at one metre. */
export interface Lens { horizon: number; eye: number; k: number; middle: number }
const coastRow = (l: Lens, x: number): number => l.horizon + (l.eye * l.k) / (between(COAST, x) * (1 + 0.05 * (noise2(x / 22, 3, 121) - 0.5)));

/**
 * Keri's low shore: a strip of pale shingle, a line of dark growth on it, the meadow in a few level tones, and junipers and
 * bushes in clumps along its top. It thins out to the point at the left, where the open sea begins. Nothing on it but the lighthouse.
 */
export function paintShore(put: Put, w: number, l: Lens): void {
  for (let x = 0; x < w; x++) {
    const near = coastRow(l, x) - l.horizon, land = smooth(6, 90, x + 10 * noise2(x / 9, 1, 122));
    const foot = Math.round(l.horizon + near), stones = 1 + near * 0.26, size = 0.5 + near / 22;
    // the ground's own top, low and nearly level, and the clumps that stand on it, no two alike
    const ground = l.horizon - land * (2 + 5 * size + 3 * noise2(x / 34, 2, 123) + 2.4 * size * (noise2(x / 7, 5, 119) - 0.5));
    const clump = Math.max(0, fbm(x / (11 * size + 5), 7, 2, 124) - 0.4) * 36 * size * land + 2.4 * (noise2(x / 2.6, 9, 125) - 0.5) * size;
    const top = Math.round(ground - Math.max(0, clump));
    for (let y = top; y < foot; y++) {
      const up = foot - y;
      if (up <= stones) { put(x, y, of(F.shingle, 0.45 + 0.4 * (hash2(x >> 1, y, 126) > 0.35 ? 1 : 0.2))); continue; }
      if (up <= stones + 1 + size * 1.6 * noise2(x / 5, 4, 127)) { put(x, y, of(F.bush, 0.24)); continue; }
      if (y < ground) {
        // a clump: lit along its top on the light's side, dark under
        const d = y - top, lit = noise2(x / (2.6 * size + 1), y / 2.2, 128);
        put(x, y, d < 1 + size * lit * 1.6 ? of(F.bush, 0.72) : lit > 0.62 ? of(F.bush, 0.56) : lit < 0.3 ? of(F.bush, 0.14) : of(F.bush, 0.36));
        continue;
      }
      const lane = noise2(x / (16 * size), (y - l.horizon) / (1.3 * size), 129);
      const tuft = hash2(x >> 1, y, 130) > 0.86 ? 0.16 : 0;
      put(x, y, lane > 0.74 ? of(F.far, 0.66 - tuft) : lane > 0.5 ? of(F.far, 0.33 - tuft) : lane > 0.3 ? of(F.far, 0) : of(F.bush, 0.46));
    }
  }
}

/**
 * Keri lighthouse from the water, after the crossroads' (`crossroadsPicture.ts`): the fat limestone drum with its two
 * hoops, the flat top's rim and railing, the slim rust-red column with its gallery, the lantern, the dome and its ball;
 * lit from the right in a few flat bands. Drawn grand, as in every scene. `T` is its height without the rod.
 */
export function paintLighthouse(put: Put, cx: number, foot: number, T: number, lit: boolean): void {
  const drumTop = foot - T * 0.54, rFoot = T * 0.165, rTop = T * 0.14, iron = F.rust;
  const mid = (y: number): number => cx + ((foot - y) / T) * 1.4 + Math.sin(((foot - y) / T) * Math.PI);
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

// ---- the sea

export function seaOf(l: Lens, w: number, h: number, stands: readonly SeaStand[]): SeaGround {
  return {
    width: w, height: h, horizon: l.horizon, glint: 604, stands,
    place(x, y) {
      if (y <= l.horizon) return null;
      const far = (l.eye * l.k) / (y + 0.5 - l.horizon), shore = between(COAST, x) - far;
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
  sea.paint(brush, ground, o, 0);
  rings.paint(brush, ground, o, 0);
  for (const s of ground.stands) if (s.leg) legShade(brush, s);
}

/** The fisherman's rowing boat (`rowBoat.ts`), afloat in the open water at the left: the stern at the water in fine pixels. */
export const BOAT = { x: 52, y: 296, long: 120 } as const;
export function paintBoat(put: Put): void {
  const { x, y, frames } = paintRowBoat({ ink: R.ink, hull: F.shingle, red: F.rust, wood: F.wood, stone: F.stone, shingle: F.shingle, sponge: F.thatch, dry: F.thatch, sea: F.sea, tar: F.wood, lit: null });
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
  // the anchor's rope from the bow, slack, and a ring where it goes in
  const end = { x: BOAT.x + BOAT.long + 23, y: BOAT.y - 5 };
  for (let t = 0; t <= 1; t += 0.01) {
    const px = BOAT.x + BOAT.long + 23 * t, py = BOAT.y - 41 + 36 * t + 7 * Math.sin(Math.PI * t) * (1 - t);
    put(px, py + 1, of(F.thatch, 0.25)); put(px, py, of(F.thatch, 0.62));
  }
  for (let a = 0; a < 360; a += 5) if (Math.abs(a - 90) > 35) put(end.x + 6 * Math.cos((a * Math.PI) / 180), end.y + 1 + 1.7 * Math.sin((a * Math.PI) / 180), of(F.sea, 0.88));
}

// ---- the lantern

/** The lantern's hook at the pole's tip, and the pole from its foot on the rock's shoulder to its tip: a crooked driftwood stem. */
const HOOK = { x: 498, y: 115 } as const;
/** Its flame. */
export const LIGHT = { x: HOOK.x, y: HOOK.y + 21 } as const;
const POLE: readonly (readonly [number, number])[] = [[500, 196], [507, 180], [508, 161], [516, 143], [516, 125], [511, 110], [501, 108], [490, 103]];

/** A point along the pole, `t` from its foot (0) to its tip (1). */
function along(t: number): [number, number] {
  const n = POLE.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, q = (k: number): readonly [number, number] => POLE[Math.max(0, Math.min(n, k))]!;
  const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
  const at = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f);
  return [at(0), at(1)];
}

/** The pole, thicker at its foot: a lit side to the right, its body, a dark side, an ink line round it. When the lantern burns, the side that faces it is warm. */
function paintPole(put: Put, burns: boolean): void {
  const stem = new Map<string, [number, number, number]>();
  for (let t = 0; t <= 1; t += 0.002) {
    const [x, y] = along(t), [x2, y2] = along(Math.min(1, t + 0.01)), len = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / len, ny = (x2 - x) / len;
    const half = 3.6 - 1.7 * t + 0.5 * Math.sin(t * 17);
    for (let s = -half - 1; s <= half + 1; s += 0.4) {
      const u = s / half, light = nx * u * 0.8 - ny * u * 0.6, px = Math.round(x + nx * s), py = Math.round(y + ny * s), key = `${px},${py}`;
      const knot = noise2(t * 26, u * 1.6, 171) > 0.72 ? -0.14 : 0;
      const lx = LIGHT.x - px, ly = LIGHT.y - py, off = Math.hypot(lx, ly), toward = (u * (nx * lx + ny * ly)) / off;
      const warm = !burns || off > 58 ? 0 : toward > 0.4 ? (off < 34 ? 0.62 : 0.42) : toward > 0 ? (off < 34 ? 0.4 : 0.2) : 0;
      const c = Math.abs(u) > 1 ? R.wood[0]! : warm ? of(F.ember, warm) : of(F.wood, (light > 0.45 && !burns ? 0.8 : light > -0.2 ? 0.54 : 0.3) + knot);
      if (Math.abs(u) <= 1 || !stem.has(key)) stem.set(key, [px, py, c]);
    }
  }
  for (const [x, y, c] of stem.values()) put(x, y, c);
  // where a branch was broken off
  for (const [dx, dy, t] of [[4, 0, 0.8], [5, -1, 0.8], [5, 0, 0.54], [6, -2, 0.95], [6, -1, 0.3], [7, -2, 0], [7, -1, 0], [6, 0, 0], [5, 1, 0], [6, -3, 0], [5, -2, 0]] as const) put(512 + dx, 151 + dy, of(F.wood, t));
}

/** The chips of rock that wedge the pole's foot: each a pale top over a darker face, sunk in the crack behind the rock's rim. */
const CHIPS: readonly { edge: readonly (readonly [number, number])[]; top: number }[] = [
  { edge: [[489, 199], [492, 191], [498, 193], [500, 201], [493, 203]], top: 195 },
  { edge: [[501, 200], [502, 192], [508, 190], [511, 197], [509, 202]], top: 195 },
  { edge: [[496, 204], [499, 197], [505, 199], [506, 204]], top: 200 },
];
function paintWedge(put: Put, burns: boolean): void {
  for (const { edge, top } of CHIPS) {
    // how deep inside the chip's straight edges a point lies, in pixels (its corners go round one way)
    const inside = (x: number, y: number): number => Math.min(...edge.map(([ax, ay], i) => { const [bx, by] = edge[(i + 1) % edge.length]!; return ((by - ay) * (ax - x) + (bx - ax) * (y - ay)) / Math.hypot(bx - ax, by - ay); }));
    for (let y = 188; y < 206; y++) for (let x = 486; x < 514; x++) {
      const d = inside(x, y);
      if (d < 0) continue;
      const slope = y - top - (x - edge[0]![0]) * 0.12;
      put(x, y, d < 0.9 && slope > 0 ? R.crag[0]! : burns && slope < 0 ? of(F.ember, 0.4) : of(F.crag, slope < 0 ? 0.84 : x > edge[1]![0] + 4 ? 0.5 : 0.34));
    }
  }
}

/** The glass, fat in its middle, between its bars: pale by day, a flame in it when it burns. */
function paintGlass(put: Put, x: number, top: number, burns: boolean): void {
  for (let k = 0; k < 19; k++) {
    const v = k / 18, half = 7.6 + 2.6 * Math.sin(Math.PI * (0.15 + 0.75 * v));
    for (let dx = -Math.round(half); dx <= Math.round(half); dx++) {
      const u = dx / half, bar = Math.abs(dx) === Math.round(half) || Math.abs(dx - Math.round(half * 0.36)) < 1 || Math.abs(dx + Math.round(half * 0.36)) < 1 || k === 9;
      const flame = Math.hypot(dx / 3.4, (k - 11) / 6.5);
      const day = u < -0.45 ? 0.5 : u > 0.5 ? 0.95 : k > 12 ? 0.62 : 0.78;
      const night = flame < 0.55 ? 1 : flame < 1.3 ? 0.86 : 0.7;
      put(x + dx, top + k, bar ? R.ink : burns ? of(F.ember, night) : of(F.shingle, day));
    }
  }
}

/**
 * The big lantern at the top of the stair, hung from a crooked driftwood pole that is wedged into the rock's shoulder with
 * stones: an iron cap with a smoke hole, a fat glass between bars, an iron foot. Its glass is pale by day and burns at dusk and night.
 */
export function paintLantern(put: Put, burns: boolean): void {
  paintPole(put, burns);
  paintWedge(put, burns);
  const { x, y } = HOOK, iron = (t: number): number => of(F.crag, t);
  // the ring it hangs by
  for (const [dx, dy] of [[0, -3], [-1, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, 2]] as const) put(x + dx, y + dy, R.ink);
  // the cap, a dented cone with a chimney
  for (let k = 0; k < 9; k++) {
    const half = k < 3 ? 3 : k === 3 ? 4 : 3 + (k - 3) * 1.7;
    for (let dx = -Math.round(half); dx <= Math.round(half); dx++) { const u = dx / half; put(x + dx, y + 2 + k, Math.abs(u) > 0.92 || k === 0 || k === 8 ? R.ink : iron(u > 0.35 ? 0.62 : u > -0.4 ? 0.36 : 0.2)); }
  }
  paintGlass(put, x, y + 11, burns);
  // its foot
  for (let k = 0; k < 4; k++) { const half = k < 2 ? 9 : 6; for (let dx = -half; dx <= half; dx++) put(x + dx, y + 30 + k, Math.abs(dx) === half || k === 3 ? R.ink : iron(dx > 3 ? 0.58 : dx > -4 ? 0.34 : 0.2)); }
}

/**
 * The lantern's halo at dusk and night, on the bare sky only: a pale yellow heart, a warm ring with a ragged edge, and
 * single sparks of light that scatter out into the dark (`light-and-heat.md`; after Woodtick, mi2-bg-0-014).
 */
export function paintHalo(brush: KitBrush): void {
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

/** The warm tone a lit plane takes from the lantern: `level` 1 to 3, by how near it lies and how it faces the flame; `own` is its place in its own run. */
export const warmed = (level: number, own: number): number => of(F.ember, [0, 0.16, 0.34, 0.5][level]! + (own > 0.62 ? 0.09 : own < 0.4 ? -0.1 : 0));
