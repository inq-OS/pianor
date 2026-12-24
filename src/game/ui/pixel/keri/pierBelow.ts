import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { Build, dot, norm, Stage, type V3 } from '../paint/stage.ts';
import { along, blockAt, bend, cut, inside, limb, off, plait, plane, set, type Block, type Bone, type Point } from './carving.ts';
import { tintedCloud, type CurlSpec } from './curlCloud.ts';
import { brushOn } from './kit/kit.ts';
import { armBelow, BOWL, bowlAt, headBelow, wreathBelow } from './pierBelowHer.ts';
import { chiselled } from './pierChisel.ts';
import { cragAt, cragInk } from './pierCrag.ts';
import { F, of, R, SHARED } from './pierInks.ts';
import { buildPier, openArch, statueShape } from './pierShape.ts';
import { closed, dryOn, gull, lapped, mirrored, outline, paintSea, seaUnder, shadeOf, sunken, tone } from './pierStage.ts';
import { BELOW, belowView, fromHer } from './pierSculpt.ts';
import { lathe, type Flat } from './plazaBuild.ts';

const { w: W, h: H } = BELOW;
type Put = (x: number, y: number, colour: number) => void;

/** The pan from below: hammered iron in plates round a boss, two rings of rivets, rust that ran down to its lowest place. */
function panBelow(b: Block): void {
  const build = new Build(), stage = new Stage(W, H, belowView()), part = ++b.parts, prof: Flat[] = [[0, bowlAt(0)]], mid = fromHer([BOWL.x, 0, BOWL.z]);
  for (let r = 0.2; r < 2.93; r += 0.13) prof.push([r, bowlAt(r)]);
  for (const [r, y] of [[2.95, 15.5], [3.06, 15.55], [3.1, 15.7], [3.06, 15.84], [2.9, 15.86]] as const) prof.push([r, y]);
  lathe(build, mid, prof, () => 1, 1, 96);
  stage.lay(build.tris, () => false);
  // the light: a little from the upper left, and the sea's own light from below
  const right = stage.view.right, sun = norm([-0.8 * right[0] + 0.1 * right[2], -0.25, -0.8 * right[2] - 0.1 * right[0]]);
  for (let i = 0; i < stage.made.length; i++) {
    if (!stage.made[i]) continue;
    const x = i % W, y = Math.floor(i / W), dx = stage.at[i * 3]! - mid[0], dz = stage.at[i * 3 + 2]! - mid[2], r = Math.hypot(dx, dz), a = Math.atan2(dz, dx) / (2 * Math.PI) + 0.5;
    const n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], l = Math.max(dot(n, sun), -dot(n, sun) * 0);
    if (r > 2.93) { set(b, x, y, part, clamp01(0.42 + 0.5 * l + (hash2(Math.floor(a * 60), 1, 311) > 0.8 ? 0.1 : 0)), 1); continue; }
    const { t, rust } = iron(r, a, l, dx, dz);
    set(b, x, y, part, t, 1);
    if (rust && noise2(x / 1.6, y / 2.4, 315) > 0.24) b.iron[(y - b.y0) * b.w + x - b.x0] = 2;
  }
}
/** The pan's iron at a place on its underside: `r` from its middle, `a` the part of a turn, `l` how it takes the light. */
function iron(r: number, a: number, l: number, dx: number, dz: number): { t: number; rust: boolean } {
  const PLATES = 14, row = r < 0.42 ? 0 : r < 1.62 ? 1 : 2, many = row === 1 ? PLATES / 2 : PLATES, turn = a * many + (row === 1 ? 0.3 : 0), plate = Math.floor(turn), f = turn - plate, arc = Math.min(f, 1 - f) * ((2 * Math.PI * r) / many);
  const dent = fbm(dx * 3.1, dz * 3.1, 2, 312) - 0.5, ring = Math.min(Math.abs(r - 1.62), Math.abs(r - 0.42));
  let t = 0.36 + 0.34 * l + 0.2 * (hash2(plate, row, 313) - 0.5) + 0.42 * dent;
  t = [0.62, 0.48, 0.34, 0.2].reduce((flat, from, k) => (t > from && flat === 0.16 ? [0.7, 0.54, 0.4, 0.27][k]! : flat), 0.16);
  if (row && arc < 0.022) t = 0.04; else if (row && arc < 0.05) t += 0.12;
  if (ring < 0.03) t = 0.04; else if (r > 1.62 && r < 1.7) t += 0.14;
  // rivets on both sides of the rings and round the rim
  for (const [at, count] of [[1.78, 28], [2.76, 42], [0.56, 9]] as const) {
    const q = a * count, k = Math.round(q), u = ((q - k) * 2 * Math.PI * r) / count, v = r - at, d = Math.hypot(u, v);
    if (d < 0.058) return { t: v * 0.6 + u < 0 ? 0.92 : 0.5, rust: false };
    if (d < 0.095) t = 0.06;
  }
  // rust weeps from the rivets down toward the middle and dries out, and sits along the seams where the rain stands
  const weeps = ([at, count, reach]: readonly [number, number, number]): boolean => { const q = a * count, k = Math.round(q), wide = Math.abs(((q - k) * 2 * Math.PI * r) / count), long = reach * (0.3 + 0.7 * hash2(k, count, 314)); return r < at && r > at - long && hash2(k, count, 316) > 0.45 && wide < 0.07 * (1 - (at - r) / long) + 0.015; };
  const seam = Math.min(row ? arc : 9, ring) < 0.05 + 0.13 * noise2(dx * 4, dz * 4, 317) && noise2(dx * 1.7, dz * 1.7, 318) > 0.6;
  return { t: clamp01(t), rust: seam || weeps([1.76, 28, 0.9]) || weeps([2.7, 42, 0.8]) };
}

