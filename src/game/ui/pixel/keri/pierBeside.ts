import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { noise2 } from '../paint/noise.ts';
import { Stage, type V3 } from '../paint/stage.ts';
import { blockAt, hand, plait, type Block, type Point } from './carving.ts';
import { grown, type SkyCloud } from './kit/clouds.ts';
import { CLOUDS as SHAPES } from './kit/cloudShapes.ts';
import { brushOn } from './kit/kit.ts';
import { band, buckle } from './pierBelt.ts';
import { FAR_HAND, NEAR_HAND } from './pierBesideHands.ts';
import { headAside, wreathAside } from './pierBesideHead.ts';
import { chiselled, type Marks } from './pierChisel.ts';
import { closeSky, layCarved, rooted, type Carved, type Mass } from './pierClose.ts';
import { cloth } from './pierCloth.ts';
import { F, SHARED } from './pierInks.ts';
import { chalice, type Chalice } from './pierPan.ts';
import { bar, BESIDE, her, level, melt, sculpt } from './pierSculpt.ts';
import { buildPier, openArch, statueShape } from './pierShape.ts';
import { closed, dryOn, gull, lapped, mirrored, outline, paintSea, seaUnder, shadeOf, sunken, tone } from './pierStage.ts';

/**
 * The worshipper of the seas from her side (`shelf/docs/keri/scene-port.md`, close-up 2): the ledge on the boulder where the
 * player ends up once the cliff is unlocked, and over it all of her up to her head and the pan, for the climb. One picture two
 * and a half screens high, the start screen lowest. The same woman, pan and rock as in the look up from the platform
 * (`pierBelow.ts`): her head, arms, hands and pan come from the same models, seen by another eye.
 */

const { w: WIDE, h: H } = BESIDE;
/** She and her boulder are carved in a block a little wider than the picture and set `BACK` columns further left in it, so that she can reach out with straight arms and all of the pan is still seen. */
export const BACK = 30;
const W = WIDE + BACK, CARVED = { ...BESIDE, w: W }, ALL = [0, 0, W, H] as const;
type Put = (x: number, y: number, colour: number) => void;

// ---- her

/** Her arm from the wrist down into the sleeve. */
function arm(b: Block, wrist: V3, elbow: V3, shoulder: V3, lift: number, full = 1): number {
  const part = ++b.parts, on = (t: number): V3 => [elbow[0] + t * (wrist[0] - elbow[0]), elbow[1] + t * (wrist[1] - elbow[1]), elbow[2] + t * (wrist[2] - elbow[2])];
  // a healthy arm: fullest a third below the elbow, from there an even taper to the wrist, which is a little over half as thick
  sculpt(b, BESIDE, melt(0.16, bar(wrist, on(0.86), 0.235 * full, 0.205 * full), bar(on(0.86), on(0.72), 0.205 * full, 0.23 * full), bar(on(0.72), on(0.3), 0.23 * full, 0.31 * full), bar(on(0.3), elbow, 0.31 * full, 0.29 * full), bar(elbow, shoulder, 0.31 * full, 0.44 * full)), ALL, part, lift, 0.09);
  return part;
}

/** The loose sleeve hangs from her raised upper arm and ends open before the elbow; the first points are its opening. */
const NEAR_SLEEVE: readonly Point[] = [[366, 336], [374, 348], [378, 366], [378, 388], [375, 408], [369, 424], [360, 436], [348, 434], [334, 427], [318, 421], [302, 417], [288, 412], [277, 402], [271, 388], [271, 372], [277, 358], [290, 349], [310, 344], [332, 340], [350, 337]];
const FAR_SLEEVE: readonly Point[] = [[412, 379], [420, 396], [424, 414], [423, 434], [418, 452], [410, 464], [401, 466], [392, 456], [384, 440], [376, 424], [370, 406], [374, 386], [394, 376]];
const BODICE: readonly Point[] = [[272, 392], [288, 384], [302, 378], [322, 388], [342, 400], [358, 402], [371, 392], [382, 396], [394, 410], [402, 427], [403, 442], [398, 460], [391, 478], [386, 496], [385, 512], [364, 506], [342, 504], [320, 506], [304, 511], [291, 518], [291, 500], [286, 478], [278, 454], [271, 428]];
const ROBE: readonly Point[] = [[290, 518], [308, 510], [330, 505], [352, 503], [374, 505], [385, 510], [391, 550], [393, 600], [391, 660], [394, 730], [412, 790], [428, 836], [206, 836], [204, 780], [210, 720], [226, 660], [250, 600], [274, 552]];
/** How deep each fold is cut, from her back to her front: a few troughs, the rest faint. */
const BODICE_FOLDS = [0.7, 1.6, 0.6, 0.9, 1.8, 0.6, 0.8] as const, ROBE_FOLDS = [0.8, 2.3, 0.6, 0.9, 3, 0.6, 0.8, 2.5, 0.7, 0.8] as const;

