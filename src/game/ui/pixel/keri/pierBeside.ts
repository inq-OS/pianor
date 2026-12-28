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
import { pan } from './pierPan.ts';
import { bar, BESIDE, her, melt, sculpt } from './pierSculpt.ts';
import { buildPier, openArch, statueShape } from './pierShape.ts';
import { closed, dryOn, gull, lapped, mirrored, outline, paintSea, seaUnder, shadeOf, sunken, tone } from './pierStage.ts';

/**
 * The worshipper of the seas from her side (`shelf/docs/keri/scene-port.md`, close-up 2): the ledge on the boulder where the
 * player ends up once the cliff is unlocked, and over it all of her up to her head and the pan, for the climb. One picture two
 * and a half screens high, the start screen lowest. The same woman, pan and rock as in the look up from the platform
 * (`pierBelow.ts`): her head, arms, hands and pan come from the same models, seen by another eye.
 */

const { w: W, h: H } = BESIDE, ALL = [0, 0, W, H] as const;
type Put = (x: number, y: number, colour: number) => void;

// ---- her

/** Her arm from the wrist down into the sleeve, and the hand on it. */
function arm(b: Block, wrist: V3, elbow: V3, shoulder: V3, { x, y, rows }: { x: number; y: number; rows: readonly string[] }, lift: number): number {
  const part = ++b.parts, mid: V3 = [elbow[0] + 0.35 * (wrist[0] - elbow[0]), elbow[1] + 0.35 * (wrist[1] - elbow[1]), elbow[2] + 0.35 * (wrist[2] - elbow[2])];
  sculpt(b, BESIDE, melt(0.2, bar(wrist, mid, 0.19, 0.3), bar(mid, elbow, 0.32, 0.36), bar(elbow, shoulder, 0.38, 0.46)), ALL, part, lift, 0.09);
  hand(b, rows, x, y, part);
  return part;
}

/** The sleeve has slid down her raised arm and hangs as a loose bag behind the shoulder, its shade on her back; in front it ends in the fold of the armpit. */
const NEAR_SLEEVE: readonly Point[] = [[277, 308], [290, 298], [306, 292], [322, 294], [333, 304], [331, 322], [325, 344], [323, 366], [326, 388], [328, 406], [319, 424], [306, 440], [292, 458], [277, 470], [260, 468], [246, 455], [238, 434], [235, 408], [240, 380], [251, 354], [265, 328]];
const FAR_SLEEVE: readonly Point[] = [[372, 344], [386, 341], [400, 348], [413, 360], [427, 370], [436, 388], [433, 412], [416, 434], [392, 448], [372, 440], [358, 424], [356, 398], [362, 370]];
const BODICE: readonly Point[] = [[262, 392], [286, 384], [300, 378], [316, 392], [331, 412], [345, 418], [357, 404], [364, 392], [376, 402], [388, 421], [393, 440], [387, 460], [376, 484], [370, 514], [350, 506], [328, 504], [304, 506], [288, 511], [272, 518], [275, 500], [267, 474], [259, 446], [256, 418]];
const ROBE: readonly Point[] = [[272, 516], [290, 509], [312, 504], [334, 502], [354, 505], [371, 512], [379, 560], [390, 620], [404, 690], [430, 836], [210, 836], [234, 700], [249, 620], [262, 560]];
/** How deep each fold is cut, from her back to her front: a few troughs, the rest faint. */
const BODICE_FOLDS = [0.7, 1.6, 0.6, 0.9, 1.8, 0.6, 0.8] as const, ROBE_FOLDS = [0.8, 2.3, 0.6, 0.9, 3, 0.6, 0.8, 2.5, 0.7, 0.8] as const;