/** A line of folds as the cloth's cutter needs it: walked in short steps, `deep` in its middle. */
interface Fold { at: readonly Point[]; deep?: number }
/**
 * Wet cloth hanging in folds: light from the left, so the ridge left of a groove turns away into the shade and the one right of
 * it catches the light. `shade` are the hollows and bulges under the cloth: a middle, how far each way, how much lighter.
 */
function cloth(b: Block, edge: readonly Point[], folds: readonly Fold[], light: number, part: number, { hem = 0, shade = [] }: { hem?: number; shade?: readonly (readonly [number, number, number, number, number])[] } = {}): void {
  const run = folds.map(({ at, deep = 1 }) => ({ deep, line: Array.from({ length: 25 }, (_, k) => along(at, k / 24) as unknown as Point) })), xs = edge.map((p) => p[0]), ys = edge.map((p) => p[1]), [l, r] = [Math.min(...xs), Math.max(...xs)];
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(l); x <= r; x++) {
    const px = x + 0.5, py = y + 0.5;
    if (!inside(edge, px + 1.6 * (noise2(y / 7, 1, 321) - 0.5), py)) continue;
    const lip = hem ? Math.min(...edge.slice(0, hem - 1).map((q, k) => off(px, py, q, edge[k + 1]!))) : 99;
    let t = light + 0.34 * (0.5 - (px - l) / (r - l)) + 0.16 * (fbm(px / 8, py / 26, 2, 322) - 0.5) + 0.2 * (noise2(px / 1.7, py / 6, 324) - 0.5), groove = 0;
    for (const [sx, sy, rx, ry, by] of shade) t += by * clamp01(1.25 - Math.hypot((px - sx) / rx, (py - sy) / ry));
    for (const { line, deep } of run) {
      let near = 99, side = 0, where = 0;
      for (let k = 1; k < line.length; k++) { const p = line[k - 1]!, q = line[k]!, d = off(px, py, p, q); if (d < near) { near = d; side = (px - p[0]) * (q[1] - p[1]) - (py - p[1]) * (q[0] - p[0]); where = k / 24; } }
      // a shallow fold is only a turn of the light, and comes and goes; a deep one is a trough: its near wall in shade, its far wall facing the sun
      const open = deep > 1.4 ? 1 : clamp01(2.6 * noise2(line[0]![0], 6 * where, 325) - 0.5), full = deep * Math.min(1, (deep > 1.4 ? 2.4 : 6) * where, 5 * (1.04 - where)) * (deep > 1.4 ? 0.75 + 0.5 * noise2(line[0]![0], 5 * where, 326) : open), reach = 4 + 3 * deep;
      if (near < 1.1 * full && full > 0.5) groove = side < 0 && near > 0.2 * full && full > 1 ? 0.31 : 0.12;
      else if (side < 0 && near < reach) t += 0.2 * Math.min(1.2, full) * (1 - near / (reach + 2)); else if (side > 0 && near < reach + 1) t -= 0.3 * Math.min(1.2, full) * (1 - near / (reach + 2));
    }
    if (lip < 4) t = light + 0.2; else if (lip < 5.4) t = light - 0.36;
    set(b, x, y, part, groove && lip > 5.4 ? groove : plane(t * 1.5 - 0.42));
  }
}