function body(b: Block): Set<number> {
  const part = ++b.parts, from = [[298, 390], [312, 388], [326, 396], [342, 404], [358, 406], [372, 398], [385, 404]] as const, to = [298, 311, 324, 337, 350, 363, 376] as const;
  cloth(b, BODICE, from.map(([x, y], k) => { const swell = k > 3 ? 9 : 3; return { at: [[x, y], [x + (to[k]! - x) * 0.2 + swell, y + (508 - y) * 0.36], [x + (to[k]! - x) * 0.7 + swell / 2, y + (508 - y) * 0.72], [to[k]!, 506]] as Point[], deep: BODICE_FOLDS[k]! }; }), 0.62, part, { shade: [[380, 430, 22, 20, 0.3], [380, 474, 22, 14, -0.34], [306, 462, 20, 40, -0.12]] });
  const robe = ++b.parts, tops = [297, 306, 315, 325, 335, 345, 354, 363, 372, 380], ends = [222, 238, 256, 276, 298, 320, 342, 362, 380, 398];
  cloth(b, ROBE, tops.map((x, k) => { const e = ends[k]!, bow = 14 * noise2(k * 3.1, 1, 851) - 7; return { at: [[x, 508 + 26 * noise2(k * 1.7, 2, 851) * (k % 2)], [x + (e - x) * 0.14 + bow + 5, 566], [x + (e - x) * 0.62 + bow, 672], [e, 826]] as Point[], deep: ROBE_FOLDS[k]! }; }), 0.62, robe, { hung: true, shade: [[338, 510, 52, 9, -0.3], [372, 566, 20, 44, 0.16]] });
  return new Set([part, robe]);
}
function nearSleeve(b: Block): number {
  const part = ++b.parts;
  cloth(b, NEAR_SLEEVE, [{ at: [[292, 352], [308, 380], [332, 406], [358, 426]], deep: 1.8 }, { at: [[320, 344], [336, 366], [354, 390], [370, 408]], deep: 1.5 }, { at: [[279, 366], [286, 388], [304, 406], [336, 422]], deep: 1.2 }, { at: [[346, 339], [358, 354], [368, 370], [375, 384]], deep: 0.8 }], 0.72, part, { hem: 7, shade: [[326, 424, 60, 14, -0.5], [356, 404, 24, 34, -0.22]] });
  return part;
}

const MARKS: Marks = {
  veins: [[[238, 330], [268, 344], [292, 366], [320, 380]], [[256, 566], [290, 578], [330, 572], [366, 590], [388, 598]], [[246, 640], [282, 656], [318, 650], [352, 668]]],
  chips: [[240, 290, 4, 3], [282, 540, 2.6, 5], [352, 560, 2.6, 4], [262, 610, 3, 5], [368, 640, 3, 4], [300, 470, 3, 4]],
  hands: 300, chin: [300, 330, 372, 400],
};
const RIM: readonly Point[] = [[206, 716], [236, 738], [262, 764], [296, 784], [330, 790], [362, 780], [392, 756], [436, 730]];

/** The raw boulder: behind her back it stands up; from there the ledge runs out to the left, broad and level enough to walk on, its broken edge toward the viewer; before her it falls off to the sea. */
const SLABS: readonly Mass[] = [
  { at: [[-20, 768], [30, 756], [84, 750], [132, 748], [176, 742], [196, 722], [212, 700], [232, 688], [256, 700], [300, 740], [372, 740], [398, 716], [418, 706], [440, 712], [462, 734], [486, 772], [512, 822], [532, 872], [546, 940], [-20, 940]], tone: 0.4 },
  { at: [[-20, 768], [30, 756], [84, 750], [132, 748], [178, 744], [214, 764], [232, 790], [206, 812], [150, 818], [92, 808], [36, 816], [-20, 806]], tone: 0.86 },
  { at: [[178, 744], [196, 722], [212, 700], [232, 688], [256, 700], [268, 760], [236, 792], [214, 766]], tone: 0.58 },
  { at: [[-20, 806], [36, 816], [92, 808], [122, 850], [104, 940], [-20, 940]], tone: 0.42 },
  { at: [[92, 808], [150, 818], [206, 812], [232, 850], [214, 940], [104, 940], [122, 850]], tone: 0.62 },
  { at: [[206, 812], [234, 790], [268, 762], [320, 790], [352, 840], [340, 940], [214, 940], [232, 850]], tone: 0.46 },
  { at: [[320, 790], [372, 780], [408, 752], [430, 800], [436, 870], [420, 940], [340, 940], [352, 840]], tone: 0.7 },
  { at: [[398, 716], [418, 706], [440, 712], [456, 760], [430, 800], [406, 752]], tone: 0.6 },
  { at: [[440, 712], [462, 734], [486, 772], [512, 822], [532, 872], [546, 940], [420, 940], [436, 870], [430, 800], [456, 760]], tone: 0.18 },
];

