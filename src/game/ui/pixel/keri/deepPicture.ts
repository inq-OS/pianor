import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import type { Bitmap } from '../bitmap.ts';
import { clamp01, smoothstep } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { cup, cups, fan, fingers, fringe, kelp, star, tube } from './deepGrowth.ts';
import { brushed, F, INKS, of } from './deepInks.ts';
import { DEEP_H, DEEP_W, paintSlab, type Point, type Put, type Slab } from './deepRock.ts';
import { anchor, crab, fill, fish, helmeted, line } from './deepThings.ts';
import { sand, shade, shafts, water, type Pool, type Shaft } from './deepWater.ts';

/**
 * Under water at the statue's rock (`shelf/docs/keri/scene-port.md`): one looks down between dark rocks at a pool of light on
 * the bed, where the platform's stair goes on down to a dark mouth in the foot of the boulder. What is worth finding lies in
 * the cavern behind it, never out here. It is for later play; until then the water shows `deepAbove.ts`.
 */

export const deepPalette = (phase: SkyPhase): readonly number[] => INKS.at(phase);
export const deepRuns = (): typeof F => F;

const POOL: Pool = { x: 308, y: 226, wide: 214, high: 134, hollows: [[214, 252, 24, 6], [278, 296, 30, 7], [420, 262, 22, 6], [352, 268, 15, 4], [250, 176, 17, 4], [404, 184, 15, 4], [246, 222, 13, 3]] };
const SHAFTS: readonly Shaft[] = [[300, 26, 1], [350, 13, 0.7], [420, 34, 1], [470, 12, 0.6], [246, 12, 0.6]];
/** The brow keeps the shafts out of the mouth. */
const inMouth = (x: number, y: number): boolean => y > 26 && y < 100 && x > 284 && x < 364;

/** The boulder's foot, farther off: two legs and the brow over the mouth between them. */
const BOULDER: readonly Slab[] = [
  { lit: [[196, -8], [190, 40], [196, 92], [214, 136], [236, 156]], low: [[246, -8], [240, 40], [240, 92], [246, 130], [256, 156]], top: 0.5, shade: 0.2, plane: 0.34, far: 0.3, teal: 0.2 },
  { lit: [[244, -8], [238, 34], [238, 80], [244, 122], [256, 153]], low: [[284, 4], [298, 34], [289, 72], [299, 108], [294, 152]], top: 0.62, shade: 0.24, plane: 0.42, far: 0.24, teal: 0.34 },
  { lit: [[404, 8], [396, 40], [400, 90], [412, 140], [430, 166]], low: [[462, 0], [458, 50], [456, 100], [452, 140], [444, 166]], top: 0.42, shade: 0.17, plane: 0.3, far: 0.3, teal: 0.2 },
  { lit: [[364, 14], [350, 44], [359, 80], [347, 114], [358, 154]], low: [[412, 10], [404, 50], [404, 96], [414, 136], [424, 160]], top: 0.54, shade: 0.2, plane: 0.36, far: 0.26, teal: 0.3 },
];
const BROW: readonly Slab[] = [
  { lit: [[214, -34], [280, -30], [340, -34], [410, -32]], low: [[214, 6], [280, 15], [345, 14], [410, 4]], top: 0.7, shade: 0.4, plane: 0.7, far: 0.2, teal: 0.4 },
  { lit: [[226, 4], [268, 9], [320, 11], [368, 9], [402, 2]], low: [[240, 14], [268, 25], [304, 40], [354, 29], [396, 16]], top: 0.56, shade: 0.14, plane: 0.36, far: 0.2, teal: 0.2, cracks: 1 },
];
/** A rock farther off yet, all but lost in the dark water. */
const FAR_ROCK: Slab = { lit: [[84, 74], [90, 38], [116, 24], [142, 34], [156, 70]], low: [[88, 92], [104, 94], [122, 96], [140, 94], [155, 88]], top: 0.34, shade: 0.12, plane: 0.3, far: 0.5, teal: 0.2, cracks: 2 };
/** The mouth: black, with worn steps going up into it and the last of the light on their edges. */
function mouth(put: Put): void {
  fill(put, [[280, 20], [364, 20], [362, 100], [372, 150], [268, 150], [284, 104]], (x, y) => {
    const u = Math.abs(x - 322) / 42;
    return of(F.deep, brushed(clamp01(0.02 + 0.13 * smoothstep(60, 118, y + 26 * (noise2(x / 24, 1, 955) - 0.5)) * (1 - 0.6 * u)), x / 16, y / 3, 951, 13, 0.7));
  });
  const steps = [[293, 350, 104, 5], [286, 357, 114, 7], [277, 366, 127, 9], [268, 378, 142, 11]] as const;
  steps.forEach(([from, to, y, high], k) => {
    for (let x = from; x <= to; x++) {
      const u = (x - from) / (to - from), sag = 2.4 * Math.sin(Math.PI * u) + 1.6 * (noise2(x / 13, k, 953) - 0.5), edge = 0.2 + 0.095 * k + 0.12 * (noise2(x / 9, k, 954) - 0.5) - 0.12 * Math.abs(u - 0.42);
      for (let j = 0; j < high; j++) { const f = j / high; put(x, y + sag + j, of(F.reef, f < 0.42 ? edge + (f < 0.16 ? -0.06 : 0.07) : f < 0.55 ? edge - 0.05 : clamp01(edge - 0.26))); }
    }
  });
}

