import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { grain } from '../paint/grain.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { flower, heap, plait, splinters } from './deepCarved.ts';
import { cup, cups, fan, fingers, fringe, kelp, star, tube } from './deepGrowth.ts';
import { F, of } from './deepInks.ts';
import { deepPalette, type DeepPicture } from './deepPicture.ts';
import { DEEP_H, DEEP_W, paintSlab, type Put, type Slab } from './deepRock.ts';
import { fish } from './deepThings.ts';
import { sand, shade, shafts, water, type Pool, type Shaft } from './deepWater.ts';

/**
 * Down into the water beside the statue (`shelf/docs/keri/scene-port.md`), seen from the top between the rocks: nothing but sand
 * in a pool of light, and one thing in it that is no rock. Where the boulder goes down it is too dark to see anything.
 */

const POOL: Pool = { x: 318, y: 200, wide: 214, high: 142, hollows: [[290, 262, 34, 7], [372, 240, 22, 5], [262, 188, 16, 4], [330, 282, 20, 6], [386, 164, 18, 4], [238, 214, 26, 7], [262, 286, 30, 8], [404, 262, 26, 7], [428, 178, 20, 5], [350, 296, 18, 5], [236, 160, 18, 5]] };
const SHAFTS: readonly Shaft[] = [[352, 30, 1], [402, 14, 0.7], [452, 32, 0.9], [300, 12, 0.6]];

/** The boulder's foot, far down at the back, and the black under it. */
const BOULDER: readonly Slab[] = [
  { lit: [[226, -20], [232, 16], [244, 44], [262, 62]], low: [[282, -20], [284, 20], [288, 48], [290, 68]], top: 0.38, shade: 0.14, plane: 0.4, far: 0.4, teal: 0.2 },
  { lit: [[410, -20], [404, 4], [402, 20], [408, 32]], low: [[470, -20], [462, 8], [450, 24], [430, 34]], top: 0.24, shade: 0.09, plane: 0.36, far: 0.6, teal: 0.2 },
  { lit: [[272, -28], [310, -26], [350, -28], [420, -26]], low: [[266, 56], [304, 62], [350, 40], [414, 22]], top: 0.42, shade: 0.12, plane: 0.5, far: 0.35, teal: 0.24 },
];
/** The platform's stair going down behind the near rock, lost before it reaches the bed. */
const STAIR: readonly (readonly [number, number, number, number])[] = [[178, -4, 214, -12], [181, 8, 219, -1], [185, 21, 224, 11], [190, 35, 231, 23]];

const LEFT_BACK: readonly Slab[] = [
  { lit: [[-12, 34], [26, 26], [70, 34], [106, 54], [128, 78]], low: [[-12, 88], [26, 90], [68, 90], [104, 92], [127, 88]], top: 0.54, shade: 0.28, plane: 0.5, teal: 0.24 },
];
const LEFT: readonly Slab[] = [
  { lit: [[-12, 214], [50, 222], [102, 214], [136, 196], [152, 178]], low: [[-12, 272], [40, 276], [82, 262], [116, 236], [144, 202]], top: 0.3, shade: 0.09, plane: 0.2, teal: 0.1, cracks: 4 },
  { lit: [[-12, 152], [38, 154], [84, 166], [122, 184], [142, 202]], low: [[-12, 238], [34, 242], [76, 238], [110, 228], [140, 212]], top: 0.52, shade: 0.18, plane: 0.4, teal: 0.5 },
  { lit: [[22, 126], [82, 92], [128, 104], [153, 130], [163, 162]], low: [[26, 150], [84, 180], [126, 190], [152, 184], [162, 172]], top: 0.62, shade: 0.24, plane: 0.5, teal: 0.26 },
  { lit: [[-12, 72], [26, 66], [66, 76], [94, 98], [108, 126]], low: [[-12, 164], [22, 168], [60, 166], [90, 158], [107, 140]], top: 0.58, shade: 0.24, plane: 0.52, teal: 0.36 },
  { lit: [[72, 250], [106, 262], [124, 292], [132, 328], [134, 372]], low: [[40, 258], [68, 286], [86, 316], [92, 344], [94, 372]], top: 0.38, shade: 0.09, plane: 0.3, teal: 0.14, cracks: 2 },
];
const LEFT_FRONT: readonly Slab[] = [
  { lit: [[-12, 270], [30, 266], [70, 288], [98, 324], [110, 372]], low: [[-12, 372], [12, 374], [34, 374], [56, 376], [74, 378]], top: 0.56, shade: 0.16, plane: 0.3, teal: 0.3 },
];
const RIGHT_BACK: readonly Slab[] = [
  { lit: [[556, 200], [558, 276], [548, 316], [540, 374]], low: [[652, 200], [652, 280], [652, 320], [652, 374]], top: 0.28, shade: 0.06, plane: 0.18, teal: 0.2, cracks: 4 },
  { lit: [[544, 226], [552, 188], [578, 164], [612, 162], [652, 168]], low: [[554, 246], [576, 258], [600, 264], [626, 262], [652, 258]], top: 0.54, shade: 0.2, plane: 0.42, teal: 0.3 },
];
const RIGHT: readonly Slab[] = [
  { lit: [[480, 84], [516, 96], [564, 104], [610, 100], [652, 102]], low: [[496, 102], [532, 142], [574, 170], [614, 182], [652, 182]], top: 0.3, shade: 0.09, plane: 0.2, teal: 0.1, cracks: 4 },
  { lit: [[470, 28], [510, -6], [560, -20], [606, -22], [652, -22]], low: [[482, 50], [520, 58], [566, 58], [610, 54], [652, 50]], top: 0.54, shade: 0.28, plane: 0.56, teal: 0.26 },
  { lit: [[540, 82], [572, 50], [610, 38], [634, 40], [652, 36]], low: [[550, 108], [580, 118], [612, 120], [636, 118], [652, 116]], top: 0.60, shade: 0.24, plane: 0.5, teal: 0.42 },
  { lit: [[469, 76], [480, 46], [506, 30], [540, 34], [568, 60]], low: [[478, 90], [502, 102], [530, 106], [554, 98], [569, 76]], top: 0.60, shade: 0.24, plane: 0.52, teal: 0.3 },
];
const RIGHT_FRONT: readonly Slab[] = [
  { lit: [[486, 372], [498, 336], [530, 314], [572, 314], [606, 332]], low: [[500, 384], [534, 382], [566, 382], [592, 380], [608, 362]], top: 0.56, shade: 0.2, plane: 0.36, teal: 0.24 },
];

