import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { grain } from '../paint/grain.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { Stage } from '../paint/stage.ts';
import { blockAt, hand, plait, type Block, type Point } from './carving.ts';
import { grown, type SkyCloud } from './kit/clouds.ts';
import { CLOUDS as SHAPES } from './kit/cloudShapes.ts';
import { brushOn } from './kit/kit.ts';
import { FAR_HAND, NEAR_HAND } from './pierBelowHands.ts';
import { headOf, wreathBelow } from './pierBelowHer.ts';
import { chiselled } from './pierChisel.ts';
import { band, buckle } from './pierBelt.ts';
import { cloth } from './pierCloth.ts';
import { arm, CUP, FAR_ARM, handShade, NEAR_ARM, statueShape } from './pierHold.ts';
import { chalice } from './pierPan.ts';
import { closeSky, layCarved, OVER, rooted, type Carved, type Mass } from './pierClose.ts';
import { F, of, R, SHARED } from './pierInks.ts';
import { buildPier, openArch } from './pierShape.ts';
import { layFireOver, pierFireBurns } from './pierFire.ts';
import { closed, dryOn, gull, lapped, mirrored, outline, paintSea, seaUnder, shadeOf, sunken, tone } from './pierStage.ts';
import { BELOW, level } from './pierSculpt.ts';

const { w: W, h: H } = BELOW;
export const HELD = level(BELOW, [CUP.at[0], 11.9, CUP.at[2]]);
type Put = (x: number, y: number, colour: number) => void;

/** The loose sleeves hang from her raised upper arms and end open before the elbow; the first points are the opening. */
const NEAR_SLEEVE: readonly Point[] = [[323, 359], [331, 370], [337, 385], [338, 400], [334, 412], [325, 420], [314, 425], [304, 433], [297, 444], [288, 452], [279, 453], [272, 445], [267, 432], [262, 420], [258, 406], [259, 393], [265, 383], [276, 377], [291, 372], [307, 366]];
const FAR_SLEEVE: readonly Point[] = [[422, 393], [430, 405], [434, 422], [433, 440], [427, 451], [418, 456], [409, 462], [401, 474], [393, 488], [384, 470], [370, 430], [346, 392], [350, 378], [362, 384], [380, 391], [400, 391]];
const BODICE: readonly Point[] = [[283, 392], [294, 386], [301, 400], [317, 420], [341, 437], [357, 421], [368, 402], [374, 388], [388, 398], [396, 440], [393, 480], [390, 516], [366, 504], [338, 500], [308, 503], [281, 516], [277, 470], [273, 430]];
const ROBE: readonly Point[] = [[281, 512], [308, 502], [338, 498], [366, 502], [391, 512], [398, 550], [410, 600], [425, 650], [444, 712], [244, 712], [259, 650], [270, 600], [277, 550]];
/** How deep each fold is cut, from her near side to her far side: a few troughs, the rest faint. */
const BODICE_FOLDS = [0.9, 0.5, 1.7, 0.6, 0.9, 0.55, 1.8, 0.6, 0.9, 0.5] as const, ROBE_FOLDS = [0.8, 2.5, 0.6, 0.9, 2.9, 0.6, 0.95, 2.4, 0.7, 1.7] as const;
function clothes(b: Block): Set<number> {
  const sleeves = ++b.parts, part = ++b.parts;
  cloth(b, FAR_SLEEVE, [{ at: [[414, 396], [421, 414], [424, 432], [420, 448]], deep: 0.9 }, { at: [[400, 398], [408, 418], [411, 438], [406, 460]], deep: 1.5 }, { at: [[388, 402], [396, 424], [398, 446], [394, 472]], deep: 1.1 }], 0.5, sleeves, { hem: 6 });
  // the folds run from both shoulders to the rope; under her breast the cloth falls into shade
  const from = [[288, 392], [296, 396], [303, 406], [311, 418], [322, 428], [336, 438], [352, 430], [362, 416], [369, 404], [380, 398]] as const, to = [288, 298, 308, 318, 328, 339, 350, 361, 371, 381] as const;
  cloth(b, BODICE, from.map(([x, y], k) => ({ at: [[x, y], [x + (to[k]! - x) * 0.2 + (k < 5 ? -5 : 5), y + (502 - y) * 0.34], [x + (to[k]! - x) * 0.7, y + (502 - y) * 0.72], [to[k]!, 502]] as Point[], deep: BODICE_FOLDS[k]! })), 0.6, part, { shade: [[308, 446, 24, 22, 0.24], [374, 446, 18, 22, 0.2], [310, 476, 28, 9, -0.34], [374, 476, 20, 9, -0.34]] });
  const robe = ++b.parts, tops = [290, 301, 312, 322, 333, 345, 356, 367, 378, 386], ends = [257, 279, 300, 318, 338, 360, 381, 400, 420, 436];
  cloth(b, ROBE, tops.map((x, k) => { const e = ends[k]!, begins = 506 + 40 * hash2(k, 1, 323) * (k % 2); return { at: [[x, begins], [x + (e - x) * 0.22 + 3 * (hash2(k, 2, 323) - 0.5), 560], [x + (e - x) * 0.55 + 6 * (hash2(k, 3, 323) - 0.5), 624], [e, 706]] as Point[], deep: ROBE_FOLDS[k]! }; }), 0.62, robe, { shade: [[338, 508, 60, 9, -0.3]] });
  return new Set([sleeves, part, robe]);
}
function nearSleeve(b: Block): number {
  const part = ++b.parts;
  cloth(b, NEAR_SLEEVE, [{ at: [[268, 386], [276, 402], [290, 416], [306, 422]], deep: 1.1 }, { at: [[282, 378], [292, 392], [308, 406], [326, 412]], deep: 1.7 }, { at: [[299, 370], [308, 382], [322, 394], [336, 400]], deep: 1.4 }, { at: [[314, 363], [321, 372], [330, 382]], deep: 0.8 }], 0.72, part, { hem: 5, shade: [[310, 418, 36, 10, -0.4]] });
  return part;
}

