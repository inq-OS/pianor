import { PIER_FINE, PIER_GULLS, PIER_WAY } from '../../../../core/layout/pier.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { blit, type Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { starField } from '../paint/stars.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { cropTogether, type Overlay } from '../pack.ts';
import { Stage } from '../paint/stage.ts';
import { paintBowBoat } from './bowBoat.ts';
import { grown, paintClouds, type SkyCloud } from './kit/clouds.ts';
import { CLOUDS as SHAPES } from './kit/cloudShapes.ts';
import { brushOn } from './kit/kit.ts';
import { paintSky } from './kit/sky.ts';
import { leanRock } from './leanRock.ts';
import { F, fromVillage, of, R, SHARED } from './pierInks.ts';
import { statueShape } from './pierHold.ts';
import { buildPier, EYE, HORIZON, MADE, openArch, pierView } from './pierShape.ts';
import { pierFireBurns, type PierFire } from './pierFire.ts';
import { pierFire } from './pierFireLit.ts';
import { closed, dryOn, lapped, mirrored, outline, paintSea, seaUnder, shadeOf, sunken, tone } from './pierStage.ts';
import { paintStatue, split } from './pierStatue.ts';
import type { Flat } from './plazaBuild.ts';
import { creels, sailing } from './plazaProps.ts';

/**
 * The southern pier from the sea (`shelf/docs/keri/scene-port.md`): the stone woman in the middle, holding her fire out in a chalice, on
 * the boulder she is carved from; the pier that comes in from the right, curls round behind her and runs into that boulder;
 * the stairs down to the round platform at the water and on into it; and beyond her nothing but the open sea. The sky over
 * the pan is left free for the fire. `pierShape.ts` says where things stand, `pierStone.ts` how the masonry is painted,
 * `pierStatue.ts` paints her.
 */

export const PIER_W = PIER_FINE.w, PIER_H = PIER_FINE.h;
const W = PIER_W, H = PIER_H;
type Put = (x: number, y: number, c: number) => void;

/** The picture as it stands without its fire, and the parts the game shows it from: with its sky bare, the clouds that drift over that sky, what stands before them, and what the fire lights (`pierFire.ts` lays it over for each moment). */
export interface PierPicture extends Bitmap {
  palette: readonly number[];
  frames: Bitmap[];
  clouds: { x: number; y: number; bitmap: Bitmap }[];
  fore: Overlay;
  gull: number;
  fire: PierFire;
}