/** The stair that comes down from the platform: the left and the right end of each tread's front edge, from the top down. */
const STAIR: readonly (readonly [number, number, number, number])[] = [
  [166, -6, 184, -7], [165, 6, 185, 3], [163, 19, 186, 15], [161, 33, 188, 28], [160, 48, 190, 42], [159, 64, 193, 57], [160, 81, 198, 72], [163, 98, 205, 88], [168, 116, 214, 104], [176, 135, 224, 121], [187, 154, 236, 138], [201, 172, 249, 154],
];
function stair(put: Put, out: Uint8Array): void {
  for (let k = 0; k < STAIR.length; k++) {
    // each tread has settled its own way
    const edge = (n: number): readonly [number, number, number, number] => { const [a, b, c, d] = STAIR[n]!, h = (q: number): number => hash2(n, q, 960) - 0.5; return [a + 5 * h(1), b + 5 * h(2), c + 5 * h(3), d + 5 * h(4)]; };
    const [lx, ly, rx, ry] = edge(k), [px, py, qx, qy] = k ? edge(k - 1) : [lx, ly - 12, rx, ry - 12], high = 4.5 + k * 0.85, light = 0.27 + 0.03 * k, chip = hash2(k, 1, 961), sag = 1 + 2 * hash2(k, 4, 961), mx = lx + (rx - lx) * (0.35 + 0.3 * chip), my = ly + ((ry - ly) * (mx - lx)) / (rx - lx) + sag;
    const front = [[lx, ly], [mx, my], [rx, ry], [rx + 0.5, ry + high], [mx, my + high - 1], [lx + 0.5, ly + high]] as Point[];
    fill(put, [[px, py + high - 1], [qx, qy + high - 1], [rx, ry], [mx, my], [lx, ly]], (x, y) => { const u = (x - lx) / (rx - lx); return of(noise2(x / 9, y / 2, 962) > 0.62 ? F.teal : F.reef, brushed(light + 0.24 - 0.2 * Math.abs(u - 0.5) + 0.05 * (chip - 0.5), x / 14, y / 2.2, 963, 11, 1.2)); });
    // a broken corner here and there
    fill(put, front, (x, y) => { const v = (y - ly - ((ry - ly) * (x - lx)) / (rx - lx)) / high; return of(F.reef,  v < 0.2 ? light + 0.3 : v > 0.8 && noise2(x / 8, k, 959) > 0.28 ? 0.03 : clamp01(light - 0.14 + 0.14 * (noise2(x / 7, y / 1.6, 964) - 0.5))); });
    line(put, [[lx - 0.5, ly], [lx, ly + high]], 0);
    // worn and broken: a corner gone, a bite out of the edge, sand and growth in the angle
    if (chip > 0.42 && k < 11) { const at = chip > 0.7 ? rx - 7 : lx, wide = 5 + 5 * hash2(k, 2, 961), y0 = ly + ((ry - ly) * (at - lx)) / (rx - lx); fill(put, [[at - 1, y0 - 3], [at + wide * 0.6, y0 - 1.5], [at + wide, y0 + 1], [at + wide * 0.5, y0 + high * 0.8], [at, y0 + high]], (x, y) => of(F.reef, 0.1 + 0.16 * noise2(x / 3, y / 3, 966))); }
    if (k % 3 === 1) fringe(put, lx + 8 + 14 * chip, my + 3, 7, 6 + k * 0.7, 967 + k, 0.2);
  }
  shade(out, 226, 184, 30, 5, 0.5);
  // its open side falls away to the bed
  fill(put, [[164, 104], [168, 122], [176, 142], [187, 162], [201, 178], [201, 188], [184, 190], [166, 176], [158, 140]], (x, y) => of(F.reef, brushed(0.16 + 0.1 * smoothstep(120, 180, y), x / 5, y / 14, 965, 13, 1.6)));
}