function body(b: Block): Set<number> {
  const part = ++b.parts, from = [[290, 390], [304, 386], [318, 398], [332, 414], [347, 418], [360, 402], [372, 404]] as const, to = [280, 294, 308, 322, 336, 350, 362] as const;
  cloth(b, BODICE, from.map(([x, y], k) => { const swell = k > 3 ? 9 : 3; return { at: [[x, y], [x + (to[k]! - x) * 0.2 + swell, y + (508 - y) * 0.36], [x + (to[k]! - x) * 0.7 + swell / 2, y + (508 - y) * 0.72], [to[k]!, 506]] as Point[], deep: BODICE_FOLDS[k]! }; }), 0.62, part, { shade: [[364, 432, 22, 22, 0.26], [366, 470, 22, 12, -0.34], [300, 470, 22, 40, -0.1]] });
  const robe = ++b.parts, tops = [279, 289, 299, 309, 319, 329, 339, 349, 358, 366], ends = [234, 254, 274, 294, 314, 334, 354, 374, 393, 410];
  cloth(b, ROBE, tops.map((x, k) => { const e = ends[k]!, bow = 14 * noise2(k * 3.1, 1, 851) - 7; return { at: [[x, 508 + 26 * noise2(k * 1.7, 2, 851) * (k % 2)], [x + (e - x) * 0.2 + bow, 566], [x + (e - x) * 0.54 + 2 * bow, 650], [e + (e - x) * 0.18, 826]] as Point[], deep: ROBE_FOLDS[k]! }; }), 0.62, robe, { hung: true, shade: [[322, 510, 56, 9, -0.3]] });
  return new Set([part, robe]);
}
function nearSleeve(b: Block): number {
  const part = ++b.parts;
  cloth(b, NEAR_SLEEVE, [{ at: [[283, 312], [270, 342], [259, 374], [257, 404]], deep: 0.7 }, { at: [[304, 300], [299, 334], [284, 364], [266, 386]], deep: 1.4 }, { at: [[327, 338], [314, 370], [288, 394], [250, 402]], deep: 2 }, { at: [[324, 374], [304, 402], [280, 418], [246, 426]], deep: 0.6 }, { at: [[327, 396], [313, 422], [290, 440], [258, 450]], deep: 1.9 }], 0.7, part, { hem: 5, shade: [[286, 411, 40, 10, -0.6], [282, 460, 44, 15, -0.75], [316, 350, 12, 40, -0.3]] });
  return part;
}

