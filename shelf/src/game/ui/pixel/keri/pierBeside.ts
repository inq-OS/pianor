import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { noise2 } from '../paint/noise.ts';
import { blockAt, hand, plait, type Block, type Point } from './carving.ts';
import { grown, type SkyCloud } from './kit/clouds.ts';
import { CLOUDS as SHAPES } from './kit/cloudShapes.ts';
import { band, buckle } from './pierBelt.ts';
import { FAR_HAND, NEAR_HAND } from './pierBesideHands.ts';
import { BESIDE, headAside, wreathAside } from './pierBesideHead.ts';
import { chiselled, type Marks } from './pierChisel.ts';
import { closeSky, layCarved, OVER, rooted, type Carved, type RawStone } from './pierClose.ts';
import { cloth } from './pierCloth.ts';
import { F, of, R } from './pierInks.ts';
import { chalice } from './pierPan.ts';
import { tooth } from './pierCarved.ts';
import { cuff, rings, type Ring } from './pierCuff.ts';
import { arm, CUP, FAR_ARM, handShade, NEAR_ARM } from './pierHold.ts';
import { level } from './pierSculpt.ts';
import { groundSeen, layLoose, rawRock } from './pierRound.ts';
import { sleeve } from './pierSleeve.ts';
import { DEG } from './plazaBuild.ts';
import { fireRoom, layFireOver, pierFireBurns } from './pierFire.ts';

/**
 * The worshipper of the seas from her side (`shelf/docs/keri/scene-port.md`): the ledge on the boulder where the
 * player ends up once the cliff is unlocked, and over it all of her up to her head and the pan, for the climb. One picture two
 * and a half screens high, the start screen lowest. The same woman, pan and rock as in the look up from the platform
 * (`pierArrival.ts`): her head, arms, hands and pan come from the same models, seen by another eye.
 */

const { w: WIDE, h: H } = BESIDE;
/** She and her boulder are carved in a block a little wider than the picture and set `BACK` columns further left in it, so that she can reach out with straight arms and all of the pan is still seen. */
export const BACK = 30;
const W = WIDE + BACK, CARVED = { ...BESIDE, w: W };
type Put = (x: number, y: number, colour: number) => void;

// ---- her

const BODICE: readonly Point[] = [[272, 392], [288, 384], [302, 378], [322, 388], [342, 400], [358, 402], [371, 392], [382, 396], [394, 410], [402, 427], [403, 442], [398, 460], [391, 478], [386, 496], [385, 512], [364, 506], [342, 504], [320, 506], [304, 511], [291, 518], [291, 500], [286, 478], [278, 454], [271, 428]];
const ROBE: readonly Point[] = [[290, 518], [308, 510], [330, 505], [352, 503], [374, 505], [385, 510], [393, 550], [402, 600], [413, 660], [428, 740], [272, 740], [282, 660], [287, 600], [289, 550]];
/** How deep each fold is cut, from her back to her front: a few troughs, the rest faint. */
const BODICE_FOLDS = [0.7, 1.6, 0.6, 0.9, 1.8, 0.6, 0.8] as const, ROBE_FOLDS = [0.8, 2.3, 0.6, 0.9, 3, 0.6, 0.8, 2.5, 0.7, 0.8] as const;

