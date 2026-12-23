import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { World } from '../../../../core/world/world.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, dot, mul, norm, rayOf, seen, Stage, viewFrom, type Tri, type V3, type View } from '../paint/stage.ts';
import { paintBowBoat } from './bowBoat.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { bushAt } from './kit/bushes.ts';
import { brushOn, optionsOf, type KitBrush } from './kit/kit.ts';
import { rings, sea, type SeaGround, type SeaStand } from './kit/water.ts';
import { leanRock } from './leanRock.ts';
import { F, fromVillage, of, R, SHARED } from './pierInks.ts';
import { F as V } from './plazaInks.ts';
import { buildPier, EYE, HORIZON, MADE, openArch, pierView, postShape, rimAt, STATUE, statueShape, SUN, underPier } from './pierShape.ts';
import { paintStatue, split } from './pierStatue.ts';
import { bollardTone, copingTone, deckTone, floorTone, hewnTone, parapetTone, rimTone, riserTone, sideTone, treadTone, vaultTone, wallTone } from './pierStone.ts';
import { HOUSES, roofAlong, shoreOf, type Flat } from './plazaBuild.ts';
import { flags, knollTree, posts, roses, serpents, shedGear } from './pierVillage.ts';
import { DOORS, kerb, LANE, off, out, paving, PIER as PATH, ROAD, trodden } from './plazaGround.ts';
import { brickTone, drumTone } from './plazaTower.ts';
import { boardLeaf, roofTone, wallTone as houseTone } from './plazaHouses.ts';
import { creels, sailing } from './plazaProps.ts';

/**
 * The southern pier from the sea (`docs/keri/scene-port.md`): the stone woman in the middle, holding the firepan up, on the
 * boulder she is carved from; the pier that curls out behind her and runs into that boulder; the stairs down to the round
 * platform at the water; the village on its hill at the right. `pierShape.ts` says where things stand, `pierStone.ts` how the
 * masonry is painted, `pierStatue.ts` paints her.
 */

export const PIER_W = 640, PIER_H = 360;
const W = PIER_W, H = PIER_H;
type Put = (x: number, y: number, c: number) => void;

/** What the sun does not reach, asked of the same shapes seen from the sun: once for the pier and once for the village. */
function shadeOf(tris: readonly Tri[]): (p: V3) => boolean {
  const maps = ([[[44, 1, -82], 5200], [[8, 8, -24], 3300]] as const).map(([middle, k]) => { const s = new Stage(1100, 1100, viewFrom(add(middle, mul(SUN, 300)), middle, k, 550, 550)); s.lay(tris, openArch); return s; });
  return (p) => {
    const s = maps[p[2] < -52 ? 0 : 1]!, q = seen(s.view, p), x = Math.floor(q[0]), y = Math.floor(q[1]);
    return x >= 0 && y >= 0 && x < 1100 && y < 1100 && s.far[y * 1100 + x]! < q[2] - 0.22;
  };
}

/** Where a pixel of the sea lies, and how far it is from the shore. */
interface Water { p: V3; shore: number }

/** Paints the pier at an hour as one still picture. */
export function paintPier(world: World, phase: SkyPhase = 'day'): Bitmap {
  // the real slipway's quay is no part of this pier: its corners are taken out of the coast
  const inland = shoreOf(world.coast.filter(([x, z]) => !(x > 33 && x < 45 && z < -66))), view = pierView(), stage = new Stage(W, H, view), pic = new Uint8Array(W * H);
  const { tris } = buildPier(inland), shaded = shadeOf([...tris, ...postShape().tris, ...statueShape().tris]);
  stage.lay(tris, openArch);
  closed(stage);
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < W && py < H) pic[py * W + px] = c; };
  const brush = brushOn({ width: W, height: H, pixels: pic }, SHARED, phase, -0.7);
  // what lies under the water is not seen: there the sea shows
  const dry = (i: number): boolean => stage.made[i]! > 0 && stage.at[i * 3 + 1]! >= 0;
  const water = new Array<Water | undefined>(W * H);
  for (let y = HORIZON + 1; y < H; y++) for (let x = 0; x < W; x++) if (!dry(y * W + x)) {
    const d = rayOf(view, x, y), p = add(EYE, mul(d, -EYE[1] / d[1]));
    water[y * W + x] = { p, shore: Math.hypot(p[0] - EYE[0], p[2] - EYE[2]) > 260 ? 200 : -inland(p[0], p[2]) };
  }
  paintSky(put);
  clouds(put);
  paintSea(brush, pic, water);
  mirrored(pic, tris, view, water, shaded);
  sunken(pic, stage);
  for (let i = 0; i < pic.length; i++) if (dry(i)) pic[i] = tone(stage, i, shaded);
  outline(stage, pic, dry);
  lapped(stage, pic, dry, water);
  growth(brush, stage);
  const hidden = (x: number, y: number, far: number): boolean => stage.far[y * W + x]! < far;
  knollTree(put, 362, 76);
  roses(put, view, hidden);
  posts(put, view, hidden);
  shedGear(put);
  serpents(put);
  flags(put);
  rocks(put);
  raw(put);
  const ring = boat(put);
  sailing((x, y, c) => put(x, y, fromVillage(c)), 34, 95);
  gulls(put);
  moored(put, ring);
  gear(put);
  paintStatue(put);
  joined(pic);
  skerries(put);
  if (phase === 'day') grain(pic, W, [{ run: F.sea, dash: 3 }], { seed: 7, strength: 0.3 });
  // her face, throat and hands stay smooth, she is polished where the masons took most care
  const smooth = (i: number): boolean => { const x = i % W, y = Math.floor(i / W); return y < 240 && x > 250 && x < 362 && (y < 118 || (x > 268 && x < 344 && hash2(x, y, 98) > 0.35)); };
  grain(pic, W, [F.crag], { seed: 9, strength: 0.2, keep: smooth });
  grain(pic, W, [F.far, F.bush, F.shingle, { run: F.tan, dash: 2 }], { seed: 9, strength: 0.27 });
  grain(pic, W, [{ run: F.tin, dash: 2 }, { run: F.tile, dash: 2 }, { run: F.boards, dash: 2 }, { run: F.lime, dash: 2 }], { seed: 10, strength: 0.16 });
  return { width: W, height: H, pixels: pic };
}