/** The raw boulder from its foot, slab by slab, back to front: its corners, how light it lies, which way it is split. */
const SLABS: readonly Mass[] = [
  { at: [[112, 884], [100, 800], [108, 740], [122, 690], [118, 650], [142, 640], [176, 620], [207, 612], [222, 597], [247, 592], [262, 600], [300, 640], [372, 640], [402, 608], [421, 604], [446, 609], [462, 626], [486, 664], [506, 712], [520, 760], [532, 830], [538, 886], [420, 900], [330, 906], [200, 902]], tone: 0.4 },
  { at: [[207, 612], [236, 588], [262, 600], [276, 680], [240, 742], [196, 724], [214, 660]], tone: 0.32 },
  { at: [[118, 650], [142, 640], [176, 620], [207, 612], [214, 660], [196, 724], [180, 792], [150, 802], [102, 782], [108, 740], [122, 690]], tone: 0.64 },
  { at: [[102, 780], [150, 800], [180, 790], [208, 802], [192, 896], [112, 886], [100, 812]], tone: 0.24 },
  { at: [[262, 610], [300, 640], [376, 640], [374, 678], [318, 702], [274, 684]], tone: 0.56 },
  { at: [[428, 584], [460, 622], [486, 664], [506, 712], [520, 760], [532, 830], [538, 886], [416, 900], [410, 850], [432, 770], [410, 700], [440, 640]], tone: 0.15 },
  { at: [[366, 644], [402, 600], [428, 584], [442, 640], [412, 702], [370, 680]], tone: 0.76 },
  { at: [[318, 700], [372, 676], [412, 700], [434, 770], [412, 852], [322, 874], [300, 820], [332, 770]], tone: 0.42 },
  { at: [[196, 722], [240, 740], [276, 682], [320, 700], [334, 770], [302, 822], [240, 832], [206, 802], [180, 790]], tone: 0.7 },
  { at: [[112, 886], [192, 892], [206, 800], [240, 830], [302, 820], [322, 872], [412, 850], [420, 900], [330, 908], [200, 904]], tone: 0.18 },
];
/** The row at which the raw stone begins under her robe: lowest in front of her. */
const RIM: readonly Point[] = [[236, 622], [262, 640], [290, 668], [322, 692], [352, 686], [382, 670], [412, 646], [440, 616]];

