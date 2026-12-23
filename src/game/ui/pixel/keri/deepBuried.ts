import { clamp01, smoothstep } from '../paint/ease.ts';
import { noise2 } from '../paint/noise.ts';
import { F } from './deepInks.ts';
import { DEEP_H, DEEP_W, type Put } from './deepRock.ts';

/**
 * Something lies under the silt (`deepAbove.ts`): no stone of it shows, only how the silt lies over it, too regular for a
 * sea bed. It is told as a height over the bed; the light from the upper left does the rest, in flat steps of the sand's own run.
 */

/** How high the silt stands at a place on the bed, in fine pixels; `x` to the right and `z` toward the viewer from the thing's middle. */
type Height = (x: number, z: number) => number;
/** What lies there: great broken rings one inside the other, or a sleeping face. */
export type Buried = 'rings' | 'face';

const bump = (d: number, w: number): number => Math.exp(-((d / w) ** 2));

/** Three rings one inside the other, none quite round, each worn through in places and deeper in the silt on one side. */
const rings: Height = (x, z) => {
  const a = Math.atan2(z, x), r = Math.hypot(x, z) * (1 + 0.1 * (noise2(a * 1.6 + 9, 3, 1104) - 0.5)), up = 0.74 - 0.26 * Math.cos(a - 0.5);
  return [[74, 8, 11.5], [46, 7, 9.5], [19, 6, 9]].reduce((sum, [at, wide, tall], k) => sum + tall! * up * bump(r - at!, wide!) * smoothstep(0.16, 0.6, noise2(a * (2.6 - 0.5 * k) + 20 + 7 * k, k, 1105)), 0);
};
/** A face broader than a boat is long, asleep on its back: brow, closed lids, nose, lips, chin. It has no rim: cheeks and brow run out into the silt, the far cheek deepest. */
const face: Height = (x, z) => {
  const c = Math.cos(0.3), s = Math.sin(0.3), a = (x * c + z * s) / 58, b = (z * c - x * s) / 80, r = Math.hypot(a, b * (b > 0 ? 1 : 0.94)) + 0.1 * (noise2(x / 22 + 9, z / 22 + 9, 1106) - 0.5), sunk = 1 - 0.3 * smoothstep(0.1, 0.95, a * 0.8 - b * 0.5);
  if (r > 1.25) return 0;
  const eye = (g: number): number => -12 * bump(Math.hypot((a - g * 0.42) / 0.3, (b + 0.16) / 0.15), 1) + 11 * bump(Math.hypot((a - g * 0.42) / 0.2, (b + 0.15) / 0.075), 1);
  const nose = 13 * bump(a, 0.1 + 0.07 * smoothstep(-0.2, 0.25, b)) * smoothstep(-0.34, 0.2, b) * smoothstep(0.36, 0.22, b), brow = 4.4 * bump(b + 0.36 - 0.1 * a * a, 0.09) * smoothstep(0.85, 0.5, Math.abs(a));
  const lips = 6.4 * bump(b - 0.5 + 0.05 * bump(a, 0.08), 0.05) * bump(a, 0.27) + 6 * bump(b - 0.64, 0.055) * bump(a, 0.22) - 4 * bump(b - 0.57, 0.03) * bump(a, 0.32), chin = 5 * bump(Math.hypot(a / 0.26, (b - 0.86) / 0.13), 1);
  return sunk * (24 * Math.max(0, 1 - (r / 1.2) ** 2) ** 1.05 + (eye(-1) + eye(1) + nose + brow + lips + chin) * smoothstep(1.2, 0.8, r));
};
const SHAPES: Readonly<Record<Buried, Height>> = { rings, face };

/** How much of a bed's depth is seen from up here, and how much of a height. */
const SQUASH = 0.62, RISE = 0.75;
/** Lays the silt over the thing, its middle at `x`, `y`: every pixel keeps the sand's own mark and only moves along its run. */
export function buried(put: Put, out: Uint8Array, x: number, y: number, what: Buried): void {
  const was = out.slice(), run = F.deep, shape = SHAPES[what];
  // the silt has slumped here and there, and it is never quite smooth
  const high = (gx: number, gz: number): number => { const h = shape(gx, gz); return h <= 0 ? 0 : h * (0.84 + 0.3 * noise2(gx / 24 + 9, gz / 24 + 9, 1101)) + 1.3 * Math.min(1, h / 4) * (noise2(gx / 7, gz / 5, 1102) - 0.5); };
  for (let gx = -130; gx <= 130; gx++) {
    let last = -1e9;
    for (let gz = -120; gz <= 120; gz += 0.5) {
      const h = high(gx, gz), px = x + gx, py = Math.round(y + gz * SQUASH - h * RISE);
      // what is turned to the light, and what stands in the shade of something higher to its upper left
      const turn = high(gx + 1.6, gz + 1.8) - high(gx - 1.6, gz - 1.8);
      let cast = 0;
      for (let k = 2; k <= 5; k++) cast = Math.max(cast, high(gx - 3.4 * k, gz - 3 * k) - h - 2.3 * k);
      const step = turn * (turn > 0 ? 1.5 : 1.7) - 3 * Math.min(1.6, cast * 0.5), rough = 1.5 * (noise2((px + py) / 6, py / 2, 1103) - 0.5);
      if (h < 0.15 && Math.abs(step) < 0.4) { last = py; continue; }
      if (px < 0 || px >= DEEP_W || py < 0 || py >= DEEP_H) continue;
      const k = run.indexOf(was[Math.round(y + gz * SQUASH) * DEEP_W + px]!);
      if (k < 0) continue;
      const tone = run[Math.round(clamp01((k + Math.max(-5, Math.min(4, step + rough))) / (run.length - 1)) * (run.length - 1))]!;
      for (let q = py > last && py - last < 8 ? last + 1 : py; q <= py; q++) put(px, q, tone);
      last = Math.max(last, py);
    }
  }
}