/** Closes the hair cracks where two shapes of stone meet: a pixel of sea between stone above and below it, or left and right of it, is stone. */
function closed(stage: Stage): void {
  const stone = (i: number): boolean => stage.made[i]! >= MADE.deck && stage.made[i]! <= MADE.lip && stage.at[i * 3 + 1]! > 0.3, three = (a: Float32Array, i: number): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
  for (let y = HORIZON + 60; y < H - 2; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (stage.made[i] && stage.at[i * 3 + 1]! >= 0) continue;
    const from = stone(i + W) && (stone(i - W) || stone(i - 2 * W)) ? i + W : stone(i - 1) && stone(i + 1) ? i - 1 : -1;
    if (from >= 0) stage.set(i, stage.far[from]!, stage.made[from]!, stage.part[from]!, stage.uv[from * 2]!, stage.uv[from * 2 + 1]!, three(stage.n, from), three(stage.at, from));
  }
}

// ---- sky and sea

function paintSky(put: Put): void {
  for (let y = 0; y <= HORIZON; y++) for (let x = 0; x < W; x++) {
    const row = y >> 1;
    put(x, y, of(F.sky, clamp01(0.16 + 0.8 * (y / HORIZON) ** 1.15 + 0.12 * (noise2(x / 90 + row * 0.13, row / 3.5, 76) - 0.5))));
  }
}
/** The clouds, back to front, their heads to the right: the wind's way. */
const CLOUDS: readonly { at: Flat; spec: CurlSpec }[] = [
  { at: [380, 40], spec: { length: 84, girth: 5, belly: 0.5, neck: 1, taper: 0.6, bend: 1, wave: 1, phase: 0.3 } },
  { at: [-30, 46], spec: { length: 190, girth: 9, belly: 0.55, neck: 1, taper: 0.7, bend: 1, wave: 1, phase: 0.5 } },
  { at: [120, 58], spec: { length: 118, girth: 6, belly: 0.5, neck: 1, taper: 0.7, bend: 0, wave: 1, phase: 0.1 } },
  { at: [6, 12], spec: { length: 70, girth: 4, belly: 0.4, neck: 0.8, taper: 0.8, bend: 1, wave: 2, phase: 0.6 } },
  { at: [58, 24], spec: { length: 92, girth: 14, belly: 0.75, neck: 0.9, taper: 1, bend: 5, wave: 1, phase: 0.2, head: { size: 14, turns: 1.25 } } },
];
function clouds(put: Put): void {
  for (const { at, spec } of CLOUDS) { const { width, height, pixels } = tintedCloud(spec, false, R.cloud); for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) { const c = pixels[j * width + i]!; if (c && at[1] + j < HORIZON) put(at[0] + i, at[1] + j, c); } }
}

/** The rocks that stand in the water, back to front: a column, the row of the foot, half the width, the height. In small groups, all leaning one way. */
const ROCKS: readonly (readonly [number, number, number, number])[] = [
  [494, 209, 8, 7], [531, 210, 13, 13], [517, 219, 13, 11], [547, 214, 5, 4], [588, 224, 15, 12], [606, 226, 6, 5], [634, 217, 8, 8],
  [96, 300, 9, 9], [124, 306, 14, 17],
];
function rocks(put: Put): void {
  for (const [i, [x, foot, wide, high]] of ROCKS.entries()) leanRock((px, y, c) => put(2 * x - px, y, c), F.crag, { x, foot, wide, high, lean: -0.55, seed: 41 + i * 7, foam: of(F.sea, 0.9) });
}