const NEAR_SLEEVE: readonly Point[] = [[214, 321], [230, 313], [250, 308], [273, 305], [278, 322], [286, 344], [300, 362], [308, 384], [306, 470], [281, 512], [274, 482], [262, 453], [246, 421], [230, 389], [218, 354]];
const FAR_SLEEVE: readonly Point[] = [[378, 352], [394, 346], [411, 346], [427, 351], [429, 368], [423, 393], [411, 421], [399, 449], [392, 478], [389, 512], [360, 490], [362, 388], [373, 372]];
const BODICE: readonly Point[] = [[283, 392], [294, 386], [301, 400], [317, 420], [341, 437], [357, 421], [368, 402], [374, 388], [388, 398], [396, 440], [393, 480], [390, 516], [366, 504], [338, 500], [308, 503], [281, 516], [277, 470], [273, 430]];
const ROBE: readonly Point[] = [[281, 512], [308, 502], [338, 498], [366, 502], [391, 512], [398, 550], [410, 600], [425, 650], [444, 712], [244, 712], [259, 650], [270, 600], [277, 550]];
/** How deep each fold is cut, from her near side to her far side: a few troughs, the rest faint. */
const BODICE_FOLDS = [0.9, 0.5, 1.7, 0.6, 0.9, 0.55, 1.8, 0.6, 0.9, 0.5] as const, ROBE_FOLDS = [0.8, 2.5, 0.6, 0.9, 2.9, 0.6, 0.95, 2.4, 0.7, 1.7] as const;
function clothes(b: Block): Set<number> {
  const sleeves = ++b.parts, part = ++b.parts;
  cloth(b, FAR_SLEEVE, [{ at: [[418, 360], [410, 390], [396, 425], [386, 470], [383, 500]], deep: 1.6 }, { at: [[404, 356], [397, 384], [384, 414], [376, 446]] }, { at: [[390, 360], [384, 382], [374, 402]], deep: 0.8 }], 0.5, sleeves, { hem: 4 });
  cloth(b, NEAR_SLEEVE, [{ at: [[224, 330], [230, 360], [248, 396], [266, 432], [278, 470], [283, 500]], deep: 0.8 }, { at: [[238, 326], [246, 356], [264, 390], [280, 424], [288, 460]], deep: 1.9 }, { at: [[253, 322], [262, 348], [280, 376], [294, 404]], deep: 0.7 }, { at: [[266, 318], [275, 340], [290, 360]], deep: 1.5 }], 0.72, sleeves, { hem: 4 });
  // the folds run from both shoulders to the rope; under her breast the cloth falls into shade
  const from = [[288, 392], [296, 396], [303, 406], [311, 418], [322, 428], [336, 438], [352, 430], [362, 416], [369, 404], [380, 398]] as const, to = [288, 298, 308, 318, 328, 339, 350, 361, 371, 381] as const;
  cloth(b, BODICE, from.map(([x, y], k) => ({ at: [[x, y], [x + (to[k]! - x) * 0.2 + (k < 5 ? -5 : 5), y + (502 - y) * 0.34], [x + (to[k]! - x) * 0.7, y + (502 - y) * 0.72], [to[k]!, 502]] as Point[], deep: BODICE_FOLDS[k]! })), 0.6, part, { shade: [[308, 446, 24, 22, 0.24], [374, 446, 18, 22, 0.2], [310, 476, 28, 9, -0.34], [374, 476, 20, 9, -0.34]] });
  const robe = ++b.parts, tops = [290, 301, 312, 322, 333, 345, 356, 367, 378, 386], ends = [257, 279, 300, 318, 338, 360, 381, 400, 420, 436];
  cloth(b, ROBE, tops.map((x, k) => { const e = ends[k]!, begins = 506 + 40 * hash2(k, 1, 323) * (k % 2); return { at: [[x, begins], [x + (e - x) * 0.22 + 3 * (hash2(k, 2, 323) - 0.5), 560], [x + (e - x) * 0.55 + 6 * (hash2(k, 3, 323) - 0.5), 624], [e, 706]] as Point[], deep: ROBE_FOLDS[k]! }; }), 0.62, robe, { shade: [[338, 508, 60, 9, -0.3]] });
  return new Set([sleeves, part, robe]);
}

