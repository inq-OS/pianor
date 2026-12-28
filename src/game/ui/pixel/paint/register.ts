import { createBitmap, type Bitmap } from '../bitmap';
import { C } from '../palette';

/**
 * What is ruled and inked on the teacher's plain pages (d145): the faint blue-grey table rules, the red ring round the
 * chosen player's name and the coloured dot of a piece's status, on the fine grid. Pure: imports neither Phaser nor the DOM.
 */

/** The ruling's own colours: place 0 is never painted, then the blue-grey rule. */
export const RULING_PALETTE: readonly number[] = [0x000000, 0x8c9aa8];
const RULE = 1;

export interface Ruling {
  /** The rows ruled across both pages, each a y in fine pixels. */
  readonly rows: readonly number[];
  /** Where the rows start and end, and the gutter they leave bare. */
  readonly from: number;
  readonly to: number;
  readonly gutter: readonly [number, number];
  /** The column rules' x; they run from `top` to `bottom`. */
  readonly columns: readonly number[];
  readonly top: number;
  readonly bottom: number;
}

/** The ruling over a page `width` by `height` fine pixels: plain straight table rules, the gap between the columns left bare. */
export function paintRuling(width: number, height: number, ruling: Ruling): Bitmap {
  const out = createBitmap(width, height);
  const put = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < width && y < height) out.pixels[y * width + x] = RULE;
  };
  const [g0, g1] = ruling.gutter;
  for (const y of ruling.rows) for (let x = ruling.from; x <= ruling.to; x++) if (x < g0 || x > g1) put(x, y);
  for (const x of ruling.columns) for (let y = ruling.top; y <= ruling.bottom; y++) put(x, y);
  return out;
}

/** A dot of `colour` with a rim of ink, `size` fine pixels across: a piece's status in the register (d139), or its medal. */
export function inkDot(colour: number, size = 11, ticked = false): Bitmap {
  const out = createBitmap(size, size);
  const c = (size - 1) / 2, r = size / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - c, y - c);
    if (d > r - 0.2) continue;
    out.pixels[y * size + x] = d > r - 1.4 ? C.ink : colour;
  }
  // a tick across the middle, two pixels thick, in the rim's ink, so the dot reads without its colour
  if (ticked) for (const [x, y] of [[-3, 0], [-2, 1], [-1, 2], [0, 1], [1, 0], [2, -1]] as const) for (const dy of [0, -1]) out.pixels[(c + y + dy) * size + c + x] = C.ink;
  return out;
}

/** The bars on the teacher's This week page: place 0 is never painted, the box's ink, then right, missed, missed often. */
export const BAR_MARK_PALETTE: readonly number[] = [0x000000, 0x6b5a48, 0xcfe6c2, 0xf9bf95, 0xe8705f];
const BAR_INK = 1;
const BAR_FILL = { right: 2, missed: 3, often: 4 } as const;
/** The ink at the foot of a missed bar's box, taller for one missed often: the marks tell apart without their colours. */
const BAR_FOOT = { right: 0, missed: 2, often: 4 } as const;

/**
 * A box for each bar of a piece, `rows` fine pixels tall, `width` wide and `step` from one to the next: filled by how the bar
 * went, with ink at its foot when missed, empty for one not played. Boxes too narrow for a rim are bars of colour between two lines of ink.
 */
export function barBoxes(marks: readonly (keyof typeof BAR_FILL | null)[], { step, width }: { step: number; width: number }, rows: number): Bitmap {
  const out = createBitmap(Math.max(1, marks.length * step), rows);
  const rim = width >= 6;
  marks.forEach((mark, i) => {
    for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
      const edge = y === 0 || y >= rows - 1 - (mark === null ? 0 : BAR_FOOT[mark]) || (rim && (x === 0 || x === width - 1));
      if (edge) out.pixels[y * out.width + i * step + x] = BAR_INK;
      else if (mark !== null) out.pixels[y * out.width + i * step + x] = BAR_FILL[mark];
    }
  });
  return out;
}
