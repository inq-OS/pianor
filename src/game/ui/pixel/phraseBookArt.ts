import { createBitmap, type Bitmap } from './bitmap';
import { ITEM_SIZE } from './itemArt';
import { C } from './palette';

/**
 * The phrase book in the backpack (ft_1_22.AC13, the sketch the maintainer chose): a closed brown book, its cream page
 * edges showing, a pair of notes on the cover, the first violet and the second blue as the book draws its pairs. On the
 * fine grid, the size of an item (`ITEM_SIZE`). AX-3 provisional: a first sketch from shapes; the painter may draw it again.
 */
export function phraseBookPicture(): Bitmap {
  const { width, height } = ITEM_SIZE;
  const out = createBitmap(width, height);
  const pen = (x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < width && y < height) out.pixels[y * width + x] = c;
  };
  const box = (x0: number, y0: number, x1: number, y1: number, c: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pen(x, y, c);
  };
  // the pages' edge under and right of the cover, then the cover with its rim and spine
  box(17, 6, 41, 35, C.ink);
  box(18, 7, 40, 34, C.down);
  for (let y = 9; y < 34; y += 3) box(19, y, 40, y, C.downShade);
  box(14, 3, 38, 32, C.ink);
  box(15, 4, 37, 31, C.brown);
  box(15, 4, 17, 31, C.brownDark);
  box(18, 4, 37, 4, C.brownLight);
  // two notes on the cover: the question's violet, the answer's blue
  const note = (x: number, y: number, c: number) => {
    box(x, y, x + 3, y + 2, c);
    box(x + 3, y - 8, x + 3, y, c);
  };
  note(21, 20, C.purple);
  note(29, 17, C.blue);
  return out;
}

/**
 * The home mark (d362, the maintainer's card: over the answer's last note): a small house over the note where a question's
 * answer lands home, shown in the phrase book on question-and-answer pairs only. 9 x 9 art pixels. AX-3 provisional: a
 * first sketch from shapes. TODO(painter) in ft_1_22.
 */
export function homeMark(): Bitmap {
  const width = 9, height = 9;
  const out = createBitmap(width, height);
  const pen = (x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < width && y < height) out.pixels[y * width + x] = c;
  };
  // the roof: a red triangle on an ink line
  for (let y = 0; y < 4; y++) for (let x = 4 - y; x <= 4 + y; x++) pen(x, y, y === 3 || x === 4 - y || x === 4 + y ? C.ink : C.red);
  // the walls with a door
  for (let y = 4; y < 9; y++) for (let x = 1; x < 8; x++) pen(x, y, x === 1 || x === 7 || y === 8 ? C.ink : C.gold);
  for (let y = 6; y < 9; y++) pen(4, y, C.ink);
  return out;
}