/** A ship's rope, laid of three strands: seen from below it rises over her front. */
function rope(b: Block): void {
  const lay = (line: readonly Bone[]): void => {
    const part = ++b.parts; let far = 0, [ox, oy] = along(line, 0) as [number, number, number];
    for (let t = 0; t <= 1; t += 0.0012) {
      const [x, y, r] = along(line, t) as [number, number, number], [qx, qy] = along(line, Math.min(1, t + 0.02)) as [number, number, number], len = Math.hypot(qx - x, qy - y) || 1, nx = -(qy - y) / len, ny = (qx - x) / len;
      far += Math.hypot(x - ox, y - oy); [ox, oy] = [x, y];
      for (let v = -1; v <= 1; v += 0.07) {
        const twist = (((far + v * r * 0.9) / 8.5) % 1 + 1) % 1, up = v * (nx * -0.6 + ny * -0.7);
        set(b, Math.floor(x + nx * v * r), Math.floor(y + ny * v * r), part, twist < 0.16 ? 0.14 : plane(0.42 + 0.62 * up + 0.5 * Math.sin((twist - 0.16) * 3.7) - 0.24 - (x > 362 ? 0.2 : 0)));
      }
    }
  };
  lay([[279, 517, 6], [294, 510, 6.8], [316, 505, 7.2], [340, 503, 7.4], [364, 505, 7], [381, 510, 6.4], [393, 518, 5.6]]);
  lay([[352, 512, 5.6], [354, 538, 5.4], [349, 566, 5.2], [354, 594, 5]]);
  // it ends in a stopper knot, with a short tuft of strands under it
  for (const [dx, long] of [[-3.4, 9], [0.4, 6], [3.6, 11]] as const) limb(b, [[354 + dx * 0.6, 600, 2.8], [354 + dx, 604 + long, 2.2]], -0.08);
  limb(b, [[348, 597, 5.4], [354, 594, 7.6], [360, 597, 5]], 0.1);
  cut(b, [[346, 600], [353, 596], [357, 588]], 0.16); cut(b, [[352, 603], [359, 599], [364, 594]], 0.16);
  limb(b, [[343, 501, 7.5], [350, 508, 8.6], [358, 504, 7]], 0.12);
  cut(b, [[343, 508], [350, 502], [357, 499]], 0.16); cut(b, [[347, 516], [353, 509], [361, 506]], 0.16);
}

