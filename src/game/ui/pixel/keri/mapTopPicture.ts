import { MAP_MAIN, MAP_ROOM } from '../../../../core/layout/keriMap.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { createBitmap, type Bitmap } from '../bitmap.ts';
import { clamp01, smoothstep as smooth } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, dot, mul, rayOf, seen, Stage, viewFrom, type V3 } from '../paint/stage.ts';
import { paintClouds, grown, type SkyCloud } from './kit/clouds.ts';
import { CLOUDS as SHAPES } from './kit/cloudShapes.ts';
import { bushAt } from './kit/bushes.ts';
import { brushOn, type KitBrush } from './kit/kit.ts';
import { alongShore, bent, inland, landHeight, lineAt, MAP_VIEW, offWay, onLand, onPlaza, seaAt, SPOT, SUN, TAIL, upBank, wayAt, type Flat } from './mapTopGround.ts';
import { compass, mapTopScroll, type MapScroll } from './mapTopChart.ts';
import { F, INKS, of } from './mapTopInks.ts';
import { MADE, mapTopBuild, SHADELESS } from './mapTopThings.ts';
import type { MapFire } from './mapFire.ts';
import { fireShine, mapFiresBurn, mapTopFires, mapWindowsLit } from './mapTopLights.ts';
import { thingTone } from './mapTopTones.ts';
import { leanRock } from './leanRock.ts';
import { seaRock } from './seaRock.ts';

/**
 * The travel map's top half: Keri from the warden's house to the village, the pier and the tail, seen from the air off its
 * west end. The manner is the 1991 game's island maps: dark olive land brushed into lit and shaded flanks, brown bank
 * faces under it, a near-white rim of shallows, thin dark ripples that follow the shore, a deep saturated sea, and places
 * drawn far too large. Fine pixels, back to front: sea, land with what stands on it, then rocks, bushes and the pine.
 */

type Put = (x: number, y: number, colour: number) => void;
/**
 * The picture is painted larger than the part every screen shows (`MAP_MAIN`): more sea left and right and more sky above. Columns
 * and rows count from that part's corner, so `X0` and `Y0` are below nought; `put` and `near` take them so, `cell` is a pixel's place in the picture.
 */
const { w: MAIN, h: H } = MAP_MAIN, X0 = -MAP_ROOM.side, Y0 = -MAP_ROOM.up, X1 = MAIN + MAP_ROOM.side, W = X1 - X0, ROWS = H - Y0;
const cell = (x: number, y: number): number => (y - Y0) * W + x - X0;
const inPicture = (x: number, y: number): boolean => x >= X0 && x < X1 && y >= Y0 && y < H;

export const MAP_TOP_CLOUDS: readonly SkyCloud[] = [
  { at: [186, 26], shape: grown(SHAPES.hook, 0.62, 141) },
  { at: [330, 22], shape: grown(SHAPES.comet, 0.66, 142) },
  { at: [560, 66], shape: grown(SHAPES.heap, 0.42, 143, 0.9) },
];

export interface MapTopPicture {
  palette: readonly number[];
  /** The picture with the sea in two states: the ripples a step nearer the shore, the swell's strokes gone on. */
  frames: Bitmap[];
  clouds: { x: number; y: number; bitmap: Bitmap }[];
  /** The parchment with the island's name, a picture with colours of its own, laid over all. */
  scroll: MapScroll;
  /** The fires that burn at this hour, laid over it as the game runs. */
  fires: MapFire[];
}

/** How far each pixel lies from the land in the picture, in pixels; a step down counts more, for the sea lies aslant. */
function offLand(isLand: (i: number) => boolean): Float32Array {
  const d = new Float32Array(W * ROWS), down = 1.55, askew = 1.85;
  for (let i = 0; i < d.length; i++) d[i] = isLand(i) ? 0 : 1e6;
  const least = (i: number, x: number, y: number, dx: number, dy: number, far: number): void => { const X = x + dx, Y = y + dy; if (inPicture(X, Y)) d[i] = Math.min(d[i]!, d[cell(X, Y)]! + far); };
  for (let y = Y0; y < H; y++) for (let x = X0; x < X1; x++) { const i = cell(x, y); least(i, x, y, -1, 0, 1); least(i, x, y, 0, -1, down); least(i, x, y, -1, -1, askew); least(i, x, y, 1, -1, askew); }
  for (let y = H - 1; y >= Y0; y--) for (let x = X1 - 1; x >= X0; x--) { const i = cell(x, y); least(i, x, y, 1, 0, 1); least(i, x, y, 0, 1, down); least(i, x, y, 1, 1, askew); least(i, x, y, -1, 1, askew); }
  return d;
}