/** The skerries right under the viewer, split like the boulder and nearly black against the light water: they close the picture at its lower corners. Each is its planes, back to front: the corners, the tone, the way the rock is split. */
const NEAR: readonly { at: readonly Flat[]; tone: number; run: Flat }[] = [
  { at: [[-2, 318], [9, 309], [27, 298], [35, 309], [44, 311], [52, 330], [61, 338], [70, 362], [-2, 362]], tone: 0.1, run: [0.35, 1] },
  { at: [[-2, 318], [9, 309], [27, 298], [29, 310], [21, 328], [10, 362], [-2, 362]], tone: 0.24, run: [-0.2, 1] },
  { at: [[66, 362], [72, 343], [87, 330], [93, 341], [103, 343], [116, 362]], tone: 0.09, run: [0.4, 1] },
  { at: [[66, 362], [72, 343], [87, 330], [89, 342], [82, 362]], tone: 0.22, run: [-0.1, 1] },
  { at: [[560, 362], [570, 351], [588, 344], [598, 350], [604, 330], [613, 333], [627, 314], [633, 322], [642, 319], [642, 362]], tone: 0.09, run: [0.3, 1] },
  { at: [[592, 362], [604, 330], [613, 333], [627, 314], [628, 327], [618, 344], [612, 362]], tone: 0.24, run: [-0.2, 1] },
  { at: [[560, 362], [570, 351], [588, 344], [586, 352], [576, 362]], tone: 0.22, run: [-0.6, 1] },
];
const within = (cut: readonly Flat[], x: number, y: number): boolean => { let is = false; for (let i = 0, j = cut.length - 1; i < cut.length; j = i++) { const [ax, ay] = cut[i]!, [bx, by] = cut[j]!; if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) is = !is; } return is; };
function skerries(put: Put): void {
  const at = (x: number, y: number): number => { const px = x + 0.5 + 4 * (noise2(x / 7, y / 7, 801) - 0.5), py = y + 0.5 + 4 * (noise2(x / 7, y / 7, 802) - 0.5); let hit = -1; NEAR.forEach((q, k) => { if (within(q.at, px, py)) hit = k; }); return hit; };
  for (let y = 295; y < H; y++) for (let x = 0; x < W; x++) {
    const k = at(x, y);
    // the sea breaks along their sides
    if (k < 0) { if ([1, 2, 3].some((d) => at(x - d, y) >= 0 || at(x + d, y) >= 0) && noise2(x / 3, y / 4, 803) > 0.6) put(x, y, of(F.sea, 0.94)); continue; }
    const { tone, run } = NEAR[k]!, top = at(x, y - 2) < 0;
    put(x, y, of(F.crag, clamp01(Math.round((top ? tone + 0.3 : tone + 0.8 * split(x, y, run, 40 + k, tone)) * 9) / 9)));
  }
}

/** The boulder behind her and beside the pier's end, still raw: on land, so with no foam. */
const RAW: readonly (readonly [number, number, number, number])[] = [[255, 208, 27, 33], [233, 212, 13, 17]];
function raw(put: Put): void {
  for (const [i, [x, foot, wide, high]] of RAW.entries()) leanRock((px, y, c) => put(2 * x - px, y, c), F.crag, { x, foot, wide, high, lean: i ? -0.4 : 0.1, seed: 83 + i * 5 });
}
/**
 * Where the pier's masonry goes over into the boulder she is carved from: its courses run on into the cliff, each as far as
 * the masons got, and are only cracks where they end; chips lie on the deck along its foot.
 */
