import { clamp01 } from '../../paint/ease.ts';
import { hash2, noise2 } from '../../paint/noise.ts';

/** What a scene says of its own sky; how it is painted is the same everywhere. */
export interface SkyGround {
  width: number;
  /** The row the sky starts at (0 when left out: the picture's top) and the horizon's row. */
  top?: number;
  horizon: number;
  /** The last row of a column when the land bows down under the horizon: the sky goes on down in its palest tone. */
  foot?(x: number): number;
  /** What a low sun adds to the tone where it stands, `down` the sky's 0 at its top to 1 at the horizon; nothing by day or at night. */
  warm?(x: number, down: number): number;
}

/**
 * The one sky over Keri: deep overhead and pale over the sea, in long level strokes two rows high, soft and wide as if
 * drawn with the side of a brush. The hut on the docks was painted with it first; every scene and the room's windows use it, so a
 * place never has a sky of its own. `run` is the hour's whole run of the sky (`fine.sky`); the stars, the moon
 * and the clouds go over it.
 */
export function paintSky(put: (x: number, y: number, colour: number) => void, run: readonly number[], { width, top = 0, horizon, foot, warm }: SkyGround): void {
  for (let x = 0; x < width; x++) for (let y = top, last = foot?.(x) ?? horizon; y <= last; y++) {
    const down = Math.min(1, (y - top) / (horizon - top)), row = y >> 1, len = 26 * (0.6 + 0.9 * hash2(row, 5, 97));
    const stroke = hash2(row * 131 + 5, Math.floor(x / len + 9 * hash2(row, 5, 98)), 96) - 0.5;
    const t = Math.pow(down, 1.2) * 0.94 + 0.16 * (noise2(x / 90 + row * 0.13, row / 3.5, 76) - 0.5) + 0.045 * stroke + (warm?.(x, down) ?? 0);
    put(x, y, run[Math.round(clamp01(t) * (run.length - 1))]!);
  }
}
