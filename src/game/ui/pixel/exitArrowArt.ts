/**
 * The arrow that shows a way out of a scene (ft_1_24.AC9): white with an ink outline, like a pointer, so it reads on sky,
 * grass and sea alike. Two shapes are drawn (straight and slanting) and turned for the eight ways. Original art, a plain
 * arrow made from its shape (docs/assets.md).
 */
import type { ExitWay } from '../../../core/scene/scene';
import { createBitmap, flipX, flipY, type Bitmap } from './bitmap';
import { C } from './palette';

/** The straight arrow's inside (pointing right), before its outline: a shaft three cells thick and a head five cells long. */
const STRAIGHT = { w: 11, h: 9, inside: (x: number, y: number) => (x <= 5 ? y >= 3 && y <= 5 : Math.abs(y - 4) <= 10 - x) };
/** The slanting arrow's inside (pointing down and right): a shaft along the diagonal and a head filling the far corner. */
const SLANT = { w: 10, h: 10, inside: (x: number, y: number) => x + y >= 12 || (Math.abs(x - y) <= 1 && x + y < 12) };

/** A shape filled white with a one-cell ink outline round it. */
function outlined(shape: { w: number; h: number; inside: (x: number, y: number) => boolean }): Bitmap {
  const b = createBitmap(shape.w + 2, shape.h + 2);
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < shape.w && y < shape.h && shape.inside(x, y);
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      const sx = x - 1, sy = y - 1;
      if (filled(sx, sy)) b.pixels[y * b.width + x] = C.white;
      else if ([-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => filled(sx + dx, sy + dy)))) b.pixels[y * b.width + x] = C.ink;
    }
  }
  return b;
}

/** The picture turned a quarter: rows become columns (right becomes down, down-right stays). */
function transpose(source: Bitmap): Bitmap {
  const out = createBitmap(source.height, source.width);
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) out.pixels[x * out.width + y] = source.pixels[y * source.width + x]!;
  }
  return out;
}

const RIGHT = outlined(STRAIGHT);
const DOWN = transpose(RIGHT);
const DOWN_RIGHT = outlined(SLANT);

/** The arrow for each way an exit can point. */
export const EXIT_ARROWS: Readonly<Record<ExitWay, Bitmap>> = {
  right: RIGHT,
  left: flipX(RIGHT),
  down: DOWN,
  up: flipY(DOWN),
  'down-right': DOWN_RIGHT,
  'down-left': flipX(DOWN_RIGHT),
  'up-right': flipY(DOWN_RIGHT),
  'up-left': flipX(flipY(DOWN_RIGHT)),
};

/** Two joined eighth notes in the arrows' look: something here is played (ft_1_84 rule 8). TODO(painter) in ft_1_84. */
export const PLAY_SIGN: Bitmap = outlined({ w: 9, h: 10, inside: (x, y) => (y <= 1 && x >= 2) || (y <= 8 && (x === 2 || x === 8)) || (y >= 7 && y <= 9 && ((x >= 0 && x <= 2) || (x >= 6 && x <= 8))) });