function joined(pic: Uint8Array): void {
  const place = new Map(F.crag.map((c, k) => [c, k])), last = F.crag.length - 1, put = (x: number, y: number, t: number): void => { pic[y * W + x] = of(F.crag, t); };
  for (const [n, [y0, x0, long, fall]] of ([[226, 222, 15, 0.1], [235, 221, 25, 0.16], [243, 217, 12, 0.05], [251, 223, 20, 0.12]] as const).entries()) for (let d = 0; d < long; d++) {
    const x = x0 + d, y = Math.round(y0 + fall * d + 1.6 * (noise2(d / 4, n, 791) - 0.5)), k = place.get(pic[y * W + x]!), faint = d / long;
    if (k === undefined || (faint > 0.55 && noise2(d / 2.5, n, 792) > 0.5)) continue;
    put(x, y, k / last - 0.3 + 0.16 * faint);
    if (faint < 0.7) put(x, y + 1, Math.min(0.9, k / last + 0.1));
    // a block's end now and then, near the pier only
    if (d === 7 + 4 * (n & 1)) for (let e = 1; e < 7; e++) put(x + (e > 3 ? 1 : 0), y - e, k / last - 0.24);
  }
  for (let n = 0; n < 15; n++) {
    const y = Math.round(214 + 42 * hash2(n, 2, 794)), x = Math.round(199 + 17 * Math.sqrt(hash2(n, 1, 794))), wide = 1 + Math.round(2 * hash2(n, 3, 794) ** 2);
    for (let k = 0; k <= wide; k++) { put(x + k, y, k ? 0.8 : 0.92); put(x + k, y + 1, 0.3); }
  }
}
/** The boat lies in the water, not on it: under its waterline there is only its broken dark, and a pale line where the sea laps. */
function boat(put: Put): { x: number; y: number } {
  const line = 339, hull = new Map<number, [number, number]>(), ring = paintBowBoat((x, y, c) => {
    const px = Math.round(x), py = Math.round(y), row = hull.get(py);
    hull.set(py, row ? [Math.min(row[0], px), Math.max(row[1], px)] : [px, px]);
    if (py <= line) put(px, py, F.sea.includes(c) ? F.boards[1]! : c);
  }, { horizon: HORIZON, eye: EYE[1], k: pierView().k, middle: 320 }, { x: 462, y: 343, long: 3.6, beam: 1.6, turn: 6 }, { hull: F.boards, inside: F.boards, rail: F.shingle, sea: F.sea, rope: F.tan, ink: F.boards[0]! });
  const [a, b] = hull.get(line) ?? [456, 470];
  for (let d = 1; d < 15; d++) for (let x = a - 1 + (d >> 2); x <= b + 1 - (d >> 2); x++) if (noise2(x / 6 + d * 0.3, d / 1.2, 795) > 0.2 + d * 0.035) put(x, line + d, d < 7 ? of(F.sea, 0) : of(F.sea, 0.12));
  for (let x = a - 4; x <= b + 5; x++) if (noise2(x / 4, 1, 796) > 0.3) put(x, line + (x < a || x > b ? 0 : 1), of(F.sea, 0.95));
  // the swell it throws off, two broken pale rings
  for (const [rx, ry, t] of [[25, 9, 0.86], [36, 14, 0.76]] as const) for (let q = 0; q < Math.PI * 2; q += 0.02) if (noise2(q * 5, rx, 797) > 0.5) { const x = 465 + rx * Math.cos(q), y = 333 + ry * Math.sin(q) + 3; if (Math.sin(q) > -0.5) put(x, y, of(F.sea, t)); }
  return ring;
}
/** The boat's rope: slack from the ring on its stem over to the bollard at the platform's rim. */
function moored(put: Put, from: { x: number; y: number }): void {
  const to = [414, 321] as const;
  for (let t = 0; t <= 1; t += 0.008) { const x = from.x + (to[0] - from.x) * t, y = from.y + (to[1] - from.y) * t + 9 * Math.sin(Math.PI * t); put(x, y + 1, of(F.tan, 0.16)); put(x, y, of(F.tan, 0.86)); }
  for (let k = 0; k < 2; k++) for (let d = -3; d <= 3; d++) put(410 + d, 321 + k * 2 - (Math.abs(d) > 2 ? 1 : 0), of(F.tan, d < 0 ? 0.94 : d < 2 ? 0.7 : 0.36));
}
const COIL = ['....lllllll......', '..llmdddddmll....', '.lmddlllllddml...', '.lmdlmkkkmlddm...', '.mdlmdkkkdmldm...', '.dmmdllllldmmd...', '..ddmmmmmmmddkmm.', '...kddddddddkk.ml', '.....kkkkkkk...md'] as const;
/** What the fishermen left on the pier: creels by the parapet, a coil of rope on the platform. */
function gear(put: Put): void {
  creels((x, y, c) => put(x, y, fromVillage(c)), 186, 205);
  COIL.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') put(360 + x, 336 + y, c === 'k' ? of(F.crag, 0.2) : of(F.tan, c === 'l' ? 0.98 : c === 'm' ? 0.72 : 0.3)); }));
}

