import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { Stage } from '../paint/stage.ts';
import { paintBowBoat } from './bowBoat.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { brushOn } from './kit/kit.ts';
import { leanRock } from './leanRock.ts';
import { F, fromVillage, of, R, SHARED } from './pierInks.ts';
import { buildPier, EYE, HORIZON, openArch, pierView, statueShape } from './pierShape.ts';
import { pierFire, pierFireBurns, type PierFire } from './pierFire.ts';
import { closed, dryOn, lapped, mirrored, outline, paintSea, seaUnder, shadeOf, sunken, tone } from './pierStage.ts';
import { paintStatue, split } from './pierStatue.ts';
import type { Flat } from './plazaBuild.ts';
import { creels, sailing } from './plazaProps.ts';

/**
 * The southern pier from the sea (`shelf/docs/keri/scene-port.md`): the stone woman in the middle, holding the firepan up, on
 * the boulder she is carved from; the pier that comes in from the right, curls round behind her and runs into that boulder;
 * the stairs down to the round platform at the water and on into it; and beyond her nothing but the open sea. The sky over
 * the pan is left free for the fire. `pierShape.ts` says where things stand, `pierStone.ts` how the masonry is painted,
 * `pierStatue.ts` paints her.
 */

export const PIER_W = 640, PIER_H = 360;
const W = PIER_W, H = PIER_H;
type Put = (x: number, y: number, c: number) => void;

/** The picture without its fire, and what the fire lights (`pierFire.ts` lays it over for each moment). */
export interface PierPicture extends Bitmap { fire: PierFire }

/** Paints the pier at an hour. */
export function paintPier(phase: SkyPhase = 'day'): PierPicture {
  const view = pierView(), stage = new Stage(W, H, view), pic = new Uint8Array(W * H);
  const { tris } = buildPier(), shaded = shadeOf([...tris, ...statueShape().tris]);
  stage.lay(tris, openArch);
  closed(stage, HORIZON);
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < W && py < H) pic[py * W + px] = c; };
  const brush = brushOn({ width: W, height: H, pixels: pic }, SHARED, phase, -0.7);
  const dry = dryOn(stage), water = seaUnder(stage, HORIZON), frame = { w: W, h: H, horizon: HORIZON };
  paintSky(put);
  clouds(put);
  paintSea(brush, pic, water, { ...frame, glint: 308, stands: ROCKS.filter(([, , wide]) => wide > 9).map(([x, y, r]) => ({ x, y, r, leg: false })), trough: phase === 'day' ? F.deep : F.sea.slice(0, 2) });
  mirrored(pic, tris, view, water, shaded, frame);
  sunken(pic, stage);
  for (let i = 0; i < pic.length; i++) if (dry(i)) pic[i] = tone(stage, i, shaded);
  outline(stage, pic, dry);
  lapped(stage, pic, dry, water, HORIZON);
  rocks(put);
  raw(put);
  const ring = boat(put);
  sailing((x, y, c) => put(x, y, fromVillage(c)), 103, 143);
  gulls(put);
  moored(put, ring);
  gear(put);
  // what the fire's light never meets: she, under her own pan, and the skerries, which turn their backs to it
  const apart = new Uint8Array(W * H), alone = (paint: (put: Put) => void, mark: number): void => paint((x, y, c) => { put(x, y, c); if (x >= 0 && y >= 0 && x < W && y < H) apart[Math.round(y) * W + Math.round(x)] = mark; });
  alone(paintStatue, 1);
  joined(pic);
  alone(skerries, 2);
  if (phase === 'day') grain(pic, W, [{ run: F.sea, dash: 3 }], { seed: 7, strength: 0.3 });
  // her face, throat and hands stay smooth, she is polished where the masons took most care
  const smooth = (i: number): boolean => { const x = i % W, y = Math.floor(i / W); return y < 258 && x > 266 && x < 353 && (y < 164 || (x > 280 && x < 339 && hash2(x, y, 98) > 0.35)); };
  grain(pic, W, [F.crag], { seed: 9, strength: 0.2, keep: smooth });
  // against the burning sky and the lit sea she stands darker
  if (pierFireBurns(phase)) pic.forEach((c, i) => { const k = apart[i] ? F.crag.indexOf(c) : -1; if (k > 1) pic[i] = F.crag[Math.max(1, k - (i > 100 * W ? 3 : 2))]!; });
  return { width: W, height: H, pixels: pic, fire: pierFire(pic, W, stage, water, (i) => !apart[i]) };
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
  { at: [430, 107], spec: { length: 96, girth: 5, belly: 0.5, neck: 1, taper: 0.6, bend: 1, wave: 1, phase: 0.3 } },
  { at: [-30, 112], spec: { length: 190, girth: 8, belly: 0.55, neck: 1, taper: 0.7, bend: 1, wave: 1, phase: 0.5 } },
  { at: [548, 94], spec: { length: 124, girth: 6, belly: 0.5, neck: 1, taper: 0.7, bend: 0, wave: 1, phase: 0.1 } },
  { at: [8, 54], spec: { length: 80, girth: 4, belly: 0.4, neck: 0.8, taper: 0.8, bend: 1, wave: 2, phase: 0.6 } },
  { at: [52, 74], spec: { length: 140, girth: 19, belly: 0.75, neck: 0.9, taper: 1, bend: 7, wave: 1, phase: 0.2, head: { size: 20, turns: 1.3 } } },
  { at: [438, 50], spec: { length: 92, girth: 10, belly: 0.7, neck: 0.9, taper: 0.9, bend: 4, wave: 1, phase: 0.7, head: { size: 11, turns: 1.1 } } },
];
function clouds(put: Put): void {
  for (const { at, spec } of CLOUDS) { const { width, height, pixels } = tintedCloud(spec, false, R.cloud); for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) { const c = pixels[j * width + i]!; if (c && at[1] + j < HORIZON) put(at[0] + i, at[1] + j, c); } }
}

