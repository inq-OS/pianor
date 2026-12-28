import { createBitmap, type Bitmap } from './bitmap';
import { ITEM_SIZE } from './itemArt';
import { C } from './palette';

/** Where the page lies in the picture, and where it was torn, on the fine grid. */
const PAGE = { left: 8, right: 47, top: 5, bottom: 34, torn: 27 } as const;
/** How far the tear goes in and out, row by row. */
const TEAR = [0, 1, 2, 1, 3, 2, 0, -1, 1, 2, 3, 1, 0, 1, -1, 0, 2, 3, 2, 1] as const;
const STAFF = { top: 13, gap: 3 } as const;
/** The heads of the notes, as staff steps down from the top line: the half learned first, and the other one's. */
const NOTES = { left: [[13, 4], [21, 2]], right: [[33, 3], [41, 6]] } as const;

/**
 * A tune in two halves as it lies in the backpack (ft_1_88 rule 8): the page torn down its middle with the student's half on
 * it, or both halves put together, the tear still seen. On the fine grid, the size of an item. AX-3 provisional: a first
 * sketch from shapes; the painter may draw it again.
 */
export function tunePagePicture(whole: boolean): Bitmap {
  const { width, height } = ITEM_SIZE, out = createBitmap(width, height);
  const pen = (x: number, y: number, ink: number) => { out.pixels[y * width + x] = ink; };
  const tear = (y: number) => PAGE.torn + TEAR[(y - PAGE.top) % TEAR.length]!;
  for (let y = PAGE.top; y <= PAGE.bottom; y++) {
    const right = whole ? PAGE.right : tear(y);
    for (let x = PAGE.left; x <= right; x++) {
      const rim = x === PAGE.left || x === right || y === PAGE.top || y === PAGE.bottom;
      const line = (y - STAFF.top) % STAFF.gap === 0 && y >= STAFF.top && y <= STAFF.top + 4 * STAFF.gap && x > PAGE.left + 2 && x < right - 1;
      pen(x, y, rim ? C.ink : whole && x === tear(y) ? C.brownLight : line ? C.brownDark : C.down);
    }
  }
  const note = (x: number, step: number, ink: number) => {
    const y = STAFF.top + Math.round((step * STAFF.gap) / 2);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 1; dx++) pen(x + dx, y + dy, ink);
    for (let up = 2; up <= 8; up++) pen(x + 1, y - up, ink);
  };
  for (const [x, step] of NOTES.left) note(x, step, C.blue);
  if (whole) for (const [x, step] of NOTES.right) note(x, step, C.purple);
  return out;
}