const TAIL_LINE: readonly Flat[] = TAIL.map(([x, z]) => [x, z]);
const TAIL_AT: readonly number[] = TAIL_LINE.map((_, i) => { let s = 0; for (let k = 1; k <= i; k++) s += Math.hypot(TAIL_LINE[k]![0] - TAIL_LINE[k - 1]![0], TAIL_LINE[k]![1] - TAIL_LINE[k - 1]![1]); return s; });
/** How shallow the water over the tail is: 0 open sea, 1 cobbles just under it. */
function shoal(x: number, z: number): { shallow: number; off: number; along: number } {
  const q = lineAt(TAIL_LINE, x, z), k = Math.max(1, TAIL_AT.findIndex((s) => s >= q.along - 1e-6)), t = (q.along - TAIL_AT[k - 1]!) / (TAIL_AT[k]! - TAIL_AT[k - 1]!);
  const half = (TAIL[k - 1]![2] * (1 - t) + TAIL[k]![2] * t) * (0.86 + 0.34 * noise2(q.along / 17, q.side, 670)), off = (q.off * q.side) / half;
  return { shallow: clamp01(1.5 - 1.05 * Math.abs(off)), off, along: q.along };
}

function sea(put: Put, off: Float32Array, state: 0 | 1): void {
  for (let y = Y0; y < H; y++) for (let x = X0; x < X1; x++) {
    const at = seaAt(rayOf(MAP_VIEW, x, y)), i = cell(x, y);
    if (!at) { put(x, y, of(F.sky, 0.72 + 0.3 * smooth(0, 14, y) - 0.4 * smooth(0, Y0, y + 7 * (fbm(x / 60, y / 7, 2, 688) - 0.5)))); continue; }
    const d = off[i]! + 3 * (fbm(x / 13, y / 8, 2, 671) - 0.5);
    // the open sea: broad patches of lighter and darker blue, as washes run into each other
    let t = 0.25 + 0.42 * (fbm(x / 80, y / 30, 3, 672) - 0.5) + 0.16 * (fbm(x / 16, y / 5, 2, 673) - 0.5) + 0.1 * smooth(40, 0, y);
    // the shallows: white at the stones, through pale and bright blue into the deep
    t = Math.max(t, d < 2.6 ? 1 : d < 5.4 ? 0.86 : d < 9 ? 0.74 : 0.69 - 0.14 * smooth(9, 26, d) - 0.34 * smooth(26, 120, d) + 0.1 * (fbm(x / 22, y / 9, 2, 689) - 0.5));
    // ripples: thin dark lines that keep to the shore's shape, broken
    const ring = (from: number, wide: number, seed: number): boolean => Math.abs(d + 2.4 * (noise2(x / 21, y / 13, seed) - 0.5) - from) < wide && noise2(x / 15, y / 11, seed + 1) > 0.44;
    if (ring(12 - 2 * state, 0.62, 674) || ring(18.5 - 2.4 * state, 0.55, 676) || (ring(27 - 3 * state, 0.5, 678) && noise2(x / 9, y / 9, 680) > 0.45)) t = Math.max(0.12, t - 0.36);
    const s = at.x > 90 && at.z < 0 ? shoal(at.x, at.z) : null;
    if (s && s.shallow > 0.1 + 0.16 * noise2(x / 6, y / 3, 681)) {
      const bed = clamp01(s.shallow * (0.72 + 0.24 * smooth(260, 60, s.along)) + 0.3 * (fbm(x / 9, y / 2.6, 2, 682) - 0.5) - (Math.abs(noise2(x / 19, y / 5, 687) - 0.5) < 0.035 ? 0.2 : 0));
      if (bed * 0.9 > t - 0.34) { put(x, y, of(F.shoal, bed)); continue; }
    }
    put(x, y, of(F.water, clamp01(t)));
  }
  // the swell's own strokes: a pale dash with a dark one under it, longer toward the viewer
  for (let n = 0; n < 230 + 60; n++) {
    const across = hash2(n, 1, 683), y = Math.floor(14 + (H - 16) * hash2(n, 2, 683));
    // the last ones lie beside the part every screen shows
    const x = Math.floor(n < 230 ? MAIN * across : across < 0.5 ? X0 * 2 * across : MAIN + (X1 - MAIN) * (across * 2 - 1)) + 4 * state;
    if (x >= X1 || off[cell(x, y)]! < 34) continue;
    const at = seaAt(rayOf(MAP_VIEW, x, y));
    if (at && at.x > 90 && at.z < 0 && shoal(at.x, at.z).shallow > 0) continue;
    const long = 3 + Math.round((2 + y / 46) * hash2(n, 3, 683));
    for (let k = 0; k < long; k++) { const dy = k === 0 || k === long - 1 ? 1 : 0; put(x + k, y + dy, of(F.water, 0.5)); if (!dy) put(x + k, y + 1, of(F.water, 0.12)); }
  }
}

