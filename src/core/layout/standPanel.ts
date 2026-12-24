import type { Rect } from './rect';

/**
 * The stand's panel (ft_1_08.AC11): the pictures of the trainers and minigames the stand opens, laid over the room's
 * picture. All sizes in layout cells (2 fine pixels each, d110).
 */

/** One picture as it is drawn (`standArt.ts`): 64 x 48 fine pixels. */
export const STAND_PICTURE = { w: 32, h: 24 } as const;

/** The room round a picture inside its cell (its frame and the hover ring), the gap between cells, the panel's margin. */
const FRAME = 3;
const GAP = 6;
/** The gap between cells whose words are written under them (Kiur's board, a wanderer's ask): two short words a gap apart never read as one phrase. */
export const WORDED_GAP = 24;
const PAD = 7;
/** Two words' plates lie at least this far apart. */
const PLATES_APART = 4;
/** The stand's own spacing: its pictures stand a wide gap apart, three to a row while the rows fit the room, so its five lie as three over two. */
export const STAND_GAP = 14;
export const STAND_ROW = 3;

/**
 * Where the panel and each of `count` cells go over `picture` (the room's picture on the screen): one row while it fits
 * with a margin of the room to either side (and at most `most` to a row), more rows when it does not; centred, so the
 * room shows round it. Rows lie half the gap apart. A list whose rows are taller than the room takes more than `most` to a
 * row: a board over the room's top would lie under the small buttons there, which take its presses.
 */
export function standPanel(picture: Rect, count: number, gap: number = GAP, most: number = count, rowGap: number = most < count ? Math.round(gap / 2) : gap): { panel: Rect; cells: Rect[] } {
  const cw = STAND_PICTURE.w + 2 * FRAME, ch = STAND_PICTURE.h + 2 * FRAME;
  const room = picture.w - 2 * PAD - 32;
  const widest = Math.max(1, Math.min(count, Math.floor((room + gap) / (cw + gap))));
  const rowsOf = (inRow: number) => Math.max(1, Math.ceil(count / inRow));
  const height = (inRow: number) => 2 * PAD + rowsOf(inRow) * ch + (rowsOf(inRow) - 1) * rowGap;
  let perRow = Math.min(most, widest);
  while (perRow < widest && height(perRow) > picture.h) perRow++;
  const rows = rowsOf(perRow);
  const w = 2 * PAD + perRow * cw + (perRow - 1) * gap;
  const h = height(perRow);
  const panel = { x: picture.x + Math.floor((picture.w - w) / 2), y: picture.y + Math.floor((picture.h - h) / 2), w, h };
  const cells = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow), col = i % perRow;
    // a last row that is not full sits in the middle
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    const rowStart = panel.x + PAD + Math.floor(((perRow - inRow) * (cw + gap)) / 2);
    return { x: rowStart + col * (cw + gap), y: panel.y + PAD + row * (ch + rowGap), w: cw, h: ch };
  });
  return { panel, cells };
}

/** The panel of a board whose words stand on plates under the pictures, each `plates` wide: far enough apart that no plate touches the next. */
export function wordedPanel(picture: Rect, plates: readonly number[]): { panel: Rect; cells: Rect[] } {
  const gap = Math.max(WORDED_GAP, Math.max(0, ...plates) - (STAND_PICTURE.w + 2 * FRAME) + PLATES_APART);
  return standPanel(picture, plates.length, gap, plates.length, WORDED_GAP);
}

/**
 * How far down (negative: up) `panel` moves so that it does not cover `words`, the line it answers, and stays in `area`: over
 * the words where there is room, else under them; with room for neither, to the edge where it covers less of them.
 */
export function clearOfWords(panel: Rect, words: Rect, area: Rect): number {
  const beside = panel.x >= words.x + words.w || words.x >= panel.x + panel.w;
  const covered = (y: number) => (beside ? 0 : Math.max(0, Math.min(y + panel.h, words.y + words.h) - Math.max(y, words.y)));
  const top = area.y, foot = area.y + area.h - panel.h, within = (y: number) => Math.max(top, Math.min(foot, y));
  const spots = [panel.y, within(words.y - panel.h), within(words.y + words.h)];
  return spots.reduce((best, y) => (covered(y) < covered(best) ? y : best)) - panel.y;
}