/** The rocks near the viewer, from the back forward: they frame the pool on both sides. */
const LEFT_BACK: readonly Slab[] = [
  { lit: [[-12, 54], [28, 45], [68, 50], [102, 66], [122, 86]], low: [[-12, 96], [28, 94], [68, 94], [100, 98], [121, 95]], top: 0.62, shade: 0.34, plane: 0.5, teal: 0.24 },
  { lit: [[34, 92], [76, 74], [118, 82], [146, 101], [158, 121]], low: [[40, 124], [80, 124], [118, 126], [144, 130], [157, 129]], top: 0.68, shade: 0.4, plane: 0.56, teal: 0.4 },
];
const LEFT: readonly Slab[] = [
  { lit: [[-12, 192], [50, 196], [104, 192], [138, 180], [158, 166]], low: [[-12, 250], [40, 252], [84, 240], [122, 214], [146, 190]], top: 0.30, shade: 0.1, plane: 0.2, teal: 0.1, cracks: 4 },
  { lit: [[-12, 146], [34, 142], [76, 150], [116, 170], [142, 194]], low: [[-12, 214], [34, 218], [74, 216], [110, 212], [140, 203]], top: 0.50, shade: 0.2, plane: 0.42, teal: 0.5 },
  { lit: [[40, 150], [92, 110], [138, 118], [163, 137], [171, 158]], low: [[44, 158], [90, 182], [134, 184], [160, 176], [170, 167]], top: 0.66, shade: 0.26, plane: 0.46, teal: 0.26 },
  { lit: [[-12, 90], [28, 86], [64, 96], [92, 116], [106, 140]], low: [[-12, 158], [24, 162], [60, 164], [88, 160], [105, 151]], top: 0.62, shade: 0.24, plane: 0.44, teal: 0.34 },
  { lit: [[84, 226], [118, 242], [138, 278], [147, 320], [150, 372]], low: [[56, 240], [84, 266], [104, 300], [112, 336], [114, 372]], top: 0.40, shade: 0.1, plane: 0.3, teal: 0.14, cracks: 2 },
  { lit: [[24, 236], [66, 246], [96, 280], [112, 326], [118, 372]], low: [[-12, 262], [30, 290], [56, 316], [70, 346], [76, 372]], top: 0.34, shade: 0.08, plane: 0.24, teal: 0.2, cracks: 3 },
];
const LEFT_FRONT: readonly Slab[] = [
  { lit: [[-12, 288], [26, 280], [62, 296], [88, 328], [100, 372]], low: [[-12, 372], [10, 372], [30, 372], [50, 374], [66, 376]], top: 0.56, shade: 0.2, plane: 0.3, teal: 0.24 },
];
const RIGHT_BACK: readonly Slab[] = [
  { lit: [[566, 196], [572, 256], [562, 304], [556, 344], [552, 374]], low: [[652, 196], [652, 256], [650, 300], [650, 340], [650, 374]], top: 0.26, shade: 0.06, plane: 0.16, teal: 0.2, cracks: 4 },
  { lit: [[536, 200], [536, 250], [528, 300], [520, 340], [514, 374]], low: [[570, 200], [574, 260], [566, 300], [560, 340], [556, 374]], top: 0.36, shade: 0.1, plane: 0.26, teal: 0.14, cracks: 2 },
  { lit: [[576, 176], [598, 146], [622, 138], [640, 142], [654, 140]], low: [[584, 214], [604, 226], [624, 232], [640, 232], [654, 230]], top: 0.50, shade: 0.22, plane: 0.42, teal: 0.5 },
  { lit: [[526, 206], [540, 170], [564, 152], [592, 160], [612, 184]], low: [[536, 224], [556, 232], [580, 238], [600, 232], [612, 214]], top: 0.60, shade: 0.24, plane: 0.4, teal: 0.24 },
];
const RIGHT: readonly Slab[] = [
  { lit: [[454, 62], [490, 74], [548, 82], [600, 80], [652, 82]], low: [[470, 80], [510, 118], [556, 146], [604, 160], [652, 160]], top: 0.32, shade: 0.1, plane: 0.2, teal: 0.1, cracks: 4 },
  { lit: [[490, 22], [532, -6], [584, -18], [620, -20], [652, -22]], low: [[500, 44], [540, 48], [586, 50], [620, 48], [652, 46]], top: 0.66, shade: 0.36, plane: 0.56, teal: 0.26 },
  { lit: [[500, 72], [540, 50], [586, 38], [624, 40], [652, 34]], low: [[514, 86], [548, 100], [590, 104], [626, 102], [652, 100]], top: 0.70, shade: 0.28, plane: 0.48, teal: 0.42 },
  { lit: [[451, 56], [460, 31], [484, 14], [518, 16], [548, 38]], low: [[458, 68], [480, 78], [508, 80], [534, 72], [549, 52]], top: 0.64, shade: 0.28, plane: 0.5, teal: 0.3 },
];
const RIGHT_FRONT: readonly Slab[] = [
  { lit: [[500, 330], [532, 306], [574, 304], [612, 316], [652, 322]], low: [[510, 372], [540, 378], [580, 380], [610, 380], [652, 380]], top: 0.50, shade: 0.2, plane: 0.34, teal: 0.4 },
  { lit: [[424, 372], [434, 336], [462, 314], [498, 314], [530, 334]], low: [[440, 382], [470, 380], [500, 380], [520, 378], [532, 362]], top: 0.62, shade: 0.24, plane: 0.36, teal: 0.24 },
];