/** The waves that break over the tail where it dives, on its right side. */
function breakers(put: Put): void {
  for (const [side, from, to] of [[-0.62, 6, 92], [0.7, 20, 60]] as const) for (let s = from; s < to; s += 0.7) {
    const k = Math.max(1, TAIL_AT.findIndex((q) => q >= s)), t = (s - TAIL_AT[k - 1]!) / (TAIL_AT[k]! - TAIL_AT[k - 1]!), [ax, az, ah] = TAIL[k - 1]!, [bx, bz, bh] = TAIL[k]!;
    const long = Math.hypot(bx - ax, bz - az), n: Flat = [-(bz - az) / long, (bx - ax) / long], half = (ah + (bh - ah) * t) * (side + 0.3 * (noise2(s / 6, side, 684) - 0.5));
    if (noise2(s / 5, side * 9, 685) < 0.42) continue;
    const [x, y] = seen(MAP_VIEW, bent([ax + (bx - ax) * t + n[0] * half, 0, az + (bz - az) * t + n[1] * half]));
    put(x, y, of(F.water, 1));
    if (noise2(s / 3, 3, 686) > 0.5) put(x, y + 1, of(F.water, 0.8));
  }
}

/** Where a way goes down through the bank to the water: the boats' slip on trodden earth, the docks' trail on worn steps. */
function wayDown(x: number, z: number, up: number, cast: boolean): number {
  if (wayAt(x, z).kind === 'slip') return trailTone(x, z, cast, -2);
  return of(F.cliff, (cast ? 0.44 : 0.84) - (up > 0 && (up * 5) % 1 < 0.4 ? 0.26 : 0) + 0.12 * (noise2(x / 3, z / 3, 689) - 0.5));
}
/** The land at a place: turf brushed into flanks, trodden ways, the paved plaza, the bank's slabs, the beach. */
function landTone(x: number, z: number, n: V3, cast: boolean, px: number, py: number): number {
  const d = inland(x, z), up = upBank(x, z, d) + 0.5 * (noise2(x / 5, z / 5, 690) - 0.5), sun = dot(n, SUN), speck = hash2(px, py, 691);
  if (up < 1.1 && offWay(x, z) < 0) return wayDown(x, z, up, cast);
  if (up < 0) {
    // the beach: bleached cobbles, wet at the sea's edge, weed in a line
    const wet = d < 1.6 ? 0.16 : 0, stone = noise2(x / 1.7, z / 1.7, 692) > 0.84 && noise2(x / 13, z / 13, 693) > 0.42;
    if (stone) return of(F.crag, (cast ? 0.3 : 0.5) + 0.3 * (noise2(x / 1.7 + 0.3, z / 1.7 + 0.5, 692) - 0.84));
    return of(F.lime, (cast ? 0.4 : 0.7 + 0.2 * (sun - 0.6)) - wet - 0.14 * smooth(0.45, 0, -up * 0.5) + 0.24 * (fbm(x / 9, z / 6, 2, 694) - 0.5) - (speck > 0.9 ? 0.14 : 0) + (speck < 0.06 ? 0.1 : 0));
  }
  if (up < 1) {
    // the bank: upright slabs of earth and stone, a dark gap between, the turf hanging over the brow
    const s0 = alongShore(x, z), s = s0 / 5.6 + 1.7 * noise2(s0 / 11, 1, 695) + 0.3 * noise2(x / 5, z / 5, 695), id = Math.floor(s), at = s - id, own = hash2(id, 1, 696);
    if (up > 0.8 - 0.22 * own) return of(F.turf, 0.14);
    if (at < 0.14 && own > 0.3) return of(F.cliff, 0.04);
    return of(F.cliff, clamp01((cast ? 0.2 : 0.24 + 0.2 * clamp01(sun)) + 0.18 * (own - 0.5) + (at > 0.72 ? 0.2 : at > 0.42 ? 0.06 : -0.1) + 0.26 * (up - 0.45) + 0.16 * (fbm(s * 3, up * 5, 2, 696) - 0.5)));
  }
  const paved = onPlaza(x, z);
  if (paved < 1 + 0.4 * (fbm(x / 5, z / 5, 2, 697) - 0.5)) {
    const ring = Math.floor(paved * 6), slab = Math.floor(Math.atan2(z - SPOT.plaza[1], x - SPOT.plaza[0]) * (2 + ring * 1.7));
    const stone = hash2(ring, slab, 698);
    return stone > 0.6 ? of(F.cliff, (cast ? 0.5 : 0.84) + 0.2 * (stone - 0.8) - (paved * 6 - ring < 0.16 ? 0.12 : 0)) : of(F.lime, (cast ? 0.36 : 0.6) + 0.2 * stone - (paved * 6 - ring < 0.16 ? 0.16 : 0));
  }
  const way = offWay(x, z);
  if (way < 0) { const on = wayAt(x, z); return on.kind === 'slabs' ? slabTone(x, z, cast, way, on.along) : trailTone(x, z, cast, way); }
  // trodden bare round the fire
  const fire = Math.hypot(x - SPOT.fire[0], (z - SPOT.fire[1]) * 0.9) / 14 + 0.5 * (fbm(x / 6, z / 6, 2, 704) - 0.5);
  if (fire < 0.95) return of(F.cliff, (cast ? 0.4 : 0.74) - 0.16 * smooth(0.6, 0.95, fire) + 0.14 * (noise2(x / 3, z / 3, 705) - 0.5));
  return turf(x, z, sun, cast, way);
}
/** Keri's ways are old concrete: pale grey slabs of unlike length, stained, a dark gap between, grass creeping in at the edge. */
function slabTone(x: number, z: number, cast: boolean, way: number, along: number): number {
  const s = along / 6.5, id = Math.floor(s + 0.35 * hash2(Math.floor(s), 1, 706)), at = s + 0.35 * hash2(Math.floor(s), 1, 706) - id, own = hash2(id, 2, 706);
  if (way > -0.8 && noise2(x / 3, z / 3, 707) > 0.6) return of(F.turf, 0.4);
  if (at < 0.17) return of(F.crag, cast ? 0.2 : 0.36);
  return of(F.lime, clamp01((cast ? 0.3 : 0.62) + 0.16 * (own - 0.5) + 0.24 * (fbm(x / 6, z / 6, 2, 708) - 0.5) - (way > -0.7 ? 0.1 : 0)));
}
/** A trodden trail: earth and sand in warm blotches, paler where the feet go, crumbs of stone, tufts left standing in it. */
function trailTone(x: number, z: number, cast: boolean, way: number): number {
  const blot = fbm(x / 4.5, z / 4.5, 2, 709);
  if ((way > -0.7 && blot > 0.46) || blot > 0.66) return of(F.turf, blot > 0.6 ? 0.5 : 0.36);
  if (noise2(x / 1.4, z / 1.4, 712) > 0.86) return of(F.lime, cast ? 0.3 : 0.6);
  return of(F.cliff, clamp01((cast ? 0.32 : 0.6) + 0.5 * (blot - 0.5) + (way < -1 ? 0.08 : 0)));
}
/** The turf's ground tone: the land's lit and shaded flanks in a few flat steps; the brush's dabs lie over it (`dabs`). */
function turf(x: number, z: number, sun: number, cast: boolean, way: number): number {
  if (cast) return of(F.turf, 0.1);
  if (way < 1) return of(F.turf, 0.2);
  return of(F.turf, Math.round(turfLight(x, z, sun) * 7) / 7 - 0.1);
}
const turfLight = (x: number, z: number, sun: number): number => clamp01(0.49 + 1.05 * (sun - 0.6) + 0.42 * (fbm(x / 30, z / 30, 2, 702) - 0.5));