/** The raw boulder from its foot, slab by slab, back to front: its corners, how light it lies, which way it is split. */
const SLABS: readonly { at: readonly Point[]; tone: number }[] = [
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
/** How light the boulder's great masses are at a place; without a hard step where two meet. */
function massAt(x: number, y: number): number {
  let sum = 0, n = 0;
  for (const [dx, dy] of [[0, 0], [-11, 0], [11, 0], [0, -11], [0, 11]] as const) for (let k = SLABS.length - 1; k >= 0; k--) if (inside(SLABS[k]!.at, x + dx, y + dy)) { sum += SLABS[k]!.tone; n++; break; }
  return n ? sum / n : 0.4;
}
/** The raw boulder: its outline and masses from the slabs, its beds, blocks and colours from `pierCrag.ts`. */
function boulder(b: Block): Map<number, number> {
  const part = ++b.parts, inks = new Map<number, number>(), warp = (x: number, y: number, k: number): number => 9 * (noise2(x / 21, y / 21, k) - 0.5) + 3.4 * (noise2(x / 6, y / 6, k + 1) - 0.5);
  for (let y = 575; y < H; y++) for (let x = 84; x < 556; x++) {
    if (y > 906 - 20 * ((x - 325) / 215) ** 2 || !inside(SLABS[0]!.at, x + 0.5 + warp(x, y, 331), y + 0.5 + warp(x, y, 333))) continue;
    const crag = cragAt(x - 320, y - 590, (mx, my) => massAt(mx + 320, my + 590));
    set(b, x, y, part, clamp01(crag.tone));
    if (crag.stone !== 'crag') inks.set(y * W + x, cragInk(crag));
  }
  return inks;
}

/** The row at which the raw stone begins under her robe: lowest in front of her. */
const RIM: readonly Point[] = [[236, 622], [262, 640], [290, 668], [322, 692], [352, 686], [382, 670], [412, 646], [440, 616]];
const rimAt = (x: number): number => { const i = Math.max(1, RIM.findIndex((q) => q[0] >= x)), q = (k: number): number => RIM[Math.max(0, Math.min(RIM.length - 1, k))]![1], a = RIM[i - 1]!, c = RIM[i]!; return bend(q(i - 2), q(i - 1), q(i), q(i + 1), clamp01((x - a[0]) / (c[0] - a[0]))); };

/** Cuts her out of the rock, seen from below. */
function carved(): { b: Block; stone: number; inks: ReadonlyMap<number, number> } {
  const b = blockAt(0, 0, W, H);
  panBelow(b);
  const skin = new Set([armBelow(b, 1, 0), armBelow(b, -1, 0.24)]);
  headBelow(b);
  const cloth = clothes(b);
  rope(b);
  plait(b, [[362, 352, 10], [370, 384, 11], [375, 424, 11.4], [374, 466, 11], [372, 504, 10.6], [377, 548, 9.6], [383, 584, 7], [385, 604, 4]], -0.1, 21);
  plait(b, [[289, 350, 10.6], [290, 382, 11.6], [295, 414, 11.8], [298, 444, 11.4], [299, 470, 11]], 0.02, 21, true);
  const again = blockAt(0, 0, W, H, b.parts), { throat, face, planes } = headBelow(again); b.parts = again.parts; skin.add(throat).add(face); for (const p of again.low) b.low.add(p);
  again.part.forEach((p, i) => { if (p > again.parts - 2) { b.part[i] = p; b.tone[i] = again.tone[i]!; b.iron[i] = 0; } });
  wreathBelow(b);
  chiselled(b, { skin, cloth, face: { part: face, planes } });
  // the pan keeps the sun from the crown of her head
  for (let y = 270; y < 306; y++) for (let x = 284; x < 372; x++) { const i = y * W + x, p = b.part[i]!; if (p && !b.iron[i] && !skin.has(p) && y < 299 - ((x - 322) / 40) ** 2 * 9 + 3 * noise2(x / 5, y / 5, 345)) b.tone[i] = Math.max(0.08, b.tone[i]! * 0.72 - 0.06); }
  const raw = blockAt(0, 0, W, H, b.parts);
  const inks = boulder(raw);
  b.parts = raw.parts;
  for (let i = 0; i < b.part.length; i++) {
    if (!raw.part[i]) continue;
    const x = i % W, y = Math.floor(i / W), turned = b.part[i] ? clamp01((y - rimAt(x)) / 46 + 0.5 + 1.2 * (noise2(x / 7, y / 30, 341) - 0.5)) : 1;
    if (turned >= 0.72) { b.part[i] = raw.part[i]!; b.tone[i] = raw.tone[i]!; } else if (turned > 0.2) b.tone[i] = b.tone[i]! + (raw.tone[i]! - b.tone[i]!) * turned;
  }
  return { b, stone: raw.parts, inks };
}

/** Paints her and her boulder; what lies behind must be there already. */
function paintHer(put: Put): void {
  const { b, stone, inks } = carved();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, own = b.part[i]!;
    if (!own) continue;
    const beside = [x ? b.part[i - 1]! : own, x < W - 1 ? b.part[i + 1]! : own, y ? b.part[i - W]! : own, y < H - 1 ? b.part[i + W]! : own], iron = b.iron[i], ink = iron ? F.iron[0]! : F.crag[0]!;
    if (beside.includes(0) && y < 890) { put(x, y, ink); continue; }
    if (beside.some((p) => p > own && p !== stone && !b.low.has(p)) && own !== stone || (own === stone && beside.some((p) => p && p < own) && noise2(x / 9, y / 9, 342) > 0.5)) { put(x, y, iron ? ink : of(F.crag, own === stone ? 0.1 : 0.17 + 0.16 * noise2(x / 6, y / 6, 344))); continue; }
    const t = b.tone[i]!, ore = own === stone ? inks.get(i) : undefined;
    put(x, y, ore ?? (iron === 2 ? of(F.rust, clamp01(t * 0.9 + 0.12)) : of(iron ? F.iron : F.crag, clamp01(t))));
  }
}

// ---- what lies round her

