import { PIER_FOOT, PIER_FRONT, PIER_STANDS } from '../../../../core/layout/pier.ts';
import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { starField } from '../paint/stars.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { blockAt, hand, plait, type Block, type Point } from './carving.ts';
import { grown, type SkyCloud } from './kit/clouds.ts';
import { CLOUDS as SHAPES } from './kit/cloudShapes.ts';
import { FAR_HAND, NEAR_HAND } from './pierBelowHands.ts';
import { headOf, onHead, wreathBelow } from './pierBelowHer.ts';
import { chiselled } from './pierChisel.ts';
import { band, buckle } from './pierBelt.ts';
import { cloth } from './pierCloth.ts';
import { tooth } from './pierCarved.ts';
import { cuff, rings, type Ring } from './pierCuff.ts';
import { sleeve } from './pierSleeve.ts';
import { arm, CUP, FAR_ARM, handShade, NEAR_ARM } from './pierHold.ts';
import { chalice } from './pierPan.ts';
import { closeSky, layCarved, OVER, rooted, type Carved, type RawStone } from './pierClose.ts';
import { F, R, walkColours } from './pierInks.ts';
import { paintGround, paintPierRound, rawRock } from './pierRound.ts';
import { fireRoom, pierFireBurns, type FireOver } from './pierFire.ts';
import { ARRIVAL, BELOW, level } from './pierSculpt.ts';

/** The turn of the walk one looks up from. */
const FRONT = PIER_STANDS[PIER_FRONT].at;
/** The picture without the open sky over it. */
const { w: W, h: H, horizon: HORIZON } = ARRIVAL, SIZE = { w: W, h: H };
export const HELD = level(BELOW, [CUP.at[0], 11.9, CUP.at[2]]);
type Put = (x: number, y: number, colour: number) => void;

const BODICE: readonly Point[] = [[283, 392], [294, 386], [301, 400], [317, 420], [341, 437], [357, 421], [368, 402], [374, 388], [388, 398], [396, 440], [393, 480], [390, 516], [366, 504], [338, 500], [308, 503], [281, 516], [277, 470], [273, 430]];
const ROBE: readonly Point[] = [[281, 512], [308, 502], [338, 498], [366, 502], [391, 512], [395, 550], [400, 600], [406, 650], [415, 712], [265, 712], [274, 650], [280, 600], [282, 550]];
/** How deep each fold is cut, from her near side to her far side: a few troughs, the rest faint. */
const BODICE_FOLDS = [0.9, 0.5, 1.7, 0.6, 0.9, 0.55, 1.8, 0.6, 0.9, 0.5] as const, ROBE_FOLDS = [0.8, 2.5, 0.6, 0.9, 2.9, 0.6, 0.95, 2.4, 0.7, 1.7] as const;
function clothes(b: Block): Set<number> {
  const part = ++b.parts;
  // the folds run from both shoulders to the rope; under her breast the cloth falls into shade
  const from = [[288, 392], [296, 396], [303, 406], [311, 418], [322, 428], [336, 438], [352, 430], [362, 416], [369, 404], [380, 398]] as const, to = [288, 298, 308, 318, 328, 339, 350, 361, 371, 381] as const;
  cloth(b, BODICE, from.map(([x, y], k) => ({ at: [[x, y], [x + (to[k]! - x) * 0.2 + (k < 5 ? -5 : 5), y + (502 - y) * 0.34], [x + (to[k]! - x) * 0.7, y + (502 - y) * 0.72], [to[k]!, 502]] as Point[], deep: BODICE_FOLDS[k]! })), 0.6, part, { shade: [[308, 446, 24, 22, 0.24], [374, 446, 18, 22, 0.2], [310, 476, 28, 9, -0.34], [374, 476, 20, 9, -0.34]] });
  const robe = ++b.parts, tops = [290, 301, 312, 322, 333, 345, 356, 367, 378, 386], ends = [276, 292, 307, 321, 337, 354, 370, 384, 397, 408];
  cloth(b, ROBE, tops.map((x, k) => { const e = ends[k]!, begins = 506 + 40 * hash2(k, 1, 323) * (k % 2); return { at: [[x, begins], [x + (e - x) * 0.22 + 3 * (hash2(k, 2, 323) - 0.5), 560], [x + (e - x) * 0.55 + 6 * (hash2(k, 3, 323) - 0.5), 624], [e, 706]] as Point[], deep: ROBE_FOLDS[k]! }; }), 0.62, robe, { shade: [[338, 508, 60, 9, -0.3]] });
  return new Set([part, robe]);
}
/** The last hold on her gown before the braid; the ones under it are the rock's (`pierCarved.ts`). */
const HOLDS: readonly Point[] = [[363, 652]];
/** Her rings: two on the hand above, one on the hand below. */
const RINGS: readonly Ring[] = [{ from: [455, 248], to: [454, 256], stone: true }, { from: [454, 258], to: [452, 265] }, { from: [458, 299], to: [457, 306], stone: true }, { from: [458, 289], to: [457, 297] }];
/** The row at which the raw stone begins under her robe: lowest in front of her. */
const RIM: readonly Point[] = [[236, 612], [262, 618], [290, 628], [322, 636], [352, 634], [382, 628], [412, 618], [440, 610]];