/**
 * The brush over the turf: short hard-edged dabs that lie across the slope, back to front, each a lit stroke with its dark
 * under it. In the sun they are pale and close, on the shaded flanks dark, so the land's backs come out as in the 1991 maps.
 */
function dabs(put: Put, stage: Stage, shaded: (p: V3) => boolean): void {
  for (let y = 60; y < H; y++) for (let k = 0; k < 74; k++) {
    const x = Math.floor(MAIN * hash2(k, y, 760)), i = cell(x, y);
    if (stage.made[i] !== MADE.land) continue;
    const u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!;
    if (upBank(u, v) < 1.15 || offWay(u, v) < 1.4 || onPlaza(u, v) < 1.25 || Math.hypot(u - SPOT.fire[0], v - SPOT.fire[1]) < 15) continue;
    const n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], cast = shaded([stage.at[i * 3]!, stage.at[i * 3 + 1]! + 0.8, stage.at[i * 3 + 2]!]), h = (q: number): number => hash2(x, y, 761 + q);
    // the slope toward the right of the picture tips the stroke
    const tip = Math.max(-1.1, Math.min(1.1, n[2] * 2.4)), long = 3 + Math.round(5 * h(0)), light = cast ? 0.12 : turfLight(u, v, dot(n, SUN)) + 0.34 * (h(1) - 0.42);
    for (let s = 0; s < long; s++) {
      const t = s / (long - 1) - 0.5, X = x + s, Y = Math.round(y + tip * t * long * 0.6 + 5 * t * t * (0.5 + h(2))), on = (dy: number): boolean => inPicture(X, Y + dy) && stage.made[cell(X, Y + dy)] === MADE.land && Math.abs(stage.far[cell(X, Y + dy)]! - stage.far[i]!) < 14 && upBank(stage.uv[cell(X, Y + dy) * 2]!, stage.uv[cell(X, Y + dy) * 2 + 1]!) > 1.05 && offWay(stage.uv[cell(X, Y + dy) * 2]!, stage.uv[cell(X, Y + dy) * 2 + 1]!) > 0.6;
      if (on(0)) put(X, Y, of(F.turf, clamp01(light)));
      if (on(1) && h(3) > 0.35) put(X, Y + 1, of(F.turf, clamp01(light - 0.24)));
    }
  }
}

