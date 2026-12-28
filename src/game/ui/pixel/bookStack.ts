import { createBitmap, type Bitmap } from './bitmap';
import { C } from './palette';

/**
 * The old teaching books in a stack by the room's door (ft_1_59 rule 8), spines to the viewer. AX-3 provisional: a first sketch
 * from shapes; the painter paints the real stack into the room (the TODO in ft_1_59). In fine pixels.
 */
const BOOK_H = 16;
const WIDTH = 132;
/** From the top one down: where the book lies, how long it is, and its cloth, dark, mid and light. */
const STACK = [
  { x: 8, w: 110, cloth: [C.redDark, C.red, C.redLight] },
  { x: 0, w: 124, cloth: [C.leafDark, C.leaf, C.leafLight] },
  { x: 10, w: 118, cloth: [C.blueDark, C.blue, C.blueLight] },
  { x: 2, w: 130, cloth: [C.brownDark, C.brown, C.brownLight] },
] as const;

/** The stack; `lit`: the top book, which a press opens, stands out under the pointer. */
export function bookStack(lit = false): Bitmap {
  const out = createBitmap(WIDTH, STACK.length * BOOK_H);
  STACK.forEach(({ x: left, w, cloth: [dark, mid, light] }, i) => {
    const pages = left + w - 14, top = i * BOOK_H, bright = lit && i === 0;
    for (let y = 0; y < BOOK_H; y++) for (let x = left; x < left + w; x++) {
      const edge = y === 0 || y === BOOK_H - 1 || x === left || x === left + w - 1;
      const band = [6, 9, w - 26, w - 23].includes(x - left);
      const label = x > left + 36 && x < left + w - 42 && y > 3 && y < BOOK_H - 4;
      const written = label && y === 8 && x > left + 42 && x < left + w - 48 && x % 3 !== 0;
      const colour = edge ? (bright ? C.goldLight : C.ink)
        : x > pages && y > 1 && y < BOOK_H - 2 ? (y % 2 === 0 ? C.buff : C.buffDark)
        : written ? C.goldLight : label ? C.umberDeep : band ? C.gold
        : y < 3 ? light : y > BOOK_H - 5 ? dark : mid;
      out.pixels[(top + y) * WIDTH + x] = colour;
    }
  });
  return out;
}