function paintSea(brush: KitBrush, pic: Uint8Array, water: readonly (Water | undefined)[]): void {
  const stands: SeaStand[] = ROCKS.filter(([, , wide]) => wide > 9).map(([x, y, r]) => ({ x, y, r, leg: false }));
  const ground: SeaGround = {
    width: W, height: H, horizon: HORIZON, glint: 96, stands,
    place(x, y) {
      const g = x >= 0 && x < W && y > HORIZON && y < H ? water[Math.floor(y) * W + Math.floor(x)] : undefined;
      return g ? { shore: Math.max(0.01, g.shore), gx: g.p[0], gz: g.p[2] } : null;
    },
  };
  for (let y = HORIZON; y < H; y++) for (let x = 0; x < W; x++) if (water[y * W + x] || y === HORIZON) brush.put(x, y, of(F.sea, y < HORIZON + 2 ? 0.12 : 0.6));
  const o = optionsOf(sea, undefined, { band: 40, way: 1, mix: 0 });
  sea.paint({ ...brush, run: { ...brush.run, foam: of(F.sea, 0.8) } }, ground, o, 0);
  shallows(brush, water);
  rings.paint(brush, ground, o, 0);
  nearSwell(brush, pic, water);
}
/** The nearer the sea, the longer and thicker its strokes; and round the platform the swell comes back in broken pale bands. */
function nearSwell(brush: KitBrush, pic: Uint8Array, water: readonly (Water | undefined)[]): void {
  for (let y = 190; y < H; y++) for (let x = 0; x < W; x++) {
    const g = water[y * W + x];
    if (!g || g.shore < 10) continue;
    const near = (y - 190) / 170, k = F.sea.indexOf(pic[y * W + x]!);
    if (k < 0) continue;
    const row = Math.floor(y / (1 + near * 1.4)), stroke = noise2(x / (7 + 13 * near) + hash2(row, 1, 758) * 40, row * 7.3, 759), lift = stroke > 0.72 ? 1 : stroke < 0.3 ? -1 : 0;
    const dx = g.p[0] - STATUE[0], dz = g.p[2] - STATUE[1], out = Math.hypot(dx, dz) - rimAt(Math.atan2(dz, dx)), wave = noise2(Math.atan2(dz, dx) * 5, out / 3, 762);
    // the swell comes back from the platform in long curling lines, each pale with a dark one behind it
    const turn = out * 0.62 + 2.2 * (noise2(g.p[0] / 3.4, g.p[2] / 3.4, 760) - 0.5) + 0.7 * (noise2(g.p[0] / 1.2, g.p[2] / 1.2, 761) - 0.5), f = turn - Math.floor(turn), reach = out > 0.4 && out < 10 && wave > 0.24 + out * 0.045;
    if (reach && f < 0.17) brush.put(x, y, of(F.sea, 0.96 - out * 0.022));
    else if (reach && f < 0.36) brush.put(x, y, of(F.sea, 0.3 + out * 0.02));
    else if (lift) brush.put(x, y, F.sea[Math.max(1, Math.min(F.sea.length - 2, k + lift))]!);
  }
}
/** The water over the stony shelf off the beach and in the small harbour: paler toward the land in ragged steps, weed on the bottom in level dabs, a broken line of surf. */
function shallows(brush: KitBrush, water: readonly (Water | undefined)[]): void {
  for (let i = 0; i < water.length; i++) {
    const g = water[i], x = i % W, y = Math.floor(i / W);
    if (!g || g.shore > 14) continue;
    const out = g.shore + 3.4 * (noise2(x / 24, y / 5, 751) - 0.5), weed = noise2(x / 11, y / 2.2, 752), stroke = noise2(x / 7, y / 1.2, 753) - 0.5;
    if (out < 0.5 && noise2(x / 6, y / 2, 754) > 0.3) { brush.put(x, y, out < 0.2 ? brush.run.foam : of(F.cloud, 0.7)); continue; }
    if (out > 11) continue;
    if (weed > 0.66 && out > 1 && out < 8) { brush.put(x, y, of(F.sea, 0.46 + 0.14 * stroke)); continue; }
    brush.put(x, y, of(F.sea, out < 3 ? 0.94 + 0.16 * stroke : out < 7 ? 0.8 + 0.18 * stroke : 0.68 + 0.16 * stroke));
  }
}
/** The dark of the pier on the water, mirrored and broken along the swell, and its shade: each a few steps down the sea's run. */
function mirrored(pic: Uint8Array, tris: readonly Tri[], view: View, water: readonly (Water | undefined)[], shaded: (p: V3) => boolean): void {
  const under = new Stage(W, H, view), down = (c: Tri['a']): Tri['a'] => ({ ...c, p: [c.p[0], -c.p[1], c.p[2]] }), place = new Map(F.sea.map((c, k) => [c, k]));
  under.lay(tris.filter((t) => t.made !== MADE.land && t.a.p[2] < -52).map((t) => ({ ...t, a: down(t.a), b: down(t.b), c: down(t.c) })), openArch);
  for (let y = HORIZON + 40; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, g = water[i], k = place.get(pic[i]!);
    if (!g || k === undefined) continue;
    // the swell pushes the image aside row by row
    const wave = Math.round(7 * (noise2(x / 13, y / 1.5, 755) - 0.5)), j = y * W + Math.max(0, Math.min(W - 1, x + wave)), hit = under.made[j]! > 0 && under.at[j * 3 + 1]! < 0;
    const deep = hit ? -under.at[j * 3 + 1]! : 0, seenThere = hit && noise2(x / 9, y / 1.3, 756) > 0.2 + 0.12 * deep, dim = shaded([g.p[0] + 0.5 * (noise2(x / 9, y / 1.6, 757) - 0.5), 0.02, g.p[2]]);
    const steps = (seenThere ? 3 : 0) + (dim ? 2 : 0) + (underPier(g.p[0], g.p[2]) ? 4 : 0);
    if (steps) pic[i] = F.sea[Math.max(0, k - steps)]!;
  }
}