const MARKS: Marks = {
  veins: [[[238, 330], [268, 344], [292, 366], [320, 380]], [[256, 566], [290, 578], [330, 572], [366, 590], [388, 598]], [[246, 640], [282, 656], [318, 650], [352, 668]]],
  chips: [[240, 290, 4, 3], [436, 346, 3, 2.6], [282, 540, 2.6, 5], [352, 560, 2.6, 4], [262, 610, 3, 5], [368, 640, 3, 4], [300, 470, 3, 4]],
  hands: 240, chin: [300, 330, 372, 400],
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
const TURNS: readonly Point[] = [[372, 380], [352, 412], [356, 446], [344, 486], [336, 520], [350, 566], [340, 620], [358, 690], [352, 740], [366, 836]];
/** The great light and shade on her: her front lies in one shade with a hard edge, and the pan throws another over her crown and the far sleeve. */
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
/** Where a hand bears the pan: its own dark on the iron, on the side away from the light. */
function handShade(b: Block, hands: readonly number[], iron: number): void {
  const was = b.part.slice();
  for (let y = 30; y < 262; y++) for (let x = 200; x < 480; x++) { const i = y * W + x; if (was[i] === iron && [1, 2, 3, 4, 5].some((d) => hands.includes(was[i - d - d * W]!) || hands.includes(was[i - d]!))) { b.tone[i] = Math.min(b.tone[i]!, 0.06); b.iron[i] = 1; } }
}

function carved(): Carved {
  const b = blockAt(0, 0, W, H);
  pan(b, BESIDE);
  const pans = b.parts, far = arm(b, [3.36, 14.67, 0.69], her(2.2, 12.35, 0.9), her(1.05, 10.7, 0), FAR_HAND, -0.22), skin = new Set([far]), clothes = new Set<number>();
  const beyond = ++b.parts;
  clothes.add(beyond);
  cloth(b, FAR_SLEEVE, [{ at: [[404, 354], [414, 382], [402, 412], [374, 428]], deep: 1.5 }, { at: [[388, 346], [396, 374], [388, 396], [366, 408]], deep: 0.9 }, { at: [[420, 368], [426, 392], [416, 420], [390, 438]], deep: 0.8 }], 0.5, b.parts, { hem: 4 });
  const near = arm(b, [-2.19, 14.69, 1.74], her(-2.2, 12.35, 0.9), her(-1, 10.7, 0), NEAR_HAND, 0.02);
  // her head stands before the far arm, her near arm before her head
  const arms = b.part.slice(), tones = b.tone.slice(), { throat, face } = headAside(b);
  skin.add(throat).add(near);
  for (const p of body(b)) clothes.add(p);
  // the bodice ends at her neck: over it her throat shows
  wreathAside(b);
  arms.forEach((p, i) => { if (p === near) { b.part[i] = p; b.tone[i] = tones[i]!; b.iron[i] = 0; } });
  band(b, [[272, 520, 8.6], [288, 513, 9.6], [310, 508, 10.4], [332, 506, 10.6], [352, 508, 10], [370, 515, 8.6]], 344);
  const under = b.part.slice(), sleeve = nearSleeve(b);
  clothes.add(sleeve);
  // the sleeve ends round her shoulder: a dark gap under it, and its shade on her side away from the light
  for (let y = 380; y < 492; y++) for (let x = 226; x < 345; x++) { const i = y * W + x, near = (dx: number, dy: number): boolean => b.part[i - dx - dy * W] === sleeve; if (clothes.has(under[i]!) && b.part[i] !== sleeve) { if (near(1, 1) || near(0, 1)) b.tone[i] = 0.12; else if (near(4, 5) || near(6, 9) || near(0, 7) || near(2, 14) || near(4, 19)) b.tone[i] = Math.max(0.1, b.tone[i]! - 0.32); } }
  plait(b, [[366, 398, 6], [377, 420, 7], [379, 446, 7], [371, 480, 6.6], [366, 510, 6.4], [373, 552, 6], [381, 592, 5], [384, 612, 3]], -0.1, 21);
  plait(b, [[320, 366, 8], [329, 390, 10.4], [337, 418, 11.6], [341, 446, 11.4], [339, 476, 10.6]], 0.02, 21, true);
  darkSide(b, clothes, [far, near], beyond);
  handShade(b, [near, far], pans);
  chiselled(b, { skin, cloth: clothes, face: { part: 0, planes: [] }, asCut: face }, 1, MARKS);
  buckle(b, 361, 510, 23, 0.5);
  return rooted(b, { slabs: SLABS, from: [320, 700], floor: () => H, folds: 24, ledge: { rim: LEDGE, cracks: CRACKS } }, RIM, BESIDE);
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
  const { horizon, view } = BESIDE, stage = new Stage(W, H, view), pic = new Uint8Array(W * H), { tris } = buildPier(), shaded = shadeOf([...tris, ...statueShape().tris]);
  stage.lay(tris, openArch);
  closed(stage, horizon);
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < W && py < H) pic[py * W + px] = c; };
  const brush = brushOn({ width: W, height: H, pixels: pic }, SHARED, phase, -0.7), dry = dryOn(stage), water = seaUnder(stage, horizon), frame = { w: W, h: H, horizon };
  closeSky(put, CLOUDS, W, horizon);
  paintSea(brush, pic, water, { ...frame, glint: 520, stands: [], trough: phase === 'day' ? F.deep : F.sea.slice(0, 2) });
  mirrored(pic, tris, view, water, shaded, frame);
  sunken(pic, stage);
  for (let i = 0; i < pic.length; i++) if (dry(i)) pic[i] = tone(stage, i, shaded);
  outline(stage, pic, dry);
  lapped(stage, pic, dry, water, horizon);
  for (const [x, y, size] of [[118, 120, 12], [152, 142, 8], [548, 300, 9]] as const) gull(put, x, y, size);
  layCarved(put, carved(), BESIDE, H - 2);
  const rough = (x: number, y: number): boolean => y > 690 + 60 * noise2(x / 9, y / 16, 343) + (x > 230 && x < 420 ? 60 : 0), skin = (x: number, y: number): boolean => y < 262 || (x > 300 && y < 400);
  grain(pic, W, [F.crag], { seed: 9, strength: 0.18, keep: (i) => !rough(i % W, Math.floor(i / W)) });
  grain(pic, W, [F.crag], { seed: 11, strength: 0.05, keep: (i) => rough(i % W, Math.floor(i / W)) || skin(i % W, Math.floor(i / W)) });
  grain(pic, W, [F.iron, F.rust], { seed: 13, strength: 0.14 });
  return { width: W, height: H, pixels: pic };
}
