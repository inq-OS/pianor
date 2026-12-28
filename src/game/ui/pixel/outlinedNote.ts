import { createBitmap, type Bitmap } from './bitmap';
import { C } from './palette';

/** A quaver, five by seven. */
const QUAVER = ['..##.', '..#.#', '..#..', '..#..', '.##..', '###..', '.#...'] as const;

/** A quaver in `colour` with an ink line one pixel round it, readable over any picture (as the spoken lines). */
export function outlinedNote(colour: number): Bitmap {
  const w = QUAVER[0].length + 2, h = QUAVER.length + 2;
  const out = createBitmap(w, h);
  const on = (x: number, y: number) => x >= 0 && y >= 0 && y < QUAVER.length && x < QUAVER[0].length && QUAVER[y]![x] === '#';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (on(x - 1, y - 1)) out.pixels[y * w + x] = colour;
      else if ([-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => on(x - 1 + dx, y - 1 + dy)))) out.pixels[y * w + x] = C.ink;
    }
  }
  return out;
}