/** Cuts her out of the rock, seen from below. */
function carved(lit: boolean): Carved {
  const b = blockAt(0, 0, W, H);
  const far = arm(b, BELOW, HELD, FAR_ARM, -0.06), cup = chalice(b, HELD, CUP, lit);
  hand(b, FAR_HAND.rows, FAR_HAND.x, FAR_HAND.y, far);
  const near = arm(b, BELOW, HELD, NEAR_ARM, 0.02);
  hand(b, NEAR_HAND.rows, NEAR_HAND.x, NEAR_HAND.y, near);
  const arms = b.part.slice(), tones = b.tone.slice(), irons = b.iron.slice(), skin = new Set([far]);
  const boxes = { throat: [270, 330, 380, 480], head: [255, 215, 395, 420] } as const;
  headOf(b, BELOW, boxes);
  const cloth = clothes(b);
  band(b, [[281, 517, 9], [294, 511, 9.8], [316, 506, 10.4], [340, 504, 10.6], [364, 506, 10.2], [381, 511, 9.4], [393, 519, 8.6]], 362);
  plait(b, [[346, 356, 9], [364, 385, 10.4], [375, 424, 11.4], [374, 466, 11], [372, 504, 10.6], [377, 548, 9.6], [383, 584, 7], [385, 604, 4]], -0.1, 21);
  plait(b, [[289, 350, 10.6], [290, 382, 11.6], [295, 414, 11.8], [298, 444, 11.4], [299, 470, 11]], 0.02, 21, true);
  const again = blockAt(0, 0, W, H, b.parts), { throat, face, planes } = headOf(again, BELOW, boxes); b.parts = again.parts; skin.add(throat).add(face); for (const p of again.low) b.low.add(p);
  again.part.forEach((p, i) => { if (p > again.parts - 2) { b.part[i] = p; b.tone[i] = again.tone[i]!; b.iron[i] = 0; } });
  wreathBelow(b);
  // her near arm reaches up before her face
  const before = ++b.parts;
  arms.forEach((p, i) => { if (p === near || p === cup) { b.part[i] = p === near ? before : p; b.tone[i] = tones[i]!; b.iron[i] = irons[i]!; } });
  const under = b.part.slice(), sleeve = nearSleeve(b);
  cloth.add(sleeve);
  // sleeve and arm throw their shade down on her throat and her breast
  for (let y = 340; y < 520; y++) for (let x = 256; x < 420; x++) { const i = y * W + x, by = (dx: number, dy: number): boolean => { const p = b.part[i - dx - dy * W]; return p === sleeve || p === before; }; if (!under[i] || b.part[i] !== under[i] || under[i] === before || b.iron[i]) continue; if (by(1, 1) || by(0, 1)) b.tone[i] = 0.12; else if (by(4, 5) || by(6, 9) || by(0, 7) || by(2, 14)) b.tone[i] = Math.max(0.1, b.tone[i]! - 0.3); }
  handShade(b, [before, far], cup, 240);
  skin.add(before);
  chiselled(b, { skin, cloth, face: { part: face, planes } });
  buckle(b, 336, 506, 24);
  return rooted(b, { slabs: SLABS, from: [320, 590], floor: (x) => 906 - 20 * ((x - 325) / 215) ** 2 }, RIM, BELOW);
}

// ---- what lies round her

/** The clouds, back to front, their heads to the right: a place, and the cloud. The great one lies behind her pan. */
const CLOUDS: readonly SkyCloud[] = [
  { at: [-34, 736], shape: grown(SHAPES.pair, 1.3, 101), far: 0.9 },
  { at: [500, 728], shape: grown(SHAPES.lens, 1.5, 102), far: 0.9 },
  { at: [452, 612], shape: grown(SHAPES.stack, 1.1, 103), far: 0.4 },
  { at: [-90, 478], shape: grown(SHAPES.bank, 1.05, 104), far: 0.2 },
  { at: [470, 430], shape: grown(SHAPES.swell, 1, 105), far: 0.2 },
  { at: [462, 176], shape: grown(SHAPES.heap, 1.35, 106) },
  { at: [-60, 262], shape: grown(SHAPES.ribbon, 1, 107) },
  { at: [20, 46], shape: grown(SHAPES.claw, 1.5, 108) },
];
/** What only shows from this near: hair cracks between two stones are stone, and what grows in the joints has ragged edges and blades. */
function closeBy(pic: Uint8Array, dry: (i: number) => boolean): void {
  const green = new Set(F.bush), was = pic.slice();
  for (let y = BELOW.horizon - 40; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, c = was[i]!;
    // the viewer stands on the platform: its rim passes under the lowest corner, and no sea shows there
    if (!dry(i) && y > 900) { pic[i] = of(F.crag, 0.5); continue; }
    if (!dry(i) && ((dry(i - W) && dry(i + W)) || (dry(i - 1) && dry(i + 1)))) { pic[i] = dry(i + W) ? was[i + W]! : was[i - 1]!; continue; }
    if (!green.has(c)) continue;
    const grown = noise2(x / 3.2, y / 2.2, 344) + 0.5 * noise2(x / 11, 7, 345);
    pic[i] = grown < 0.72 ? of(F.crag, 0.16) : of(F.bush, 0.08 + 0.3 * hash2(x, y >> 1, 346));
    if (!green.has(was[i - W]!) && grown > 0.86) for (let k = 1; k <= 3 * hash2(x, 3, 347); k++) pic[i - k * W] = of(F.bush, 0.24 + 0.1 * k);
  }
}