/** The rocks that stand in the water, back to front: a column, the row of the foot, half the width, the height. In small groups, all leaning one way. */
const ROCKS: readonly (readonly [number, number, number, number])[] = [
  [504, 278, 10, 10], [521, 282, 6, 5], [147, 304, 7, 7], [168, 309, 11, 13],
];
function rocks(put: Put): void {
  for (const [i, [x, foot, wide, high]] of ROCKS.entries()) leanRock((px, y, c) => put(2 * x - px, y, c), F.crag, { x, foot, wide, high, lean: -0.55, seed: 41 + i * 7, foam: of(F.sea, 0.9) });
}

/** The skerries right under the viewer, split like the boulder and nearly black against the light water: they close the picture at its lower corners. Each is its planes, back to front: the corners, the tone, the way the rock is split. */
const NEAR: readonly { at: readonly Flat[]; tone: number; run: Flat }[] = [
  { at: [[-2, 300], [11, 288], [32, 272], [42, 288], [53, 291], [62, 317], [73, 328], [84, 362], [-2, 362]], tone: 0.1, run: [0.35, 1] },
  { at: [[-2, 300], [11, 288], [32, 272], [35, 289], [25, 314], [12, 362], [-2, 362]], tone: 0.24, run: [-0.2, 1] },
  { at: [[79, 362], [86, 335], [104, 317], [112, 333], [124, 335], [139, 362]], tone: 0.09, run: [0.4, 1] },
  { at: [[79, 362], [86, 335], [104, 317], [107, 334], [98, 362]], tone: 0.22, run: [-0.1, 1] },
  { at: [[540, 362], [552, 346], [575, 336], [588, 345], [595, 316], [606, 320], [624, 292], [631, 304], [642, 300], [642, 362]], tone: 0.09, run: [0.3, 1] },
  { at: [[580, 362], [595, 316], [606, 320], [624, 292], [625, 311], [612, 336], [605, 362]], tone: 0.24, run: [-0.2, 1] },
  { at: [[540, 362], [552, 346], [575, 336], [572, 348], [560, 362]], tone: 0.22, run: [-0.6, 1] },
];
const within = (cut: readonly Flat[], x: number, y: number): boolean => { let is = false; for (let i = 0, j = cut.length - 1; i < cut.length; j = i++) { const [ax, ay] = cut[i]!, [bx, by] = cut[j]!; if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) is = !is; } return is; };
function skerries(put: Put): void {
  const at = (x: number, y: number): number => { const px = x + 0.5 + 4 * (noise2(x / 7, y / 7, 801) - 0.5), py = y + 0.5 + 4 * (noise2(x / 7, y / 7, 802) - 0.5); let hit = -1; NEAR.forEach((q, k) => { if (within(q.at, px, py)) hit = k; }); return hit; };
  for (let y = 260; y < H; y++) for (let x = 0; x < W; x++) {
    const k = at(x, y);
    // the sea breaks along their sides
    if (k < 0) { if ([1, 2, 3].some((d) => at(x - d, y) >= 0 || at(x + d, y) >= 0) && noise2(x / 3, y / 4, 803) > 0.6) put(x, y, of(F.sea, 0.94)); continue; }
    const { tone, run } = NEAR[k]!, top = at(x, y - 2) < 0;
    put(x, y, of(F.crag, clamp01(Math.round((top ? tone + 0.3 : tone + 0.8 * split(x, y, run, 40 + k, tone)) * 9) / 9)));
  }
  // what grows on them: grass in the hollows of their tops, bent by the wind, sea campion here and there
  for (let x = 0; x < W; x++) {
    let y = 260;
    while (y < H && at(x, y) < 0) y++;
    const level = Math.abs([-6, 6].reduce((sum, d) => { let v = 260; while (v < H && at(x + d, v) < 0) v++; return sum + Math.sign(d) * v; }, 0)) / 12, thick = noise2(x / 7, 5, 804) - 0.22 * level;
    // it holds where the rock is nearly level, not on its steep sides and points
    if (y > H - 6 || thick < 0.3) continue;
    for (let n = 0; n < 2; n++) {
      const tall = Math.round((2 + 9 * (thick - 0.3)) * (0.5 + hash2(x, n, 805)));
      for (let k = -2; k <= tall; k++) put(x + Math.round(((k / 5) ** 2) * (0.4 + 0.6 * n)), y - k, k === tall ? of(F.bush, 0.6 + 0.3 * hash2(x, 3, 805)) : of(F.bush, 0.04 + 0.34 * Math.max(0, k / tall) + 0.14 * n));
    }
    if (hash2(x, 7, 805) > 0.86) { put(x, y - 5, of(F.lime, 0.98)); put(x + 1, y - 5, of(F.lime, 0.8)); put(x, y - 4, of(F.lime, 0.6)); }
  }
}