/** The ledge's upper side: here one stands. */
const LEDGE: readonly Point[] = [[-20, 766], [30, 757], [84, 752], [132, 750], [176, 746], [212, 752], [236, 768], [246, 786], [222, 800], [186, 806], [150, 818], [104, 812], [70, 820], [30, 822], [-20, 814]];
const CRACKS: readonly (readonly Point[])[] = [
  [[58, 755], [44, 764], [61, 773], [34, 788], [42, 799], [20, 815]], [[61, 773], [83, 770], [104, 777]],
  [[188, 749], [170, 758], [182, 769], [150, 783], [158, 794], [136, 812]], [[182, 769], [205, 773], [222, 768]], [[150, 783], [126, 788], [98, 785]], [[-6, 786], [12, 781], [34, 788]],
];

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
/** Where a hand holds the stem: its own dark on the iron, on the side away from the light. */
function handShade(b: Block, hands: readonly number[], iron: number): void {
  const was = b.part.slice();
  for (let y = 200; y < 350; y++) for (let x = 380; x < 520; x++) { const i = y * W + x; if (was[i] === iron && [1, 2, 3, 4, 5].some((d) => hands.includes(was[i - d - d * W]!) || hands.includes(was[i - d]!))) { b.tone[i] = Math.min(b.tone[i]!, 0.06); b.iron[i] = 1; } }
}

/** Her fire pan stands on a turned stem, as a chalice: she holds it out before her with both hands, one over the other on the stem's two slim places, the pan well above her head. */
export const CUP: Chalice = {
  at: her(0.35, 0, 4.2), bowl: 13.8, rim: 14.75, wide: 2.3, cuts: [10.42, 10.8, 11.01, 11.79, 12.11, 12.87, 13.06, 13.74], grows: { leaves: [[0.66, 0.68], [1.16, 0.62], [2.74, 0.7]], shoots: [[1.5, 0.5]], pods: [[0.36, 0.17]], knots: [0.95, 4.18] },
  stem: [[1.07, 10.2], [1.12, 10.28], [1, 10.4], [0.54, 10.6], [0.34, 10.8], [0.42, 10.9], [0.27, 11.02], [0.27, 11.75], [0.44, 11.9], [0.44, 12], [0.27, 12.14], [0.27, 12.85], [0.42, 12.95], [0.3, 13.06], [0.62, 13.36], [0.66, 13.55], [0.45, 13.8]],
};

/** The chalice is drawn level and upright, seen straight on from between her two hands; the hands are posed in this view too. */
export const HELD = level(CARVED, [CUP.at[0], 11.9, CUP.at[2]]);