/** The stair that goes on under the water: pale treads and dark faces in the sea's own tones, deeper and dimmer until the sea has them. */
function sunken(pic: Uint8Array, stage: Stage): void {
  const last = F.sea.length - 1;
  for (let i = 0; i < pic.length; i++) {
    const made = stage.made[i]!, deep = -stage.at[i * 3 + 1]!, k = F.sea.indexOf(pic[i]!);
    if (made < MADE.hewn || deep <= 0 || k < 0) continue;
    const x = i % W, y = Math.floor(i / W), wave = noise2(x / 7, y / 1.4, 798) - 0.5, clear = clamp01(1.12 - deep / 2.4 + 0.3 * wave);
    const own = made === MADE.hewn ? 1 - 0.2 * deep : made === MADE.hewnRise ? 0.34 - 0.08 * deep : 0.2;
    pic[i] = F.sea[Math.round(clamp01((k / last) * (1 - clear) + (own + 0.2 * wave) * clear) * last)]!;
  }
}

// ---- what stands on the stage

/** How far a place lies from the plaza's round and its paths, in metres; below 0 on them. */
const offPath = (x: number, z: number): number => Math.min((out(x, z) - 1) * 9.6, off(LANE, x, z) - 2.1, off(ROAD, x, z) - 1.15, off(DOORS, x, z) - 1.05, off(PATH, x, z) - 1.1);

/** The land: the meadow in a few flat tones brushed along its swells, pale where the ground turns up to the sun; the beach's shingle; the trodden way. */
function landTone(p: V3, inland: number, n: V3, x: number, y: number, dark: boolean): number {
  const [gx, , gz] = p, rag = fbm(gx / 6, gz / 6, 2, 761) - 0.5;
  if (inland < 0.5) return of(F.crag, 0.3 + 0.2 * hash2(x >> 1, y, 763));
  const way = offPath(gx, gz) + 0.7 * (noise2(gx * 1.2, gz * 1.2, 762) - 0.5), q = out(gx, gz);
  if (way < 0) return fromVillage(q < 1.03 || off(LANE, gx, gz) < 2.3 ? paving(gx, gz, dark, clamp01((q - 0.8) / 0.22)) : trodden(gx, gz, dark, clamp01(1 + way)));
  if (inland < 4.6 + 6 * rag) {
    const pebble = hash2((x + 3 * (y & 3)) >> 1, y, 765), band = noise2(gx / 7 + inland, inland * 1.1, 766);
    if (inland > 2 && inland < 2.6 && band > 0.45) return of(F.crag, 0.42 + 0.12 * pebble);
    return of(F.shingle, (dark ? 0.14 : 0.62) + 0.26 * band + (pebble > 0.76 ? 0.16 : pebble < 0.14 ? -0.26 : 0));
  }
  const drift = fbm(gx / 7, gz / 5, 2, 767), stroke = noise2(x / 6, y / 1.2, 768) - 0.5, light = dot(n, SUN), swell = fbm(gx / 13 + gz / 40, gz / 7, 2, 769) - 0.5, c = 0.12 + 0.62 * light + 0.8 * (drift - 0.5) + 1.5 * swell + 0.3 * stroke;
  if (dark) return of(F.bush, c > 0.5 ? 0.4 : 0.28);
  return c > 0.78 ? of(F.far, 0.84) : c > 0.62 ? of(F.far, 0.6) : c > 0.46 ? of(F.far, 0.36) : c > 0.32 ? of(F.far, 0.12) : of(F.bush, c > 0.2 ? 0.66 : c > 0.08 ? 0.52 : 0.4);
}