function body(b: Block): Set<number> {
  const part = ++b.parts, from = [[298, 390], [312, 388], [326, 396], [342, 404], [358, 406], [372, 398], [385, 404]] as const, to = [298, 311, 324, 337, 350, 363, 376] as const;
  cloth(b, BODICE, from.map(([x, y], k) => { const swell = k > 3 ? 9 : 3; return { at: [[x, y], [x + (to[k]! - x) * 0.2 + swell, y + (508 - y) * 0.36], [x + (to[k]! - x) * 0.7 + swell / 2, y + (508 - y) * 0.72], [to[k]!, 506]] as Point[], deep: BODICE_FOLDS[k]! }; }), 0.62, part, { shade: [[380, 430, 22, 20, 0.3], [380, 474, 22, 14, -0.34], [306, 462, 20, 40, -0.12]] });
  const robe = ++b.parts, tops = [297, 306, 315, 325, 335, 345, 354, 363, 372, 380], ends = [284, 297, 311, 325, 339, 353, 368, 382, 396, 408];
  cloth(b, ROBE, tops.map((x, k) => { const e = ends[k]!, bow = 14 * noise2(k * 3.1, 1, 851) - 7; return { at: [[x, 508 + 26 * noise2(k * 1.7, 2, 851) * (k % 2)], [x + (e - x) * 0.2 + 0.5 * bow, 566], [x + (e - x) * 0.55 + 0.5 * bow, 640], [e, 736]] as Point[], deep: ROBE_FOLDS[k]! }; }), 0.62, robe, { hung: true, shade: [[338, 510, 52, 9, -0.3], [372, 566, 20, 44, 0.16]] });
  return new Set([part, robe]);
}
const MARKS: Marks = {
  veins: [[[238, 330], [268, 344], [292, 366], [320, 380]], [[256, 566], [290, 578], [330, 572], [366, 590], [388, 598]], [[246, 640], [282, 656], [318, 650], [352, 668]]],
  chips: [[240, 290, 4, 3], [282, 540, 2.6, 5], [352, 560, 2.6, 4], [262, 610, 3, 5], [368, 640, 3, 4], [300, 470, 3, 4]],
  hands: 300, chin: [300, 330, 372, 400],
};
/** The row at which the stone she is carved from takes over from her robe: lowest in front of her. */
const RIM: readonly Point[] = [[270, 660], [300, 672], [335, 680], [370, 678], [400, 668], [430, 660]];
/** Her rings: two on the hand above, one on the hand below. */
const RINGS: readonly Ring[] = [{ from: [524, 272], to: [523, 279], stone: true }, { from: [525, 281], to: [524, 288] }, { from: [533, 325], to: [532, 331], stone: true }];

/** Where her body turns from the sun, from her throat to her foot; the ridge of a fold carries it now to one side, now to the other. */
const TURNS: readonly Point[] = [[384, 380], [368, 412], [372, 446], [360, 486], [356, 520], [368, 566], [362, 620], [360, 690], [354, 740], [368, 836]];
/** The great light and shade on her: her front lies in one shade with a hard edge, and the pan throws another over her brow. */
function darkSide(b: Block, clothes: ReadonlySet<number>, away: readonly number[], beyond: number): void {
  for (let y = 240; y < 836; y++) {
    const k = Math.max(1, TURNS.findIndex((p) => p[1] >= y)), [ax, ay] = TURNS[k - 1]!, [bx, by] = TURNS[k]!, edge = ax + ((bx - ax) * clamp01((y - ay) / (by - ay))) + 5 * (noise2(y / 9, 1, 852) - 0.5);
    for (let x = 220; x < 450; x++) {
      const i = y * W + x, p = b.part[i]!;
      if (!p || b.iron[i]) continue;
      const crown = y < 296 - 0.16 * (x - 330) + 5 * (noise2(x / 8, 2, 853) - 0.5) && x > 299 && !away.includes(p) && !clothes.has(p);
      const front = p === beyond ? x + 0.56 * (y - 335) > 424 + 6 * (noise2(y / 7, 3, 854) - 0.5) : y > 376 && x > edge && !away.includes(p);
      if (crown || front) b.tone[i] = Math.max(0.08, b.tone[i]! - 0.27);
    }
  }
}

/** The chalice is drawn level and upright, seen straight on from between her two hands; the hands are posed in this view too. */
export const HELD = level(CARVED, [CUP.at[0], 11.9, CUP.at[2]]);

