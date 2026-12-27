import { EMBER_RULES } from '../../../core/ember';
import { createBitmap, type Bitmap } from './bitmap';
import { C } from './palette';

/** The ember that goes round the fire (ft_1_87), from nearly out to its brightest: a coal, a hotter heart, sparks over it. AX-3 provisional: a first sketch from shapes; the painter draws the real one (TODO(painter, R2) in ft_1_87). */
const SIZE = { w: 15, h: 15 } as const;

function ember(glow: number): Bitmap {
  const bitmap = createBitmap(SIZE.w, SIZE.h), cx = 7, cy = 10, rx = 3.2 + 0.7 * glow, ry = 2.4 + 0.4 * glow;
  const pen = (x: number, y: number, colour: number) => { if (x >= 0 && y >= 0 && x < SIZE.w && y < SIZE.h) bitmap.pixels[y * SIZE.w + x] = colour; };
  for (let y = 0; y < SIZE.h; y++) for (let x = 0; x < SIZE.w; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2, heart = 0.12 * glow;
    if (d <= 1) pen(x, y, d <= heart * 0.5 ? C.cream : d <= heart ? C.goldLight : d <= 0.35 + 0.1 * glow ? C.red : C.redDark);
  }
  const sparks = [[7, 5], [4, 4], [10, 3], [6, 1], [11, 0]] as const;
  sparks.slice(0, glow).forEach(([x, y]) => pen(x, y, C.goldLight));
  return bitmap;
}

/** By its glow, from 0 (none) to `EMBER_RULES.glow.most`. */
export const EMBER_PICTURES: readonly Bitmap[] = Array.from({ length: EMBER_RULES.glow.most + 1 }, (_, glow) => ember(glow));