/** The fish that pass in the dark, one of them the wrong way: where, how long, how light. */
const SCHOOL = [[104, 14, 16], [128, 20, 14], [152, 27, 15], [92, 30, 12], [118, 36, 17], [146, 45, 13], [98, 49, 14], [127, 57, 15], [157, 62, 13], [150, 9, 12]] as const;

export interface DeepPicture { bitmap: Bitmap; palette: readonly number[] }

/** The picture; `with` the one who has come down, who is a figure of its own in the game. */
export function paintDeep(phase: SkyPhase, figure = true): DeepPicture {
  const out = new Uint8Array(DEEP_W * DEEP_H), put: Put = (x, y, c) => { const i = Math.round(x), j = Math.round(y); if (i >= 0 && j >= 0 && i < DEEP_W && j < DEEP_H) out[j * DEEP_W + i] = c; };
  const slabs = (all: readonly Slab[], seed: number): void => all.forEach((s, k) => paintSlab(put, s, seed + k));
  water(out, POOL);
  sand(put, POOL, [[392, 238, 26]]);
  for (const [x, tall, k] of [[36, 90, 1], [58, 100, 2], [76, 78, 3], [100, 60, 4]] as const) kelp(put, x, 110, tall, k, 0.16);
  shade(out, 322, 160, 150, 18, 0.62);
  paintSlab(put, FAR_ROCK, 19);
  cups(put, 112, 44, 14, 8, 6, 39, 6, 0.55); fingers(put, 134, 48, 18, 5, 40, 0.1, 0.55);
  mouth(put);
  slabs(BOULDER, 20);
  slabs(BROW, 30);
  stair(put, out);
  const far = out.slice();
  // growth on the boulder, dim with distance
  fringe(put, 262, 8, 17, 14, 41, 0.3); fringe(put, 372, 10, 20, 17, 42, 0.36);
  cups(put, 262, 112, 11, 17, 7, 43, 6.4, 0.34); cups(put, 384, 62, 9, 16, 6, 44, 6, 0.42); cups(put, 336, 5, 20, 5, 6, 45, 6, 0.34);
  star(put, 436, 150, 12, 46, 0.2); star(put, 422, 138, 9, 47, 0.3); paintSlab(put, { lit: [[424, 172], [434, 156], [452, 152], [466, 160], [474, 172]], low: [[430, 180], [440, 184], [452, 185], [464, 182], [473, 178]], top: 0.5, shade: 0.16, plane: 0.36, far: 0.1, cracks: 1 }, 29); cups(put, 452, 162, 13, 6, 5, 48, 6.4, 0.25); fingers(put, 410, 112, 20, 5, 49, 0.1, 0.35);
  fingers(put, 184, 160, 20, 6, 50, -0.2, 0.2); star(put, 192, 176, 9, 51, 0.1);
  for (const [x, y, long] of SCHOOL) fish(put, x, y, long, x === 98 ? -1 : 1, 0.6 + 0.2 * hash2(x, y, 971));
  shafts(out, SHAFTS, 236, inMouth);
  // on the bed
  shade(out, 226, 214, 20, 4, 0.5); crab(put, 224, 207);
  shade(out, 478, 236, 28, 5, 0.5); anchor(put, 466, 232);
  if (figure) {
    shade(out, 396, 243, 20, 4, 0.55);
    // the hose: a dark edge, a lit side, bound at every span
    const hose = (t: number): Point => [366 + 28 * t + 13 * Math.sin(Math.PI * t) - 4 * Math.sin(t * 9) * (1 - t), -2 + 202 * t];
    for (let t = 0; t <= 1; t += 0.002) { const [hx, hy] = hose(t), bound = (t * 30) % 1 < 0.2; for (const [q, c] of [[-1, 0.04], [0, 0.72], [1, 0.42], [2, 0.04]] as const) put(hx + q, hy, of(F.warm, bound ? c * 0.5 : c)); }
    helmeted(put, 388, 242);
  }
  // breath rising from the helmet, and motes drifting in the light
  if (figure) for (let k = 0; k < 13; k++) { const y = 188 - 13.5 * k - 5 * hash2(k, 1, 981), r = 1 + 1.7 * hash2(k, 2, 981) + k * 0.06, x = 400 + 5 * Math.sin(k * 1.3) + 1.2 * k; for (let a = 0; a < 6.3; a += 0.2) put(x + r * Math.cos(a), y + r * Math.sin(a), of(F.deep, a > 3.4 && a < 5.2 ? 1 : 0.62)); if (r > 1.6) put(x - r * 0.4, y - r * 0.4, of(F.deep, 1)); }
  for (let k = 0; k < 90; k++) { const x = 170 + 290 * hash2(k, 1, 982), y = 220 * hash2(k, 2, 982); put(x, y, of(F.deep, 0.42 + 0.4 * hash2(k, 3, 982))); }
  // the near rocks and what grows on them
  slabs(LEFT_BACK, 60);
  tube(put, 10, 74, 44, 7, 61, -0.05); tube(put, 26, 72, 30, 6, 62, 0.14); tube(put, -1, 80, 30, 7, 63, -0.1);
  fingers(put, 40, 100, 46, 9, 64, 0.02); fingers(put, 76, 92, 26, 6, 65, 0.2);
  slabs(LEFT, 70);
  fringe(put, 132, 120, 22, 26, 71); fringe(put, 8, 150, 30, 36, 72);
  cups(put, 82, 128, 26, 13, 8, 73, 11, 0.1); cups(put, 20, 206, 26, 12, 7, 74, 9, 0.3);
  cups(put, 112, 268, 16, 26, 9, 75, 9.5, 0.3); fan(put, 140, 300, 34, -0.35, 76, 0.24);
  slabs(LEFT_FRONT, 80);
  cups(put, 48, 304, 38, 14, 8, 83, 12, 0.24); star(put, 46, 336, 13, 82, 0.34, 0.45); star(put, 72, 352, 11, 84, 0.34); star(put, 16, 342, 32, 81, 0.24);
  slabs(RIGHT_BACK, 90);
  fringe(put, 620, 152, 24, 28, 92); fan(put, 534, 276, 32, Math.PI + 0.3, 93, 0.3); cups(put, 556, 252, 26, 20, 9, 91, 11.5, 0.28);
  star(put, 640, 236, 15, 97, 0.34, 0.45); star(put, 596, 252, 13, 98, 0.36); star(put, 616, 274, 33, 94, 0.2); star(put, 574, 284, 18, 95, 0.3, 0.42); star(put, 638, 304, 21, 96, 0.3);
  slabs(RIGHT, 100);
  for (const [x, y, tall, r, k] of [[602, 18, 30, 8, 1], [570, 30, 24, 7, 2], [634, 34, 50, 10, 3], [616, 56, 34, 8, 4], [590, 70, 20, 6, 5]] as const) { cup(put, x, y - 1, r * 1.2, 107 + k, 0.5); tube(put, x, y, tall, r, 101 + k, 0.1 * (hash2(k, 3, 102) - 0.3), 0.26); }
  cups(put, 496, 44, 24, 13, 7, 103, 10, 0.1); fringe(put, 544, 92, 26, 26, 104); fingers(put, 536, 34, 24, 6, 105, -0.15);
  slabs(RIGHT_FRONT, 110);
  cups(put, 490, 336, 27, 14, 8, 113, 11, 0.2); star(put, 540, 326, 12, 115, 0.24, 0.45); star(put, 626, 332, 17, 114, 0.3); star(put, 604, 350, 20, 116, 0.26, 0.5); star(put, 566, 342, 34, 111, 0.12); fringe(put, 448, 344, 14, 22, 115);
  grain(out, DEEP_W, [F.reef, F.teal, F.pearl, F.violet, F.weed], { seed: 43, strength: 0.2, keep: (i) => far[i] === out[i] && i < 176 * DEEP_W });
  // the water stays calm: far fewer dashes, none in the black
  grain(out, DEEP_W, [{ run: F.deep, dash: 1.6 }], { seed: 44, strength: 0.14, keep: (i) => F.deep.indexOf(out[i]!) < 3 });
  return { bitmap: { width: DEEP_W, height: DEEP_H, pixels: out }, palette: deepPalette(phase) };
}