const GULL = ['..............www....', '.............wwwww...', '.............wwwkwyy.', '.............wwwwwyr.', '............wwwwws...', '......sssgwwwwwww....', '..sssssgggggwwwww....', 'kkssssgggggwwwwws....', '.kkkssssswwwwwws.....', '....kksswwwwwss......', '.......sswsss........', '.........y..y........', '.........y..y........', '........yy.yy........'] as const;
/** A gull has the boulder's shoulder for its lookout: it shows how big she is. */
function perched(put: Put): void {
  const tone: Readonly<Record<string, number>> = { w: R.cloud[0]!, s: of(F.cloud, 0.1), g: of(F.iron, 0.86), k: F.crag[0]!, y: of(F.tan, 0.95), r: of(F.rust, 0.8) };
  GULL.forEach((row, y) => [...row].forEach((c, x) => { if (tone[c] !== undefined) put(178 + x, 609 + y, tone[c]); }));
}

/** Paints the look up at her from the platform, from the stones at the viewer's feet to the pan against the sky: three screens high, the start screen lowest. */
export function paintPierBelow(phase: SkyPhase = 'day', moment = 9200): Bitmap {
  const { horizon } = BELOW, view = BELOW.view, stage = new Stage(W, H, view), all = new Uint8Array(W * (H + OVER)), pic = all.subarray(W * OVER), { tris } = buildPier(), shaded = shadeOf([...tris, ...statueShape().tris]);
  stage.lay(tris, openArch);
  closed(stage, horizon);
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= -OVER && px < W && py < H) all[(py + OVER) * W + px] = c; };
  const brush = brushOn({ width: W, height: H, pixels: pic }, SHARED, phase, -0.7), dry = dryOn(stage), water = seaUnder(stage, horizon), frame = { w: W, h: H, horizon };
  closeSky(put, CLOUDS, W, horizon);
  paintSea(brush, pic, water, { ...frame, glint: 90, stands: [], trough: phase === 'day' ? F.deep : F.sea.slice(0, 2) });
  mirrored(pic, tris, view, water, shaded, frame);
  sunken(pic, stage);
  for (let i = 0; i < pic.length; i++) if (dry(i)) pic[i] = tone(stage, i, shaded);
  outline(stage, pic, dry);
  lapped(stage, pic, dry, water, horizon);
  closeBy(pic, dry);
  for (const [x, y, size] of [[128, 168, 13], [164, 188, 9], [520, 128, 10], [96, 432, 7]] as const) gull(put, x, y, size);
  if (pierFireBurns(phase)) layFireOver(put, HELD, moment);
  layCarved(put, carved(pierFireBurns(phase)), BELOW, 890);
  perched(put);
  // the raw rock is roughest, her cloth and hair smoother, her skin and the sky stay even
  const rough = (x: number, y: number): boolean => y > 600 + 60 * noise2(x / 9, y / 16, 343) + (x > 250 && x < 440 ? 60 : 0), skin = (x: number, y: number): boolean => y < 306 || (x > 290 && x < 366 && y < 440);
  grain(pic, W, [F.crag], { seed: 9, strength: 0.18, keep: (i) => !rough(i % W, Math.floor(i / W)) });
  grain(pic, W, [F.crag], { seed: 11, strength: 0.05, keep: (i) => rough(i % W, Math.floor(i / W)) || skin(i % W, Math.floor(i / W)) });
  grain(pic, W, [F.iron, F.rust], { seed: 13, strength: 0.14 });
  return { width: W, height: H + OVER, pixels: all };
}
