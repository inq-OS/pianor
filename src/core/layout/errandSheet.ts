import type { Rect } from './rect';

/**
 * The errand list opened from the backpack (ft_Y_17): a sheet of the kit's parchment with one row per errand, each the
 * errand's picture, the parent's words and a big tick box. Pure: the scene draws the sheet (`errandArt.ts`) and these
 * boxes over it. Coordinates are layout cells (2 x 2 fine pixels, d110), relative to the sheet's top left.
 *
 * AX-3 provisional: rows 18 cells high (two lines of the font for the parent's words), the picture 12 x 12 cells (the
 * errand pictures are 24 fine pixels square), the box 14 x 14 cells (a 24-pixel box with room for its seal and its
 * returned mark), the sheet 200 cells wide, at most 8 rows (ft_Y_17's provisional cap).
 */
export const ERRAND_ROWS_MAX = 8;
export const ERRAND_SHEET_WIDTH = 200;
const ROW = 18;
const PAD = { side: 8, top: 9, foot: 8 } as const;
const PICTURE = 12;
const BOX = 14;
const GAP = 4;

export interface ErrandRowBoxes {
  /** Where the errand's picture goes: 24 x 24 fine pixels. */
  readonly picture: Rect;
  /** Where the parent's words are written, at most two lines of the font. */
  readonly words: Rect;
  /** The tick box: a press here ticks or unticks it; its picture is 28 x 28 fine pixels. */
  readonly box: Rect;
}

export interface ErrandSheetLayout {
  /** The sheet's size in cells. */
  readonly width: number;
  readonly height: number;
  readonly rows: readonly ErrandRowBoxes[];
  /** The y of each line ruled between two rows, in cells. */
  readonly rules: readonly number[];
}

/** The sheet for a list of `count` errands (1 to `ERRAND_ROWS_MAX`). */
export function errandSheetLayout(count: number): ErrandSheetLayout {
  const n = Math.max(1, Math.min(ERRAND_ROWS_MAX, Math.floor(count)));
  const width = ERRAND_SHEET_WIDTH;
  const rows: ErrandRowBoxes[] = [];
  for (let i = 0; i < n; i++) {
    const top = PAD.top + i * ROW;
    const box = { x: width - PAD.side - BOX, y: top + (ROW - BOX) / 2, w: BOX, h: BOX };
    const picture = { x: PAD.side, y: top + (ROW - PICTURE) / 2, w: PICTURE, h: PICTURE };
    const wordsX = picture.x + PICTURE + GAP;
    rows.push({ picture, words: { x: wordsX, y: top, w: box.x - GAP - wordsX, h: ROW }, box });
  }
  const rules = rows.slice(1).map((_, i) => PAD.top + (i + 1) * ROW);
  return { width, height: PAD.top + n * ROW + PAD.foot, rows, rules };
}