function carved(): Carved {
  const b = blockAt(0, 0, W, H);
  // the far forearm comes up behind the foot; the fingers of both hands lie over the stem
  const far = arm(b, [2.71, 11.32, 2.91], her(1.35, 10.29, 2.02), her(1.05, 10.5, 0), -0.06, 1.1), cup = chalice(b, HELD, CUP), skin = new Set([far]), clothes = new Set<number>();
  hand(b, FAR_HAND.rows, FAR_HAND.x, FAR_HAND.y, far);
  const beyond = ++b.parts;
  clothes.add(beyond);
  cloth(b, FAR_SLEEVE, [{ at: [[390, 388], [398, 412], [406, 434], [412, 454]], deep: 1.4 }, { at: [[404, 387], [412, 406], [417, 424], [419, 440]], deep: 0.8 }, { at: [[378, 396], [384, 420], [392, 440], [403, 460]], deep: 1.1 }], 0.5, b.parts, { hem: 7 });
  const near = arm(b, [1.78, 12.47, 2.83], her(-0.4, 10.77, 1.93), her(-1, 10.45, 0), 0.02);
  hand(b, NEAR_HAND.rows, NEAR_HAND.x, NEAR_HAND.y, near);
  // her head stands before the far arm, her near arm before her head
  const arms = b.part.slice(), tones = b.tone.slice(), { throat, face } = headAside(b);
  skin.add(throat).add(near);
  for (const p of body(b)) clothes.add(p);
  // the bodice ends at her neck: over it her throat shows
  wreathAside(b);
  arms.forEach((p, i) => { if (p === near) { b.part[i] = p; b.tone[i] = tones[i]!; b.iron[i] = 0; } });
  band(b, [[292, 522, 8.6], [304, 516, 9.6], [326, 510, 10.4], [348, 506, 10.6], [368, 504, 10], [386, 507, 8.6]], 360);
  const under = b.part.slice(), sleeve = nearSleeve(b);
  clothes.add(sleeve);
  // the sleeve ends round her shoulder: a dark gap under it, and its shade on her side away from the light
  for (let y = 380; y < 500; y++) for (let x = 226; x < 400; x++) { const i = y * W + x, near = (dx: number, dy: number): boolean => b.part[i - dx - dy * W] === sleeve; if (clothes.has(under[i]!) && b.part[i] !== sleeve) { if (near(1, 1) || near(0, 1)) b.tone[i] = 0.12; else if (near(4, 5) || near(6, 9) || near(0, 7) || near(2, 14) || near(4, 19)) b.tone[i] = Math.max(0.1, b.tone[i]! - 0.32); } }
  plait(b, [[374, 398, 6], [389, 416, 7], [394, 440, 7], [387, 474, 6.6], [383, 506, 6.4], [386, 552, 6], [387, 592, 5], [386, 612, 3]], -0.1, 21);
  // her near braid lies on her breast; the sleeve of the raised arm hangs before it and throws its shade on it
  const dressed = b.part.slice(), shades = b.tone.slice();
  plait(b, [[334, 366, 8], [341, 388, 10], [349, 413, 11.4], [353, 440, 11.4], [351, 470, 10.6]], 0.02, 21, true);
  for (let y = 340; y < 480; y++) for (let x = 300; x < 392; x++) { const i = y * W + x; if (dressed[i] === sleeve || dressed[i] === near) { b.part[i] = dressed[i]!; b.tone[i] = shades[i]!; } else if ([2, 3].some((d) => dressed[i - d - (d >> 1) * W] === sleeve) && b.part[i] !== dressed[i]) b.tone[i] = Math.max(0.1, b.tone[i]! - 0.34); }
  darkSide(b, clothes, [far, near], beyond);
  handShade(b, [near, far], cup);
  chiselled(b, { skin, cloth: clothes, face: { part: 0, planes: [] }, asCut: face }, 1, MARKS);
  buckle(b, 377, 506, 23, 0.5);
  return rooted(b, { slabs: SLABS, from: [320, 700], floor: () => H, folds: 24, ledge: { rim: LEDGE, cracks: CRACKS } }, RIM, CARVED);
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
export function paintPierBeside(phase: SkyPhase = 'day'): Bitmap {
  const { horizon, view } = BESIDE, stage = new Stage(WIDE, H, view), pic = new Uint8Array(WIDE * H), { tris } = buildPier(), shaded = shadeOf([...tris, ...statueShape().tris]);
  stage.lay(tris, openArch);
  closed(stage, horizon);
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < WIDE && py < H) pic[py * WIDE + px] = c; };
  const brush = brushOn({ width: WIDE, height: H, pixels: pic }, SHARED, phase, -0.7), dry = dryOn(stage), water = seaUnder(stage, horizon), frame = { w: WIDE, h: H, horizon };
  closeSky(put, CLOUDS, WIDE, horizon);
  paintSea(brush, pic, water, { ...frame, glint: 520, stands: [], trough: phase === 'day' ? F.deep : F.sea.slice(0, 2) });
  mirrored(pic, tris, view, water, shaded, frame);
  sunken(pic, stage);
  for (let i = 0; i < pic.length; i++) if (dry(i)) pic[i] = tone(stage, i, shaded);
  outline(stage, pic, dry);
  lapped(stage, pic, dry, water, horizon);
  for (const [x, y, size] of [[118, 120, 12], [152, 142, 8], [606, 316, 9]] as const) gull(put, x, y, size);
  layCarved((x, y, c) => put(x - BACK, y, c), carved(), CARVED, H - 2);
  const rough = (x: number, y: number): boolean => y > 690 + 60 * noise2(x / 9, y / 16, 343) + (x > 230 - BACK && x < 420 - BACK ? 60 : 0), skin = (x: number, y: number): boolean => y < 262 || (x > 300 - BACK && y < 400);
  grain(pic, WIDE, [F.crag], { seed: 9, strength: 0.18, keep: (i) => !rough(i % WIDE, Math.floor(i / WIDE)) });
  grain(pic, WIDE, [F.crag], { seed: 11, strength: 0.05, keep: (i) => rough(i % WIDE, Math.floor(i / WIDE)) || skin(i % WIDE, Math.floor(i / WIDE)) });
  grain(pic, WIDE, [F.iron, F.rust], { seed: 13, strength: 0.14 });
  return { width: WIDE, height: H, pixels: pic };
}