/** Cuts her out of the rock, seen from below; `raw` is the rock as the walk round the platform has it. */
function carved(lit: boolean, raw: RawStone): Carved {
  const b = blockAt(0, 0, W, H);
  const far = arm(b, BELOW, HELD, FAR_ARM, -0.06), cup = chalice(b, HELD, CUP, lit);
  hand(b, FAR_HAND.rows, FAR_HAND.x, FAR_HAND.y, far);
  const near = arm(b, BELOW, HELD, NEAR_ARM, 0.02);
  hand(b, NEAR_HAND.rows, NEAR_HAND.x, NEAR_HAND.y, near);
  const arms = b.part.slice(), tones = b.tone.slice(), irons = b.iron.slice(), skin = new Set([far]);
  const boxes = { throat: [270, 330, 380, 480], head: [255, 215, 395, 420] } as const;
  headOf(b, BELOW, boxes);
  const cloth = clothes(b);
  cloth.add(sleeve(b, BELOW, HELD, FAR_ARM, [cup], -0.1).part);
  band(b, [[281, 517, 9], [294, 511, 9.8], [316, 506, 10.4], [340, 504, 10.6], [364, 506, 10.2], [381, 511, 9.4], [393, 519, 8.6]], 362);
  plait(b, [[346, 356, 9], [364, 385, 10.4], [375, 424, 11.4], [374, 466, 11], [372, 504, 10.6], [377, 548, 10], [383, 588, 8.6], [387, 616, 6.6], [389, 636, 3.4]], -0.1, 21);
  plait(b, [[289, 350, 10.6], [290, 382, 11.6], [295, 414, 11.8], [298, 444, 11.4], [299, 470, 11]], 0.02, 21, true);
  const again = blockAt(0, 0, W, H, b.parts), { throat, face } = headOf(again, BELOW, boxes); b.parts = again.parts; skin.add(throat).add(face); for (const p of again.low) b.low.add(p);
  again.part.forEach((p, i) => { if (p > again.parts - 2) { b.part[i] = p; b.tone[i] = again.tone[i]!; b.iron[i] = 0; } });
  wreathBelow(b, BELOW, undefined, (l, u, f) => onHead(l, u + 0.2, f - 0.04));
  // her near arm reaches up before her face
  const before = ++b.parts;
  arms.forEach((p, i) => { if (p === near || p === cup) { b.part[i] = p === near ? before : p; b.tone[i] = tones[i]!; b.iron[i] = irons[i]!; } });
  const under = b.part.slice(), { part: near2, over } = sleeve(b, BELOW, HELD, NEAR_ARM, [cup]);
  cloth.add(near2);
  // sleeve and arm throw their shade down on her throat and her breast
  for (let y = 340; y < 540; y++) for (let x = 256; x < 420; x++) { const i = y * W + x, by = (dx: number, dy: number): boolean => over.has(i - dx - dy * W); if (!under[i] || over.has(i) || b.iron[i] || b.part[i] === before) continue; if (by(1, 1) || by(0, 1)) b.tone[i] = 0.12; else if (by(4, 5) || by(6, 9) || by(0, 7) || by(2, 14)) b.tone[i] = Math.max(0.1, b.tone[i]! - 0.3); }
  handShade(b, [before, far], cup, 240);
  skin.add(before);
  chiselled(b, { skin, cloth, face: { part: 0, planes: [] }, asCut: face });
  for (let y = 530; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (cloth.has(b.part[i]!)) b.tone[i] = clamp01(b.tone[i]! + tooth(x, y, 1 - 0.5 * clamp01((y - 530) / 130))); }
  cuff(b, BELOW, HELD, FAR_ARM, [far], 0.12, -0.2);
  cuff(b, BELOW, HELD, NEAR_ARM, [before, cup, near2]);
  rings(b, RINGS, [before, far]);
  buckle(b, 336, 506, 24);
  const whole = rooted(b, raw, RIM, SIZE);
  for (const [x, y] of HOLDS) for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { const d = Math.hypot(dx, dy); if (d < (dy < 0 ? 6.2 : 7.2)) { const i = (y + dy) * W + x + dx; b.tone[i] = d < 4.4 ? (dy < 0 ? 0.02 : 0.16) : d < 5.3 ? 0.1 : dy < 0 ? 0.44 : 0.8; whole.inks.delete(i); } }
  return whole;
}

