import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './plazaInks.ts';

/**
 * The old tree on the knoll as the plaza sees it (`plazaPicture.ts`): the umbrella tree of the 1991 game's shores, thick
 * and slumped. A fat trunk lies over with the wind and forks low into bowed limbs, one of them nearly on the ground;
 * the crown hangs in heavy plates that sag to one side, lit on top, near black under. Fine pixels, the foot at 0, 0.
 */

type Put = (x: number, y: number, c: number) => void;
type Knot = readonly [number, number, number];

/** How wide and how tall the tree is drawn against the numbers below: low and broad, so it stays small beside the houses. */
const BROAD = 0.84, TALL = 0.74;
/** The trunk and its limbs, each told by knots of place and thickness; the first is the trunk. */
const LIMBS: readonly (readonly Knot[])[] = [
  [[-5, 1, 9], [-1, -3, 7.6], [4, -6, 7], [8, -10, 6.4], [10, -14, 5]],
  [[9, -11, 4.4], [4, -16, 3.6], [-4, -17, 3], [-10, -21, 2.4]],
  [[10, -13, 4.2], [11, -19, 3.2], [16, -25, 2.4]],
  [[7, -8, 5], [14, -8, 4.2], [21, -4.5, 3.6], [28, -6, 3], [34, -11, 2.2]],
  [[-4, 0, 3.4], [-9, 2, 2]],
  [[2, -1, 3.6], [6, 2, 2.2]],
];
/** The crown's plates, back to front: middle, half width, height over it and under it. */
const PLATES = [[1, -33, 20, 6, 4], [20, -28, 17, 6, 5], [-14, -23, 14, 6, 5], [35, -16, 13, 6, 5], [9, -26, 21, 6, 4]] as const;

function limb(put: Put, x: number, y: number, knots: readonly Knot[], n: number): void {
  for (let i = 1; i < knots.length; i++) {
    const [ax, ay, aw] = knots[i - 1]!, [bx, by, bw] = knots[i]!, long = Math.hypot(bx - ax, by - ay), nx = (by - ay) / long, ny = -(bx - ax) / long, up = nx * -0.6 + ny * -0.8 > 0 ? 1 : -1;
    for (let s = 0; s <= long * 2; s++) {
      const t = s / (long * 2), half = (aw + (bw - aw) * t) / 2, cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t;
      for (let d = -half; d <= half; d += 0.5) {
        // the light lies along the upper side, a groove or two of the bark runs with the limb
        const lit = (d * up) / half, groove = Math.abs(((lit + 1) * 1.7 + 0.5 * noise2(s / 9, n, 451)) % 1) < 0.24;
        put(Math.round(x + cx + nx * d), Math.round(y + cy + ny * d), lit > 0.5 ? of(F.boards, groove ? 0.5 : 0.8) : lit > -0.1 ? of(F.boards, groove ? 0.12 : 0.36) : of(F.crag, 0.06));
      }
    }
  }
}

function plate(put: Put, x: number, y: number, at: (typeof PLATES)[number], n: number): void {
  const cx = Math.round(at[0] * BROAD), cy = at[1] * TALL, half = Math.round(at[2] * BROAD), over = at[3] * 0.84, under = at[4] * 0.8;
  for (let dx = -half; dx <= half; dx++) {
    const px = cx + dx, body = Math.max(0, 1 - (dx / half) ** 2) ** 0.5, sag = 2.4 * (dx / half) ** 2;
    const top = Math.round(cy + sag - over * body * (0.8 + 0.4 * noise2(px / 4, n, 452))), low = Math.round(cy + sag + under * body * 0.8 + 3.4 * hash2(Math.floor(px / 2), n, 453) * body);
    for (let py = top; py <= low; py++) {
      const v = (py - top) / Math.max(3, low - top), leaf = noise2((px + py * 0.8) / 2.1, py / 1.1, 454 + n) - 0.5, c = 0.86 - 1.15 * v + 0.6 * leaf - 0.1 * (dx / half);
      put(x + px, y + py, c > 0.78 ? of(F.far, 0.34) : of(F.bush, clamp01(c)));
    }
  }
}

/** `land` says where its shade can fall. */
export function paintShoreTree(put: Put, x: number, y: number, land: (x: number, y: number) => boolean): void {
  // the foot's shade on the turf
  for (let dx = -14; dx < 34; dx++) for (let dy = 0; dy < 4; dy++) if (Math.hypot((dx - 8) / 19, (dy - 1) / 2.4) + 0.4 * (noise2(dx / 3, dy, 455) - 0.5) < 0.9 && land(x + dx, y + dy)) put(x + dx, y + dy, of(F.bush, 0.24));
  plate(put, x, y, PLATES[0], 0);
  plate(put, x, y, PLATES[1], 1);
  LIMBS.forEach((q, n) => limb(put, x, y, q.map(([kx, ky, w]) => [kx * BROAD, ky * TALL, w * 0.84] as const), n));
  for (const n of [2, 3, 4] as const) plate(put, x, y, PLATES[n], n);
}