function carved(lit: boolean, raw: RawStone): Carved {
  const b = blockAt(0, 0, W, H);
  // the far forearm comes up behind the foot; the fingers of both hands lie over the stem
  const far = arm(b, BESIDE, HELD, FAR_ARM, -0.06), cup = chalice(b, HELD, CUP, lit), skin = new Set([far]), clothes = new Set<number>();
  hand(b, FAR_HAND.rows, FAR_HAND.x, FAR_HAND.y, far);
  const near = arm(b, BESIDE, HELD, NEAR_ARM, 0.02);
  hand(b, NEAR_HAND.rows, NEAR_HAND.x, NEAR_HAND.y, near);
  // her head stands before the far arm, her near arm before her head
  const arms = b.part.slice(), tones = b.tone.slice(), { throat, face } = headAside(b);
  skin.add(throat).add(near);
  for (const p of body(b)) clothes.add(p);
  const beyond = sleeve(b, BESIDE, HELD, FAR_ARM, [cup, face, throat], -0.1).part;
  clothes.add(beyond);
  // the bodice ends at her neck: over it her throat shows
  wreathAside(b);
  arms.forEach((p, i) => { if (p === near) { b.part[i] = p; b.tone[i] = tones[i]!; b.iron[i] = 0; } });
  band(b, [[292, 522, 8.6], [304, 516, 9.6], [326, 510, 10.4], [348, 506, 10.6], [368, 504, 10], [386, 507, 8.6]], 360);
  const under = b.part.slice(), hung = sleeve(b, BESIDE, HELD, NEAR_ARM, [cup]).part;
  clothes.add(hung);
  // the sleeve ends round her shoulder: a dark gap under it, and its shade on her side away from the light
  for (let y = 380; y < 560; y++) for (let x = 226; x < 420; x++) { const i = y * W + x, near = (dx: number, dy: number): boolean => b.part[i - dx - dy * W] === hung; if (clothes.has(under[i]!) && b.part[i] !== hung) { if (near(1, 1) || near(0, 1)) b.tone[i] = 0.12; else if (near(4, 5) || near(6, 9) || near(0, 7) || near(2, 14) || near(4, 19)) b.tone[i] = Math.max(0.1, b.tone[i]! - 0.32); } }
  plait(b, [[374, 398, 6], [389, 416, 7], [394, 440, 7], [387, 474, 6.6], [383, 506, 6.4], [386, 552, 6], [387, 592, 5], [386, 612, 3]], -0.1, 21);
  // her near braid lies on her breast; the sleeve of the raised arm hangs before it and throws its shade on it
  const dressed = b.part.slice(), shades = b.tone.slice();
  plait(b, [[334, 366, 8], [341, 388, 10], [349, 413, 11.4], [353, 440, 11.4], [351, 470, 10.6]], 0.02, 21, true);
  for (let y = 340; y < 480; y++) for (let x = 300; x < 392; x++) { const i = y * W + x; if (dressed[i] === hung || dressed[i] === near) { b.part[i] = dressed[i]!; b.tone[i] = shades[i]!; } else if ([2, 3].some((d) => dressed[i - d - (d >> 1) * W] === hung) && b.part[i] !== dressed[i]) b.tone[i] = Math.max(0.1, b.tone[i]! - 0.34); }
  darkSide(b, clothes, [far, near], beyond);
  handShade(b, [near, far], cup, 200);
  chiselled(b, { skin, cloth: clothes, face: { part: 0, planes: [] }, asCut: face }, 1, MARKS);
  for (let y = 530; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (clothes.has(b.part[i]!)) b.tone[i] = clamp01(b.tone[i]! + tooth(x, y, 1 - 0.5 * clamp01((y - 530) / 130))); }
  cuff(b, BESIDE, HELD, FAR_ARM, [far, beyond], 0.12);
  cuff(b, BESIDE, HELD, NEAR_ARM, [near, cup, hung]);
  rings(b, RINGS, [near, far]);
  buckle(b, 377, 506, 23, 0.5);
  return rooted(b, raw, RIM, CARVED);
}

// ---- the picture