/** A line round a thing where it stands before something farther, in the thing's own dark. */
function outline(stage: Stage, pic: Uint8Array): void {
  const runs = Object.values(F), darkest = new Map<number, number>();
  for (const run of runs) for (const c of run) if (!darkest.has(c)) darkest.set(c, of(run, 0.07));
  const from = pic.slice();
  for (let y = Y0; y < H; y++) for (let x = X0; x < X1; x++) {
    const i = cell(x, y), made = stage.made[i]!;
    if (made <= MADE.land || made === MADE.cloth || made === MADE.pan || made === MADE.walk || made === MADE.rail) continue;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const X = x + dx, Y = y + dy, k = cell(X, Y);
      if (!inPicture(X, Y) || stage.part[k] === stage.part[i]) continue;
      const step = stage.far[k]! - stage.far[i]!, same = Math.floor(stage.part[k]! / 10) === Math.floor(stage.part[i]! / 10) && stage.made[k]! > MADE.land;
      if (step > (same ? 1.2 : 0.4)) { pic[i] = darkest.get(from[i]!) ?? from[i]!; break; }
    }
  }
}

/** The gallery's and the lantern's rails: thin iron, drawn as lines. */
function rails(put: Put, near: (x: number, y: number, far: number) => boolean): void {
  const foot = onLand(SPOT.light);
  for (const [r, y0, posts] of [[14.4, 35.2, 26], [7.5, 60.4, 14]] as const) for (let i = 0; i < 400; i++) {
    const a = (i / 400) * 2 * Math.PI, dot3 = (y: number): void => { const [x, py, far] = seen(MAP_VIEW, add(foot, [r * Math.cos(a), y, r * Math.sin(a)])); if (near(x, py, far + 1)) put(x, py, of(r > 10 ? F.lime : F.red, r > 10 ? (Math.cos(a) < 0 ? 0.2 : 0.34) : 0.1)); };
    dot3(y0 + 3.4);
    if (Math.floor((i / 400) * posts) !== Math.floor(((i - 1) / 400) * posts)) for (let y = y0; y < y0 + 3.4; y += 0.6) dot3(y);
  }
}

