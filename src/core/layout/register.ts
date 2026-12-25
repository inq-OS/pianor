import type { Rect } from './rect';

/**
 * The teacher's pages (d145): plain pages of the application layer (d338), no painted book; the names and dates in the left
 * column and the marks in the right, as a class register is kept, over the whole main area. Pure: the scenes measure their
 * words and draw what this places. Layout cells.
 */
export const REGISTER = {
  /** The page's ground from the screen's side and from the main area's top. */
  side: 1,
  top: 1,
  /** The columns from the screen's side, and the room between them. */
  margin: 8,
  gutter: 12,
  /** A ruled line of the table, and the room a pager takes at the foot. */
  row: 13,
  pager: 14,
} as const;

export interface Page {
  readonly x: number;
  readonly w: number;
}

export interface RegisterLayout {
  /** The page's ground. */
  readonly book: Rect;
  /** The gutter's x, and where writing may go in each column. */
  readonly mid: number;
  readonly left: Page;
  readonly right: Page;
  /** The first row that may be written on, and the last one. */
  readonly top: number;
  readonly bottom: number;
}

/** The register over a main area `width` by `height` (its top at 0). */
export function registerLayout(width: number, height: number): RegisterLayout {
  const { side, top, margin, gutter } = REGISTER;
  const book = { x: side, y: top, w: width - 2 * side, h: height - top - 1 };
  const mid = Math.floor(width / 2);
  const half = Math.floor(gutter / 2);
  return {
    book,
    mid,
    left: { x: margin, w: mid - margin - half },
    right: { x: mid + half, w: width - margin - mid - half },
    top: top + 4,
    bottom: height - 4,
  };
}

/** Words written one after another along a line `width` wide, `gap` apart, a new line when the next does not fit: each one's x from the line's start and its line. The first line begins at `from`. */
export function flowLine(widths: readonly number[], width: number, gap: number, from = 0): { x: number; line: number }[] {
  const out: { x: number; line: number }[] = [];
  let x = from, line = 0;
  for (const w of widths) {
    if (x > 0 && x + w > width) {
      x = 0;
      line++;
    }
    out.push({ x, line });
    x += w + gap;
  }
  return out;
}

/**
 * Columns `widths` wide side by side from 0, `gap` apart; when they do not fit `width` the gap narrows, never below one
 * cell (an adult's table may then run into the page's edge, which the scene clips). Each column's x, and where the last ends.
 */
export function placeColumns(widths: readonly number[], width: number, gap: number): { x: number[]; end: number } {
  if (widths.length === 0) return { x: [], end: 0 };
  const sum = widths.reduce((a, b) => a + b, 0);
  const gaps = widths.length - 1;
  const used = gaps === 0 ? gap : Math.max(1, Math.min(gap, Math.floor((width - sum) / gaps)));
  const x: number[] = [];
  let at = 0;
  for (const w of widths) {
    x.push(at);
    at += w + used;
  }
  return { x, end: at - used };
}

/** How many ruled lines `row` tall fit between `top` and `bottom`: on a page of their own, and when a pager takes the foot. At least one. */
export function registerRows(top: number, bottom: number, row: number): { single: number; paged: number } {
  const fit = (room: number) => Math.max(1, Math.floor(room / row));
  return { single: fit(bottom - top), paged: fit(bottom - top - REGISTER.pager) };
}