const CLOUDS: readonly SkyCloud[] = [
  { at: [-22, 618], shape: grown(SHAPES.pair, 1.2, 111), far: 0.9 },
  { at: [116, 606], shape: grown(SHAPES.streak, 1.1, 112), far: 0.9 },
  { at: [470, 610], shape: grown(SHAPES.lens, 1.4, 113), far: 0.9 },
  { at: [466, 520], shape: grown(SHAPES.stack, 1, 114), far: 0.4 },
  { at: [-70, 440], shape: grown(SHAPES.bank, 1.1, 115), far: 0.2 },
  { at: [476, 404], shape: grown(SHAPES.ribbon, 0.95, 116), far: 0.2 },
  { at: [482, 60], shape: grown(SHAPES.heap, 1.4, 117) },
  { at: [-50, 176], shape: grown(SHAPES.hook, 1.15, 118) },
];

/** Paints the look at her side from the ledge up to the pan. */
export function paintPierBeside(phase: SkyPhase = 'day', moment = 9200): Bitmap {
  const { horizon, view } = BESIDE, all = new Uint8Array(WIDE * (H + OVER)), pic = all.subarray(WIDE * OVER);
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= -OVER && px < WIDE && py < H) all[(py + OVER) * WIDE + px] = c; };
  closeSky(put, CLOUDS, WIDE, horizon);
  const stage = groundSeen(pic, view, Math.atan2(view.ahead[2], view.ahead[0]) / DEG, { w: WIDE, h: H, horizon }), rock = rawRock(stage);
  layLoose(put, stage, horizon);
  for (const [x, y, size] of [[118, 120, 12], [152, 142, 8], [606, 316, 9]] as const) gull(put, x, y, size);
  if (pierFireBurns(phase)) {
    const [mx, my, k] = HELD.spot([CUP.at[0], CUP.rim, CUP.at[2]]), spot = { x: Math.round(mx), y: Math.round(my) + OVER, half: Math.round(CUP.wide * k * 0.88) }, box = fireRoom(spot.x, spot.y, spot.half, CARVED.w), fire = new Uint8Array(box.w * box.h);
    layFireOver(fire, { ...spot, box, before: new Uint8Array(fire.length) }, moment);
    fire.forEach((c, i) => { if (c) put(box.x + (i % box.w) - BACK, box.y + Math.floor(i / box.w) - OVER, c); });
  }
  layCarved((x, y, c) => put(x - BACK, y, c), carved(pierFireBurns(phase), { at: (x, y) => (x >= BACK ? rock.at(x - BACK, y) : undefined) }), CARVED, H - 2);
  const rough = (x: number, y: number): boolean => y > 690 + 60 * noise2(x / 9, y / 16, 343) + (x > 230 - BACK && x < 420 - BACK ? 60 : 0), skin = (x: number, y: number): boolean => y < 262 || (x > 300 - BACK && y < 400);
  grain(pic, WIDE, [F.crag], { seed: 9, strength: 0.18, keep: (i) => !rough(i % WIDE, Math.floor(i / WIDE)) });
  grain(pic, WIDE, [F.crag], { seed: 11, strength: 0.05, keep: (i) => rough(i % WIDE, Math.floor(i / WIDE)) || skin(i % WIDE, Math.floor(i / WIDE)) });
  grain(pic, WIDE, [F.iron, F.rust], { seed: 13, strength: 0.14 });
  return { width: WIDE, height: H + OVER, pixels: all };
}

/** A gull on the wind, each wing `size` pixels long. */
function gull(put: (x: number, y: number, c: number) => void, x: number, y: number, size: number): void {
  for (const g of [-1, 1]) for (let k = 0; k <= size; k++) { const up = Math.round(size * 0.42 * Math.sin((k / size) * 2.6)); put(x + g * k, y - up, k > size * 0.75 ? of(F.crag, 0.3) : R.cloud[0]!); if (k < size * 0.6) put(x + g * k, y - up + 1, of(F.cloud, 0.4)); }
}