/** The boulder behind her and beside the pier's end, still raw: on land, so with no foam. */
const RAW: readonly (readonly [number, number, number, number])[] = [[270, 233, 21, 26], [253, 236, 10, 13]];
function raw(put: Put): void {
  for (const [i, [x, foot, wide, high]] of RAW.entries()) leanRock((px, y, c) => put(2 * x - px, y, c), F.crag, { x, foot, wide, high, lean: i ? -0.4 : 0.1, seed: 83 + i * 5 });
}
/**
 * Where the pier's masonry goes over into the boulder she is carved from: its courses run on into the cliff, each as far as
 * the masons got, and are only cracks where they end; chips lie on the deck along its foot.
 */
function joined(pic: Uint8Array): void {
  const place = new Map(F.crag.map((c, k) => [c, k])), last = F.crag.length - 1, put = (x: number, y: number, t: number): void => { pic[y * W + x] = of(F.crag, t); };
  for (const [n, [y0, x0, long, fall]] of ([[257, 235, 12, 0.1], [264, 234, 19, 0.16], [270, 231, 10, 0.05], [276, 235, 15, 0.12]] as const).entries()) for (let d = 0; d < long; d++) {
    const x = x0 + d, y = Math.round(y0 + fall * d + 1.6 * (noise2(d / 4, n, 791) - 0.5)), k = place.get(pic[y * W + x]!), faint = d / long;
    if (k === undefined || (faint > 0.55 && noise2(d / 2.5, n, 792) > 0.5)) continue;
    put(x, y, k / last - 0.3 + 0.16 * faint);
    if (faint < 0.7) put(x, y + 1, Math.min(0.9, k / last + 0.1));
    // a block's end now and then, near the pier only
    if (d === 5 + 3 * (n & 1)) for (let e = 1; e < 5; e++) put(x + (e > 3 ? 1 : 0), y - e, k / last - 0.24);
  }
  for (let n = 0; n < 12; n++) {
    const y = Math.round(238 + 32 * hash2(n, 2, 794)), x = Math.round(227 + 13 * Math.sqrt(hash2(n, 1, 794))), wide = 1 + Math.round(2 * hash2(n, 3, 794) ** 2);
    for (let k = 0; k <= wide; k++) { put(x + k, y, k ? 0.8 : 0.92); put(x + k, y + 1, 0.3); }
  }
}
/** The boat lies in the water, not on it: under its waterline there is only its broken dark, and a pale line where the sea laps. */
function boat(put: Put): { x: number; y: number } {
  const line = 334, hull = new Map<number, [number, number]>(), ring = paintBowBoat((x, y, c) => {
    const px = Math.round(x), py = Math.round(y), row = hull.get(py);
    hull.set(py, row ? [Math.min(row[0], px), Math.max(row[1], px)] : [px, px]);
    if (py <= line) put(px, py, F.sea.includes(c) ? F.boards[1]! : c);
  }, { horizon: HORIZON, eye: EYE[1], k: pierView().k, middle: 320 }, { x: 429, y: 337, long: 3.6, beam: 1.6, turn: 6 }, { hull: F.boards, inside: F.boards, rail: F.shingle, sea: F.sea, rope: F.tan, ink: F.boards[0]! });
  const [a, b] = hull.get(line) ?? [424, 435];
  for (let d = 1; d < 12; d++) for (let x = a - 1 + (d >> 2); x <= b + 1 - (d >> 2); x++) if (noise2(x / 6 + d * 0.3, d / 1.2, 795) > 0.2 + d * 0.035) put(x, line + d, d < 7 ? of(F.sea, 0) : of(F.sea, 0.12));
  for (let x = a - 4; x <= b + 5; x++) if (noise2(x / 4, 1, 796) > 0.3) put(x, line + (x < a || x > b ? 0 : 1), of(F.sea, 0.95));
  // the swell it throws off, two broken pale rings
  for (const [rx, ry, t] of [[20, 7, 0.86], [29, 11, 0.76]] as const) for (let q = 0; q < Math.PI * 2; q += 0.02) if (noise2(q * 5, rx, 797) > 0.5) { const x = 431 + rx * Math.cos(q), y = 329 + ry * Math.sin(q) + 3; if (Math.sin(q) > -0.5) put(x, y, of(F.sea, t)); }
  return ring;
}
/** The boat's rope: slack from the ring on its stem over to the bollard at the platform's rim. */
function moored(put: Put, from: { x: number; y: number }): void {
  const to = [392, 319] as const;
  for (let t = 0; t <= 1; t += 0.008) { const x = from.x + (to[0] - from.x) * t, y = from.y + (to[1] - from.y) * t + 7 * Math.sin(Math.PI * t); put(x, y + 1, of(F.tan, 0.16)); put(x, y, of(F.tan, 0.86)); }
  for (let k = 0; k < 2; k++) for (let d = -2; d <= 2; d++) put(389 + d, 319 + k * 2 - (Math.abs(d) > 1 ? 1 : 0), of(F.tan, d < 0 ? 0.94 : d < 2 ? 0.7 : 0.36));
}
const COIL = ['...lllllm....', '.lmddddddml..', 'lmdlmkkmldml.', 'mdlmkkkkdmdm.', 'dmmdlllldmmd.', '.ddmmmmmmddkm', '...kkkkkkk.ml'] as const;
/** What the fishermen left on the pier: creels by the parapet, a coil of rope on the platform. */
function gear(put: Put): void {
  creels((x, y, c) => put(x, y, fromVillage(c)), 218, 233);
  COIL.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') put(352 + x, 331 + y, c === 'k' ? of(F.crag, 0.2) : of(F.tan, c === 'l' ? 0.98 : c === 'm' ? 0.72 : 0.3)); }));
}

/** Two gulls over the sea. */
function gulls(put: Put): void {
  for (const [x, y, s] of [[232, 64, 8], [254, 80, 5]] as const) for (const g of [-1, 1]) for (let k = 0; k <= s; k++) { const up = Math.round(s * 0.42 * Math.sin((k / s) * 2.6)); put(x + g * k, y - up, k > s * 0.75 ? of(F.crag, 0.3) : R.cloud[0]!); if (k < s * 0.6) put(x + g * k, y - up + 1, of(F.cloud, 0.4)); }
}