// ---- what lies round her

/** The clouds, back to front, their heads to the right: a place, and the cloud. The great one lies behind her pan. */
const CLOUDS: readonly SkyCloud[] = [
  { at: [452, 612], shape: grown(SHAPES.stack, 1.1, 103), far: 0.4 },
  { at: [-90, 478], shape: grown(SHAPES.bank, 1.05, 104), far: 0.2 },
  { at: [470, 430], shape: grown(SHAPES.swell, 1, 105), far: 0.2 },
  { at: [462, 176], shape: grown(SHAPES.heap, 1.35, 106) },
  { at: [-60, 262], shape: grown(SHAPES.ribbon, 1, 107) },
  { at: [20, 46], shape: grown(SHAPES.claw, 1.5, 108) },
];
/** The look up as the game has it: the picture without its fire, and where the fire stands in it (none by day). */
export interface PierLookUp extends Bitmap { palette: readonly number[]; gull: number; fire: FireOver | null }
/**
 * Paints the look up at her from where she faces, the turn `FRONT` of the walk round the platform (`pierRound.ts`): its lowest 360 rows
 * are that turn's own picture, and the screen glides up from there to the fire with no cut.
 */
export function paintPierArrival(phase: SkyPhase = 'day'): PierLookUp {
  const all = new Uint8Array(W * (H + OVER)), pic = all.subarray(W * OVER);
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= -OVER && px < W && py < H) all[(py + OVER) * W + px] = c; };
  closeSky(put, CLOUDS, W, HORIZON);
  // the stars stand behind the clouds
  const bare = new Set(F.sky);
  if (phase === 'night') starField({ x0: 0, x1: W, top: -OVER, bottom: 560, seed: 24 }, R.star, (x, y, c) => { if (bare.has(all[(Math.round(y) + OVER) * W + Math.round(x)]!)) put(x, y, c); });
  const stage = paintGround(pic, FRONT, { w: W, h: H, horizon: HORIZON });
  const burns = pierFireBurns(phase), her = carved(burns, rawRock(stage));
  const [mx, my, k] = HELD.spot([CUP.at[0], CUP.rim, CUP.at[2]]), spot = { x: Math.round(mx), y: Math.round(my) + OVER, half: Math.round(CUP.wide * k * 0.88) }, box = fireRoom(spot.x, spot.y, spot.half, W), before = new Uint8Array(box.w * box.h);
  layCarved((x, y, c) => { put(x, y, c); const i = (y + OVER - box.y) * box.w + x - box.x; if (x >= box.x && x < box.x + box.w && y + OVER >= box.y && y + OVER < box.y + box.h) before[i] = 1; }, her, SIZE, H);
  // the raw rock is roughest, her cloth and hair smoother, her skin and the sky stay even
  const place = (i: number): readonly [number, number] => [i % W, Math.floor(i / W)], rough = (i: number): boolean => { const [x, y] = place(i); return y > 600 + 60 * noise2(x / 9, y / 16, 343) + (x > 250 && x < 440 ? 40 : 0); }, skin = (i: number): boolean => { const [x, y] = place(i); return y < 306 || (x > 290 && x < 366 && y < 440); };
  grain(pic, W, [F.crag], { seed: 9, strength: 0.18, keep: (i) => !rough(i) });
  grain(pic, W, [F.crag], { seed: 11, strength: 0.05, keep: (i) => rough(i) || skin(i) });
  grain(pic, W, [F.iron, F.rust], { seed: 13, strength: 0.14 });
  // the lowest screen is the walk's own picture: she stands over it
  const { pixels, warm } = paintPierRound(FRONT);
  all.set(burns ? pixels.map((c, i) => warm[i] || c) : pixels, PIER_FOOT * W);
  return { width: W, height: H + OVER, pixels: all, palette: walkColours(phase), gull: F.cloud[0]!, fire: burns ? { ...spot, box, before } : null };
}
