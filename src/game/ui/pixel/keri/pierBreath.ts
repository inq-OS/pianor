import { hash2 } from '../paint/noise.ts';

/** Where the breath comes up in the look down from the rocks, and the box it keeps to (fine pixels). */
export const BREATH = { x: 566, y: 176, w: 52, h: 176 } as const;
const FROM = 344, RISE = 160, ALL = 11, SLOW = 11500;

/**
 * A breath of bubbles that comes up out of the dark at `time`, told in the picture's pixels with how light each is (0 to 1):
 * wider apart and larger the nearer they are to the air. Now and then the dark holds its breath.
 */
export function breath(put: (x: number, y: number, light: number) => void, time: number): void {
  for (let k = 0; k < ALL; k++) {
    const at = time / SLOW + (k + 0.4 * hash2(k, 1, 883)) / (ALL * 1.5), turn = Math.floor(at), u = at - turn;
    // every third breath stays out
    if (turn % 3 === 1) continue;
    const y = FROM - RISE * u ** 1.25, x = 592 + 9 * Math.sin(k * 1.4 + u * 7) + 5 * (hash2(k, turn, 884) - 0.5), r = 1 + 3.2 * u * (0.5 + 0.6 * hash2(k, 3, 883)), fade = u > 0.94 ? (1 - u) / 0.06 : 1;
    for (let a = 0; a < 6.3; a += 0.15) if (fade > 0.5 || a > 3) put(Math.round(x + r * Math.cos(a)), Math.round(y + r * Math.sin(a)), a > 3.3 && a < 5.3 ? 0.95 : 0.4 + 0.3 * u);
    if (r > 2) put(Math.round(x - r * 0.4), Math.round(y - r * 0.4), 1);
  }
}