/** The rocks in the water: column and row of the foot, half width, height, which way and how far they lean, and whether they are blocks (a few flat faces) or leaning beds. */
const ROCKS = [[156, 170, 13, 21, 0.5, 1], [147, 172, 6, 8, 0.8, 1], [184, 150, 5, 5, 1, 0], [133, 178, 4, 3, 1, 0], [130, 209, 6, 5, -0.6, 1], [121, 246, 23, 19, -0.7, 1], [101, 249, 8, 13, -0.3, 1], [137, 252, 5, 5, 0.8, 0], [62, 272, 13, 27, 0.7, 0], [73, 278, 8, 9, 0.9, 0], [48, 278, 6, 6, 0.2, 1], [521, 206, 12, 12, -1, 1], [541, 209, 4, 4, -1, 0], [505, 196, 4, 3, -1, 0], [470, 322, 10, 7, -0.6, 1], [493, 312, 4, 3, -1, 0], [452, 341, 5, 4, -1, 0]] as const;

function bushes(): { x: number; z: number; r: number }[] {
  const out: { x: number; z: number; r: number }[] = [], places = Object.values(SPOT);
  for (let i = 0; i < 2600 && out.length < 150; i++) {
    const x = -200 + 460 * hash2(i, 1, 710), z = -110 + 240 * hash2(i, 2, 710), r = 2.6 + 3.8 * hash2(i, 3, 710) ** 1.5;
    if (upBank(x, z) < 1.5 || offWay(x, z) < 5 || onPlaza(x, z) < 1.45 || noise2(x / 33, z / 33, 711) < 0.5 + (x < -20 ? 0.12 : -0.04)) continue;
    if (places.some(([a, b], k) => Math.hypot(x - a, z - b) < (k === 0 ? 27 : 17)) || HOUSE_ROOM.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    out.push({ x, z, r });
  }
  return out;
}
/** Leaves: the turf's own run without its straw. */
const LEAVES = F.turf.slice(0, -2);
/** No bush stands in a house or before its door. */
const HOUSE_ROOM: readonly (readonly [number, number, number])[] = [[43, 12, 26], [73, -1, 22], [-6, -26, 23], [15.5, -43, 20], [-33, 104, 17], [-196, 67, 30], [-90, 0, 20], [36, 17, 24], [30, -76, 24], [22, -84, 18], [-134, 90, 20]];

/** Paints the top half at an hour. */
export function paintMapTop(phase: SkyPhase): MapTopPicture {
  const { things, land } = mapTopBuild(), stage = new Stage(W, ROWS, { ...MAP_VIEW, cx: MAP_VIEW.cx - X0, cy: MAP_VIEW.cy - Y0 }), out = createBitmap(W, ROWS), pic = out.pixels;
  stage.lay(land.tris);
  stage.lay(things.tris);
  // what the sun does not reach: the same shapes seen from the sun
  const size = 1100, middle: V3 = [0, 0, 10], dark = new Stage(size, size, viewFrom(add(middle, mul(SUN, 4000)), middle, 9200, size / 2, size / 2));
  dark.lay(things.tris.filter((t) => !SHADELESS.has(t.part)));
  dark.lay(land.tris);
  const shaded = (p: V3): boolean => { const s = seen(dark.view, p), x = Math.floor(s[0]), y = Math.floor(s[1]); return x >= 0 && y >= 0 && x < size && y < size && dark.far[y * size + x]! < s[2] - 1.6; };
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (inPicture(px, py)) pic[cell(px, py)] = c; };
  const column = (i: number): number => (i % W) + X0, row = (i: number): number => Math.floor(i / W) + Y0;
  // the water's edge runs between the net's knots: what lies under it is sea
  for (let i = 0; i < pic.length; i++) if (stage.made[i] === MADE.land && inland(stage.uv[i * 2]!, stage.uv[i * 2 + 1]!) < 0.6 * noise2(column(i) / 5, (i / W + Y0 - X0 / W) / 4, 688)) { stage.made[i] = 0; stage.part[i] = 0; stage.far[i] = 1e9; }
  const off = offLand((i) => stage.made[i] !== 0 && stage.at[i * 3 + 1]! < 6 + (stage.made[i] === MADE.land ? 99 : 0));
  sea(put, off, 1);
  const second = pic.slice();
  sea(put, off, 0);
  const first = pic.slice();
  breakers((x, y, c) => { if (!stage.made[cell(Math.round(x), Math.round(y))]) put(x, y, c); });
  for (let i = 0; i < pic.length; i++) {
    const made = stage.made[i]!;
    if (!made) continue;
    const three = (a: Float32Array): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!], at = three(stage.at), n = three(stage.n), u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, cast = shaded(add(at, mul(n, 0.8)));
    if (made === MADE.land) pic[i] = landTone(u, v, n, cast, column(i), row(i));
    else pic[i] = thingTone({ made, part: stage.part[i]!, u, v, n, at, sun: cast ? Math.min(-0.01, dot(n, SUN)) : dot(n, SUN), lit: mapWindowsLit(phase) });
  }
  dabs(put, stage, shaded);
  outline(stage, pic);
  const near = (x: number, y: number, far: number): boolean => { const px = Math.round(x), py = Math.round(y); return inPicture(px, py) && stage.far[cell(px, py)]! > far; };
  rails(put, near);
  const whole = brushOn(out, INKS, phase, 0.6), brush: KitBrush = { ...whole, put, under: (x, y) => whole.under?.(x - X0, y - Y0) };
  stones(put, near);
  growth(put, near, brush, (x, y) => stage.made[cell(Math.round(x), Math.round(y))] === MADE.land);
  // the sea's second state wherever the open water still shows as it was laid
  for (let i = 0; i < pic.length; i++) if (stage.made[i] || pic[i] !== first[i]) second[i] = pic[i]!;
  const washed = [F.water, F.shoal, F.turf, F.cliff, F.lime, F.crag, F.tin, F.red, F.boards, F.thatch];
  const wear = { seed: 720, strength: 0.27, corner: { x: X0, y: Y0 } };
  for (const state of [pic, second]) grain(state, W, washed, wear);
  if (mapFiresBurn(phase)) for (const state of [pic, second]) fireShine(state, stage);
  compass(put, 588, 322, 24);
  compass((x, y, c) => { second[cell(x, y)] = c; }, 588, 322, 24);
  return { palette: INKS.at(phase), frames: [out, { width: W, height: ROWS, pixels: second }], clouds: paintClouds(MAP_TOP_CLOUDS, 1, INKS.run.cloud), scroll: mapTopScroll(), fires: mapTopFires(phase) };
}