/** The clouds, back to front, their heads to the right: a place, and the cloud. The great one lies behind her pan. */
const CLOUDS: readonly { at: Flat; spec: CurlSpec }[] = [
  { at: [-60, 742], spec: { length: 230, girth: 9, belly: 0.55, neck: 1, taper: 0.7, bend: 1, wave: 1, phase: 0.5 } },
  { at: [470, 726], spec: { length: 220, girth: 8, belly: 0.5, neck: 1, taper: 0.7, bend: 1, wave: 1, phase: 0.1 } },
  { at: [420, 640], spec: { length: 176, girth: 22, belly: 0.72, neck: 0.9, taper: 0.9, bend: 8, wave: 1, phase: 0.7, head: { size: 26, turns: 1.2 } } },
  { at: [-70, 520], spec: { length: 290, girth: 17, belly: 0.6, neck: 0.8, taper: 0.8, bend: 13, wave: 1, phase: 0.2, head: { size: 21, turns: 1.2 } } },
  { at: [455, 420], spec: { length: 230, girth: 10, belly: 0.5, neck: 1, taper: 0.7, bend: 2, wave: 1, phase: 0.4 } },
  { at: [396, 186], spec: { length: 210, girth: 52, belly: 0.8, neck: 1, taper: 1.2, bend: 9, wave: 1, phase: 0.6, head: { size: 56, turns: 1.6 } } },
  { at: [-50, 262], spec: { length: 210, girth: 11, belly: 0.5, neck: 1, taper: 0.8, bend: 3, wave: 1, phase: 0.8 } },
  { at: [10, 60], spec: { length: 170, girth: 20, belly: 0.7, neck: 0.9, taper: 0.9, bend: 7, wave: 1, phase: 0.3, head: { size: 22, turns: 1.2 } } },
];
function sky(put: Put): void {
  const low = BELOW.horizon;
  for (let y = 0; y <= low; y++) for (let x = 0; x < W; x++) {
    const row = y >> 1;
    put(x, y, of(F.sky, clamp01(0.03 + 0.93 * (y / low) ** 1.25 + 0.12 * (noise2(x / 120 + row * 0.13, row / 5, 76) - 0.5))));
  }
  for (const { at, spec } of CLOUDS) { const { width, height, pixels } = tintedCloud(spec, false, R.cloud); for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) { const c = pixels[j * width + i]!; if (c && at[1] + j < low) put(at[0] + i, at[1] + j, c); } }
}

/** What only shows from this near: hair cracks between two stones are stone, and what grows in the joints has ragged edges and blades. */
function closeBy(pic: Uint8Array, dry: (i: number) => boolean): void {
  const green = new Set(F.bush), was = pic.slice();
  for (let y = BELOW.horizon - 40; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, c = was[i]!;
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
export function paintPierBelow(phase: SkyPhase = 'day'): Bitmap {
  const { horizon } = BELOW, view = belowView(), stage = new Stage(W, H, view), pic = new Uint8Array(W * H), { tris } = buildPier(), shaded = shadeOf([...tris, ...statueShape().tris]);
  stage.lay(tris, openArch);
  closed(stage, horizon);
  const put: Put = (x, y, c) => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < W && py < H) pic[py * W + px] = c; };
  const brush = brushOn({ width: W, height: H, pixels: pic }, SHARED, phase, -0.7), dry = dryOn(stage), water = seaUnder(stage, horizon), frame = { w: W, h: H, horizon };
  sky(put);
  paintSea(brush, pic, water, { ...frame, glint: 90, stands: [], trough: phase === 'day' ? F.deep : F.sea.slice(0, 2) });
  mirrored(pic, tris, view, water, shaded, frame);
  sunken(pic, stage);
  for (let i = 0; i < pic.length; i++) if (dry(i)) pic[i] = tone(stage, i, shaded);
  outline(stage, pic, dry);
  lapped(stage, pic, dry, water, horizon);
  closeBy(pic, dry);
  for (const [x, y, size] of [[128, 168, 13], [164, 188, 9], [520, 128, 10], [96, 432, 7]] as const) gull(put, x, y, size);
  paintHer(put);
  perched(put);
  // the raw rock is roughest, her cloth and hair smoother, her skin and the sky stay even
  const rough = (x: number, y: number): boolean => y > 600 + 60 * noise2(x / 9, y / 16, 343) + (x > 250 && x < 440 ? 60 : 0), skin = (x: number, y: number): boolean => y < 306 || (x > 290 && x < 366 && y < 440);
  grain(pic, W, [F.crag], { seed: 9, strength: 0.18, keep: (i) => !rough(i % W, Math.floor(i / W)) });
  grain(pic, W, [F.crag], { seed: 11, strength: 0.05, keep: (i) => rough(i % W, Math.floor(i / W)) || skin(i % W, Math.floor(i / W)) });
  grain(pic, W, [F.iron, F.rust], { seed: 13, strength: 0.14 });
  return { width: W, height: H, pixels: pic };
}