function tone(stage: Stage, i: number, shaded: (p: V3) => boolean): number {
  const made = stage.made[i]!, part = stage.part[i]!, u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, x = i % W, y = Math.floor(i / W);
  const n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!];
  const sun = dot(n, SUN), dark = sun <= 0.02 || shaded(add(p, mul(n, 0.14)));
  if (made === MADE.land) return landTone(p, u, n, x, y, dark);
  if (made >= MADE.deck && made <= MADE.bollard) return stoneTone(made, part, u, v, n, p, dark);
  if (made >= MADE.hewn) return hewnTone(made === MADE.hewn ? 'top' : made === MADE.hewnRise ? 'face' : 'side', u, v, p[1], dark);
  if (made === MADE.post && part >= 1000) return of(F.crag, (dark ? 0.34 : n[1] > 0.5 ? 0.98 : 0.74) + 0.16 * (noise2((p[0] + p[2]) * 5, p[1] * 6, 774) - 0.5));
  return fromVillage(villageTone(made, part, u, v, p, n, dark, sun));
}
function stoneTone(made: number, part: number, u: number, v: number, n: V3, p: V3, dark: boolean): number {
  const sun = dot(n, SUN);
  switch (made) {
    case MADE.deck: return deckTone(u, v, dark);
    case MADE.wall: return wallTone(u, v, sun, dark, part % 2);
    case MADE.vault: return vaultTone(u, v);
    case MADE.parapet: return parapetTone(u, v, dark);
    case MADE.coping: return copingTone(u, v, dark);
    case MADE.tread: return treadTone(u, v, dark);
    case MADE.riser: return riserTone(u, v, dark);
    case MADE.side: return sideTone(u, v, sun, dark);
    case MADE.floor: return floorTone(u, Math.hypot(p[0] - STATUE[0], p[2] - STATUE[1]), rimAt(u), dark);
    case MADE.lip: return rimTone(u, v, sun, dark);
    default: return bollardTone(u, v, sun);
  }
}
/** The houses and the lighthouse's foot, by the plaza's own painters; the answer is a colour of the village's palette. */
function villageTone(made: number, part: number, u: number, v: number, p: V3, n: V3, dark: boolean, sun: number): number {
  if (made === MADE.tower) return drumTone(u, v, (a) => dot(norm([Math.cos(a), 0.06, Math.sin(a)]), SUN) * 1.2, dark && sun > 0.02);
  if (made === MADE.brick) return brickTone(u, p[1], dark);
  if (made === MADE.rim) return brickTone(0.2, p[1] + n[0], dark);
  if (made === MADE.kerbSide || made === MADE.kerbTop) return kerb(made, u, v, dark, n);
  if (made === MADE.soil) return of(V.tan, dark ? 0.06 : 0.16);
  const h = HOUSES[Math.floor(part / 10) - 1]!, side = part % 10;
  if (made === MADE.leaf) return boardLeaf(u, v, dark);
  if (made === MADE.roof) return roofTone(h.look, { along: roofAlong(h, side - 4, u, v), up: v, dark, sheet: 1.3 });
  return houseTone(h.look, { side, along: u * (side < 2 ? h.long : h.short), high: v * h.wall, wide: side < 2 ? h.long : h.short, wall: h.wall, dark, lit: false });
}

/** A dark line where one thing stands before another, in the nearer thing's own darkest tone, open here and there toward the sun. The land and the flat stones take none. */
function outline(stage: Stage, pic: Uint8Array, dry: (i: number) => boolean): void {
  const wooden = new Set<number>([MADE.leaf]), bare = new Set<number>([MADE.land, MADE.kerbTop, MADE.kerbSide, MADE.soil, MADE.hewn, MADE.hewnRise, MADE.hewnSide, MADE.vault, MADE.tread, MADE.riser, MADE.deck, MADE.floor]);
  // the houses count their parts from 10 each: the first has a tin roof, the others are tiled or of boards
  const line = (i: number): number | undefined => {
    const made = stage.made[i]!, part = stage.part[i]!;
    if (bare.has(made)) return undefined;
    if (made === MADE.bollard) return F.iron[0];
    if (made === MADE.roof && part < 30) return (part < 20 ? F.tin : F.tile)[0];
    return wooden.has(made) || made === MADE.roof || (made === VILLAGE_WALL && part < 1000) ? F.boards[0] : F.crag[0];
  };
  const { w, h } = stage;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, made = stage.made[i]!, ink = dry(i) ? line(i) : undefined;
    if (ink === undefined) continue;
    for (const j of [i - 1, i + 1, i - w, i + w]) if (stage.part[j] !== stage.part[i] && stage.far[j]! >= stage.far[i]! - 0.02 && !(made === MADE.lip && stage.made[j] === MADE.floor) && (stage.far[j]! > stage.far[i]! + 0.3 || stage.made[j] !== made) && !((j === i - w || j === i - 1) && hash2(x >> 2, y >> 2, 95) < 0.5)) { pic[i] = ink; break; }
  }
}
const VILLAGE_WALL = 1;
/** The pale broken line where the water laps at the stone. */
function lapped(stage: Stage, pic: Uint8Array, dry: (i: number) => boolean, water: readonly (Water | undefined)[]): void {
  for (let y = HORIZON + 60; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (dry(i) || !dry(i - W) || stage.made[i - W] === MADE.land || stage.at[(i - W) * 3 + 1]! > 0.3) continue;
    // in the dark under the arches it is only a little lighter than the water
    if (stage.made[i - W] === MADE.vault || underPier(water[i]!.p[0], water[i]!.p[2])) { pic[i] = of(F.sea, 0); if (noise2(x / 3, y, 134) > 0.4) pic[i - W] = of(noise2(x / 4, 2, 135) > 0.5 ? F.bush : F.crag, 0.24); if (!dry(i + W) && noise2(x / 5, y, 136) > 0.35) pic[i + W] = of(F.sea, 0.06); continue; }
    if (noise2(x / 6, y / 3, 132) > 0.34) pic[i] = of(F.sea, hash2(x >> 2, y, 133) > 0.4 ? 0.94 : 0.74);
  }
}