function stones(put: Put, near: (x: number, y: number, far: number) => boolean): void {
  const rock = (x: number, foot: number, wide: number, high: number, lean: number, seed: number, far: number, block: boolean): void => {
    // the pale water round its foot, open on the side away from the swell
    for (let dx = -Math.round(wide * 1.5); dx <= wide * 1.5; dx++) for (let dy = -3; dy <= 4; dy++) {
      const q = Math.hypot(dx / (wide * 1.35), dy / Math.min(3.4, 1.3 + 0.17 * wide)) + 0.4 * (noise2((x + dx) / 4, dy / 2, 721) - 0.5);
      if (q < 1 && near(x + dx, foot + dy, far)) put(x + dx, foot + dy, of(F.water, q < 0.8 ? 0.94 : 0.72));
    }
    const worn: Put = (px, py, c) => { if (py < foot - 0.16 * wide * ((px - x) / wide) ** 2 - 2.6 * noise2(px / 3.4, seed, 723) && near(px, py, far)) put(px, py, c); };
    if (block) leanRock(worn, F.crag, { x, foot, wide, high, lean, seed, foam: of(F.water, 1) });
    else seaRock(worn, F.crag, 1, { x, foot, wide, high, lean: lean * 0.7, dip: -0.5 * lean, seed });
  };
  ROCKS.forEach(([x, y, w, h, lean, block], n) => rock(x, y, w, h, lean, 730 + n, 9e8, block === 1));
  const [sx, sy, sf] = seen(MAP_VIEW, [SPOT.statue[0], 0, SPOT.statue[1]]);
  rock(Math.round(sx) - 1, Math.round(sy) + 4, 16, 19, 0.2, 762, sf + 2, true);
}

