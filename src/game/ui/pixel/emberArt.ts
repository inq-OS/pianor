import { EMBER_RULES } from '../../../core/ember';
import { createBitmap, type Bitmap } from './bitmap';
import { C } from './palette';

/**
 * The ember that goes round the fire (ft_1_87), painted once for each glow: a rough coal, light from its cracks; the more
 * it glows, the more of it is alight and the higher the flame on it, up to a coal white in its middle.
 */

/** The coal, 13 across: how hot each place of it is, from 1 (the crust, alight last) to 5 (its heart, never out); a dot is nothing. */
const COAL = [
  '....112211...',
  '..11243321...',
  '.1224543211..',
  '113455432421.',
  '124355445321.',
  '1123443534211',
  '.112234443211',
  '..1112232211.',
  '....11111....',
] as const;
/** The flame on it by its glow, from 2 up, over the coal's top row: outer flame, inner, heart. */
const FLAMES: Readonly<Record<number, readonly string[]>> = {
  2: ['......o......', '.....oo......'],
  3: ['......o......', '.....oo......', '.....oio.....'],
  4: ['.......o.....', '......oo.....', '...o..oio....', '...oo.oiio...', '....oioiio...'],
  5: ['......o......', '......oo.....', '...o.ooio....', '...ooiiio.o..', '...oihhiooo..', '...oihhhiio..'],
};
const FLAME_INK: Readonly<Record<string, number>> = { o: C.orange, i: C.gold, h: C.cream };
/** How much hotter than its place a glow makes the coal. */
const HOTTER = [-4, -3, -1, 0, 0, 1] as const;
/** From dead crust to white heat. */
const HEAT = [C.umberDeep, C.redDark, C.red, C.orange, C.gold, C.goldLight, C.cream] as const;
/** The sparks, one more at each glow from 1 on. */
const SPARKS = [[11, 4], [2, 3], [9, 2], [4, 1], [12, 0]] as const;
const SIZE = { w: 15, h: 15 } as const;

function ember(glow: number): Bitmap {
  const bitmap = createBitmap(SIZE.w, SIZE.h), top = SIZE.h - COAL.length, flame = FLAMES[glow] ?? [];
  const pen = (x: number, y: number, colour: number) => { bitmap.pixels[y * SIZE.w + x] = colour; };
  COAL.forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.') pen(i + 1, top + j, HEAT[Math.max(0, Math.min(HEAT.length - 1, Number(c) + HOTTER[glow]!))]!);
  }));
  // a coal nearly out has ash along its upper edge
  if (glow < 2) for (let x = 2; x < 12; x++) { const y = [...Array(SIZE.h).keys()].find((row) => bitmap.pixels[row * SIZE.w + x]); if (y !== undefined) pen(x, y, x < 8 ? C.silver : C.silverDark); }
  flame.forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.') pen(i + 1, top - flame.length + j + 1, FLAME_INK[c]!);
  }));
  for (const [x, y] of SPARKS.slice(0, glow)) if (!bitmap.pixels[y * SIZE.w + x]) pen(x, y, C.goldLight);
  return bitmap;
}

/** By its glow, from 0 (none) to `EMBER_RULES.glow.most`. */
export const EMBER_PICTURES: readonly Bitmap[] = Array.from({ length: EMBER_RULES.glow.most + 1 }, (_, glow) => ember(glow));