// ---- what is set by eye

/** The bushes on the slopes: a column, the row of the foot, the size. */
const BUSHES: readonly (readonly [number, number, number])[] = [[372, 125, 8], [631, 170, 17], [556, 146, 6], [600, 142, 6]];
function growth(brush: KitBrush, stage: Stage): void {
  // tufts in the meadow first, a few blades each, leaning with the wind
  for (let k = 0; k < 2400; k++) {
    const x = Math.floor(330 + 310 * hash2(k, 1, 781)), y = Math.floor(60 + 130 * hash2(k, 2, 781)), i = y * W + x;
    if (stage.made[i] !== MADE.land || stage.uv[i * 2]! < 5 || offPath(stage.at[i * 3]!, stage.at[i * 3 + 2]!) < 0.4 || noise2(x / 16, y / 6, 782) < 0.52) continue;
    const tall = 1 + Math.round((180 / stage.far[i]!) * hash2(k, 3, 781));
    for (let s = 0; s <= tall; s++) brush.put(x + Math.round(s * 0.4), y - s, s === tall && tall > 1 ? of(F.far, 0.7) : of(F.bush, 0.56 + 0.24 * hash2(k, 4, 781)));
  }
  // and flowers in drifts, a pixel or two each
  for (let k = 0; k < 900; k++) {
    const x = Math.floor(330 + 310 * hash2(k, 5, 781)), y = Math.floor(70 + 125 * hash2(k, 6, 781)), i = y * W + x, kind = noise2(x / 40, y / 16, 783);
    if (stage.made[i] !== MADE.land || stage.uv[i * 2]! < 7 || offPath(stage.at[i * 3]!, stage.at[i * 3 + 2]!) < 0.8 || noise2(x / 13, y / 6, 784) < 0.66) continue;
    const c = kind < 0.42 ? of(F.lime, 1) : kind < 0.6 ? of(F.tan, 0.96) : of(F.tile, 0.9);
    brush.put(x, y, c);
    if (stage.far[i]! < 90 && k % 3 === 0) brush.put(x + 1, y, c);
  }
  for (const [n, [x, foot, r]] of BUSHES.entries()) {
    // no two alike: the big lump sits left or right of the middle, the small ones where they grew
    const h = (k: number): number => hash2(n, k, 785) - 0.5, small = r < 9 ? 0 : r * (0.36 + 0.3 * hash2(n, 6, 785));
    bushAt(brush, [{ x: x + r * 0.7 * h(1), y: foot - r * (0.72 + 0.2 * h(2)), r }, { x: x - r * (1 + 0.4 * h(3)), y: foot - r * 0.4, r: r * (0.66 + 0.3 * h(4)) }, { x: x + r * (1 + 0.4 * h(5)), y: foot - r * 0.32, r: r * (0.58 - 0.3 * h(4)) }, ...(small ? [{ x: x + r * (h(3) > 0 ? 1.7 : -1.75), y: foot - small * 0.5, r: small }] : [])], F.bush, 90 + n, foot);
    // the meadow's grass stands up before its foot
    for (let d = -r * 2.2; d <= r * 2.2; d++) {
      const tall = Math.round((1 + r * 0.2) * noise2((x + d) / 2.2, n, 786) * (Math.abs(d) < r * 1.8 ? 1 : 0.4)), at = Math.round(x + d);
      if (at < 0 || at >= W) continue;
      for (let s = 0; s <= tall; s++) brush.put(at, foot + 1 - s, of(F.far, 0.5 + 0.3 * hash2(at, n, 787) - (s ? 0 : 0.14)));
    }
  }
}
/** Two gulls over the sea. */
function gulls(put: Put): void {
  for (const [x, y, s] of [[224, 36, 8], [251, 50, 5]] as const) for (const g of [-1, 1]) for (let k = 0; k <= s; k++) { const up = Math.round(s * 0.42 * Math.sin((k / s) * 2.6)); put(x + g * k, y - up, k > s * 0.75 ? of(F.crag, 0.3) : R.cloud[0]!); if (k < s * 0.6) put(x + g * k, y - up + 1, of(F.cloud, 0.4)); }
}