function growth(put: Put, near: (x: number, y: number, far: number) => boolean, brush: KitBrush, turfAt: (x: number, y: number) => boolean): void {
  const all = bushes().map((q) => ({ ...q, at: seen(MAP_VIEW, bent(onLand([q.x, q.z]))) })).sort((a, b) => b.at[2] - a.at[2]);
  const tree = seen(MAP_VIEW, onLand(SPOT.pine));
  let grown = false;
  const pine = (): void => {
    grown = true;
    umbrella({ ...brush, put: (x, y, c) => { if (near(x, y, tree[2] - 14)) put(x, y, c); } }, Math.round(tree[0]), Math.round(tree[1]), turfAt);
  };
  for (const [n, q] of all.entries()) {
    const [x, y, far] = q.at, r = (q.r * MAP_VIEW.k) / far;
    if (!grown && far < tree[2]) pine();
    // its shade on the turf, away from the sun
    for (let dx = Math.round(-2.9 * r); dx < r; dx++) for (let dy = -Math.round(0.5 * r); dy <= Math.round(0.6 * r); dy++) if (Math.hypot((dx + r) / (1.9 * r), dy / (0.6 * r)) + 0.5 * (noise2(dx / 2.4, dy / 2 + n, 741) - 0.5) < 0.9 && turfAt(x + dx, y + dy) && near(x + dx, y + dy, far - 3) ) put(x + dx, y + dy, of(F.turf, 0.12));
    const clear: KitBrush = { ...brush, put: (px, py, c) => { if (near(px, py, far - 3)) put(px, py, c); } };
    bushAt(clear, [{ x, y: y - r * 0.5, r }, { x: x - r, y: y - r * 0.2, r: r * 0.72 }, { x: x + r * 0.9, y: y - r * 0.16, r: r * 0.66 }], LEAVES, n * 7, Infinity, 0.7);
  }
  if (!grown) pine();
}
// kept for the walkers: where a place of the island lies in the picture
export const onMapTop = (x: number, z: number): V3 => seen(MAP_VIEW, bent([x, Math.max(0, landHeight(x, z)), z]));

/** The knoll's umbrella pine as the map draws it: a thick trunk that stands, leans to the sea and forks into one broad crown of heaped leaves. */
function umbrella(b: KitBrush, x: number, foot: number, turfAt: (x: number, y: number) => boolean): void {
  // its shade, to the left
  for (let dx = -46; dx < 8; dx++) for (let dy = -7; dy < 5; dy++) if (Math.hypot((dx + 22) / 24, (dy + 1) / 5.4) + 0.5 * (noise2(dx / 4, dy / 2, 770) - 0.5) < 0.9 && turfAt(x + dx, foot + dy)) b.put(x + dx, foot + dy, of(F.turf, 0.08));
  const crown = (lumps: readonly (readonly [number, number, number])[], seed: number, run: readonly number[]): void => bushAt(b, lumps.map(([dx, dy, r]) => ({ x: x + dx, y: foot + dy, r })), run, seed, Infinity, 0.62);
  crown([[-13, -22, 8], [3, -26, 9], [19, -25, 9], [30, -21, 7]], 771, F.turf.slice(0, 6));
  const limbs = [[[-1, 1, 9], [0, -6, 6.4], [4, -13, 5.4], [6, -20, 4.6]], [[4, -12, 4.4], [-4, -19, 3.2], [-13, -27, 2.4]], [[6, -16, 4], [15, -22, 3], [25, -29, 2.2]], [[-1, 0, 4], [-8, 3, 1.6]], [[1, 0, 4], [9, 3, 1.6]]] as const;
  for (const [n, knots] of limbs.entries()) for (let i = 1; i < knots.length; i++) {
    const [ax, ay, aw] = knots[i - 1]!, [bx, by, bw] = knots[i]!, long = Math.hypot(bx - ax, by - ay);
    for (let s = 0; s <= long * 2; s++) {
      const t = s / (long * 2), half = (aw + (bw - aw) * t) / 2, cx = x + ax + (bx - ax) * t, cy = foot + ay + (by - ay) * t;
      for (let d = -half - 1; d <= half + 1; d += 0.5) {
        const groove = noise2(d * 1.6, (cy - foot) / 7, 772 + n) > 0.6, lit = d / half;
        b.put(cx + d, cy, Math.abs(d) > half ? of(F.boards, 0) : of(F.boards, (lit > 0.3 ? 0.82 : lit > -0.3 ? 0.54 : 0.3) - (groove ? 0.24 : 0)));
      }
    }
  }
  crown([[-19, -28, 9], [-7, -34, 11], [9, -36, 12], [24, -33, 10], [35, -27, 7]], 773, F.turf.slice(1));
}