/** What of the statue lies there: her plait's missing end with its tip up, the same with its break up, or a flower of her wreath. */
export type Hint = 'tip' | 'break' | 'flower';
function lying(put: Put, out: Uint8Array, hint: Hint): void {
  shade(out, 338, 211, 34, 6, 0.42);
  if (hint === 'flower') { flower(put, 316, 188, 33, 1061); heap(put, 316, 212, 44, 10, 4); splinters(put, [[348, 222, 6], [360, 217, 3.4], [280, 222, 4], [270, 218, 2.2], [336, 228, 2.6]]); return; }
  if (hint === 'tip') plait(put, [[304, 216], [303, 195], [307, 174], [316, 155], [330, 138]], (t) => 14.5 - 8.3 * t ** 1.2, 'tip', 1071);
  else plait(put, [[320, 216], [314, 192], [307, 168], [304, 146]], (t) => 12 + 4 * t, 'break', 1081);
  heap(put, 306, 215, 42, 14, 5);
  splinters(put, [[338, 221, 6.5], [349, 216, 3.4], [327, 227, 3], [280, 222, 4], [271, 218, 2.2], [357, 224, 2]]);
}

export function paintAbove(phase: SkyPhase, hint: Hint = 'tip'): DeepPicture {
  const out = new Uint8Array(DEEP_W * DEEP_H), put: Put = (x, y, c) => { const i = Math.round(x), j = Math.round(y); if (i >= 0 && j >= 0 && i < DEEP_W && j < DEEP_H) out[j * DEEP_W + i] = c; };
  const slabs = (all: readonly Slab[], seed: number): void => all.forEach((s, k) => paintSlab(put, s, seed + k));
  water(out, POOL);
  sand(put, POOL, [[316, 210, 74]]);
  for (const [x, tall, k] of [[112, 62, 1], [96, 78, 2], [122, 40, 3]] as const) kelp(put, x, 74, tall, k, 0.13);
  STAIR.forEach(([lx, ly, rx, ry], k) => {
    const light = 0.27 - 0.05 * k, high = 8 - k * 0.5;
    for (let x = lx + 5 * hash2(k, 1, 1090); x <= rx - 12 * k * hash2(k, 2, 1090); x++) { const y = ly + ((ry - ly) * (x - lx)) / (rx - lx) + noise2(x / 6, k, 1091) * 3; if (k > 1 && noise2(x / 5, k, 1089) < 0.16 * k) continue; for (let j = -6; j < high; j++) put(x, y + j, of(F.reef, j < 0 ? light + 0.06 : j < 1 ? light + 0.14 : light * 0.4)); }
  });
  shade(out, 350, 76, 150, 34, 0.92);
  slabs(BOULDER, 120);
  fringe(put, 300, 44, 18, 13, 121, 0.45); fringe(put, 372, 30, 16, 12, 122, 0.55); cups(put, 262, 46, 11, 9, 5, 123, 6, 0.45); star(put, 330, 50, 9, 124, 0.5);
  const far = out.slice();
  shafts(out, SHAFTS, 250, (x, y) => y < 104 && F.deep.indexOf(out[y * DEEP_W + x]!) < 2);
  // breath comes up out of the dark under the boulder, though nobody is there
  for (let k = 0; k < 11; k++) { const y = 74 - 7.4 * k, r = 1 + 1.5 * hash2(k, 2, 1092) + 0.08 * k, x = 384 + 4 * Math.sin(k * 1.4) - 0.7 * k; for (let a = 0.4; a < 6.7; a += 0.2) if (r > 1.6 || Math.round(a * 5) % 8 > 1) put(x + r * Math.cos(a), y + r * Math.sin(a), of(F.deep, a > 3.4 && a < 5.2 ? 0.86 : 0.42)); }
  lying(put, out, hint);
  // a loose school drifts by; one small fish has stopped, nose to nose with it
  for (const [x, y, long, g] of [[392, 118, 13, -1], [408, 126, 16, -1], [421, 116, 11, -1], [402, 139, 10, -1], [427, 134, 14, -1], [441, 125, 12, -1], [418, 148, 12, -1], [446, 146, 9, -1], [284, 168, 13, 1]] as const) {
    shade(out, x - g * 4 + 9, y + 26, 6, 1, 0.2);
    fish(put, x, y, long, g, 0.36 + 0.12 * hash2(x, y, 1094));
  }
  for (let k = 0; k < 80; k++) { const x = 180 + 290 * hash2(k, 1, 1093), y = 250 * hash2(k, 2, 1093); put(x, y, of(F.deep, 0.46 + 0.46 * hash2(k, 3, 1093))); }
  // the near rocks and what grows on them
  slabs(LEFT_BACK, 130);
  tube(put, 14, 62, 50, 9, 131, -0.05); tube(put, 36, 56, 28, 7, 132, 0.14); tube(put, -2, 70, 34, 8, 133, -0.1); fingers(put, 74, 72, 40, 8, 135, 0.08);
  slabs(LEFT, 140);
  fringe(put, 126, 106, 22, 26, 141); fringe(put, 10, 156, 34, 38, 142);
  cups(put, 60, 112, 28, 14, 8, 143, 11, 0.1); fingers(put, 104, 122, 24, 6, 144, 0.1); cups(put, 28, 226, 30, 12, 7, 145, 9, 0.35);
  fan(put, 128, 300, 38, -0.4, 146, 0.24); cups(put, 98, 284, 15, 22, 7, 147, 9.5, 0.34);
  slabs(LEFT_FRONT, 150);
  cups(put, 60, 300, 26, 13, 6, 151, 12, 0.26); star(put, 60, 344, 15, 152, 0.34, 0.45); star(put, 86, 356, 11, 153, 0.34); star(put, 22, 324, 35, 154, 0.22);
  slabs(RIGHT_BACK, 160);
  fringe(put, 624, 172, 24, 28, 161); fan(put, 552, 292, 34, Math.PI + 0.3, 162, 0.28); cups(put, 578, 276, 24, 20, 8, 163, 11.5, 0.3);
  star(put, 640, 268, 16, 164, 0.34, 0.45); star(put, 620, 296, 32, 165, 0.2); star(put, 582, 308, 14, 166, 0.34);
  slabs(RIGHT, 170);
  for (const [x, y, tall, r, k] of [[600, 22, 30, 8, 1], [632, 36, 46, 10, 2], [616, 70, 30, 8, 3]] as const) { cup(put, x, y - 1, r * 1.2, 171 + k, 0.5); tube(put, x, y, tall, r, 174 + k, 0.1 * (hash2(k, 3, 102) - 0.3), 0.28); }
  cups(put, 514, 66, 25, 14, 7, 178, 10.5, 0.12); fringe(put, 566, 108, 26, 26, 179); fingers(put, 548, 50, 24, 6, 180, -0.15);
  slabs(RIGHT_FRONT, 190);
  cups(put, 536, 336, 24, 12, 6, 191, 11, 0.2); star(put, 604, 346, 30, 192, 0.16); star(put, 636, 330, 15, 193, 0.3, 0.5); fringe(put, 508, 346, 14, 20, 194);
  grain(out, DEEP_W, [F.reef, F.teal, F.pearl, F.violet, F.weed, F.carved], { seed: 45, strength: 0.18, keep: (i) => far[i] === out[i] && i < 100 * DEEP_W });
  grain(out, DEEP_W, [{ run: F.deep, dash: 1.6 }], { seed: 46, strength: 0.15, keep: (i) => F.deep.indexOf(out[i]!) < 3 });
  return { bitmap: { width: DEEP_W, height: DEEP_H, pixels: out }, palette: deepPalette(phase) };
}