/** Paints the pier at an hour. */
export function paintPier(phase: SkyPhase = 'day'): PierPicture {
  const view = pierView(), stage = new Stage(W, H, view), pic = new Uint8Array(W * H);
  const { tris } = buildPier(), shaded = shadeOf([...tris, ...statueShape().tris]);
  stage.lay(tris, openArch);
  closed(stage, HORIZON);
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < W && py < H) pic[py * W + px] = c; };
  const brush = brushOn({ width: W, height: H, pixels: pic }, SHARED, phase, -0.7);
  const dry = dryOn(stage), water = seaUnder(stage, HORIZON), box = { w: W, h: H, horizon: HORIZON };
  paintSea(brush, pic, water, { ...box, glint: 308, stands: ROCKS.filter(([, , wide]) => wide > 9).map(([x, y, r]) => ({ x, y, r, leg: false })), trough: phase === 'day' ? F.deep : F.sea.slice(0, 2) });
  mirrored(pic, tris, view, water, shaded, box);
  sunken(pic, stage);
  for (let i = 0; i < pic.length; i++) if (dry(i)) pic[i] = tone(stage, i, shaded);
  outline(stage, pic, dry);
  lapped(stage, pic, dry, water, HORIZON);
  rocks(put);
  const ring = boat(put);
  sailing((x, y, c) => put(x, y, fromVillage(c)), 103, 143);
  moored(put, ring);
  gear(put);
  // what the fire's light never meets: she, in the shadow of her own pan, and the skerries, which turn their backs to it
  const apart = new Uint8Array(W * H), alone = (paint: (put: Put) => void, mark: number): void => paint((x, y, c) => { put(x, y, c); if (x >= 0 && y >= 0 && x < W && y < H) apart[Math.round(y) * W + Math.round(x)] = mark; });
  alone(paintStatue, 1);
  // the deck darkens along the cliff's foot, so that the rock stands up from it
  for (let y = 200; y < 300; y++) for (let x = 200; x < 300; x++) { const i = y * W + x, k = F.crag.indexOf(pic[i]!), near = [1, 2, 3, 4].find((d) => apart[i + d] === 1); if (!apart[i] && near && k > 3 && (stage.made[i] === MADE.deck || stage.made[i] === MADE.tread)) pic[i] = F.crag[Math.max(2, k - (near < 3 ? 4 : 2))]!; }
  alone(skerries, 2);
  if (phase === 'day') grain(pic, W, [{ run: F.sea, dash: 3 }], { seed: 7, strength: 0.3 });
  // her face, throat and hands stay smooth, she is polished where the masons took most care
  const smooth = (i: number): boolean => { const x = i % W, y = Math.floor(i / W); return y < 258 && x > 266 && x < 353 && (y < 164 || (x > 280 && x < 339 && hash2(x, y, 98) > 0.35)); };
  grain(pic, W, [F.crag], { seed: 9, strength: 0.2, keep: smooth });
  // against the burning sky and the lit sea she stands darker
  if (pierFireBurns(phase)) pic.forEach((c, i) => { const k = apart[i] ? F.crag.indexOf(c) : -1; if (k > 1) pic[i] = F.crag[Math.max(1, k - (i > 100 * W ? 3 : 2))]!; });
  const clouds = paintClouds(CLOUDS, PIER_WAY, F.cloud), reach = W * Math.max(PIER_GULLS.y + PIER_GULLS.h, ...clouds.map((c) => c.y + c.bitmap.height));
  const fore = cropTogether([{ width: W, height: H, pixels: pic.map((c, i) => (i < reach ? c : 0)) }]), frame: Bitmap = { width: W, height: H, pixels: new Uint8Array(W * H) }, fire = pierFire(pic, W, stage, water, (i) => !apart[i]);
  paintSky((x, y, c) => { frame.pixels[y * W + x] = c; }, F.sky, { width: W, horizon: HORIZON });
  if (phase === 'night') starField({ x0: 0, x1: W, top: 0, bottom: HORIZON - 34, seed: 23 }, R.star, (x, y, c) => { frame.pixels[y * W + x] = c; });
  pic.forEach((c, i) => { if (c) frame.pixels[i] = c; });
  const still = { ...frame, pixels: frame.pixels.slice() };
  for (const c of clouds) blit(still, c.bitmap, c.x, c.y);
  blit(still, fore.frames[0]!, fore.x, fore.y);
  return { ...still, palette: SHARED.at(phase), frames: [frame], clouds, fore, gull: F.cloud[0]!, fire };
}

// ---- sky and sea

/** The clouds, back to front, their heads to the right: the wind's way. */
const CLOUDS: readonly SkyCloud[] = [
  { at: [-18, 112], shape: grown(SHAPES.pair, 1, 121), far: 0.9 },
  { at: [118, 116], shape: grown(SHAPES.streak, 1.05, 122), far: 0.9 },
  { at: [420, 114], shape: grown(SHAPES.lens, 1, 123), far: 0.9 },
  { at: [536, 108], shape: grown(SHAPES.pair, 0.9, 124), far: 0.8 },
  { at: [56, 60], shape: grown(SHAPES.stack, 0.85, 125), far: 0.3 },
  { at: [470, 52], shape: grown(SHAPES.bank, 0.75, 136), far: 0.2 },
  { at: [-40, 22], shape: grown(SHAPES.swell, 0.7, 127) },
];

/** The rocks that stand in the water, back to front: a column, the row of the foot, half the width, the height. In small groups, all leaning one way. */
const ROCKS: readonly (readonly [number, number, number, number])[] = [
  [504, 278, 10, 10], [521, 282, 6, 5], [118, 300, 7, 7], [139, 305, 11, 13],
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
