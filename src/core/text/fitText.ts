import { wrapToWidth } from './clip';

/**
 * Sharp text on a register line (d338) is wider than the pixel font's, so a value, a note or a button's word is drawn smaller
 * where it would not fit; the vector letters stay sharp at any size. Pure: `measure` is the width of one line at full size.
 */

/** The least a value or a note is drawn at: smaller reads badly for a young student. */
export const SMALLEST_SCALE = 0.8;
/** The least a word on a small button is drawn at: the buttons are the narrowest places on a page. */
export const SMALLEST_BUTTON_SCALE = 0.65;

/** The scale a text `width` wide is drawn at to stand in `room`: 1 when it fits, else as small as it takes, never under `least`. */
export function fitScale(width: number, room: number, least: number = SMALLEST_SCALE): number {
  if (width <= room || width <= 0) return 1;
  return Math.max(least, room / width);
}

/** `text` as the lines a note is written in: all at `SMALLEST_SCALE`, broken so each fits `maxWidth` at that size. */
export function noteLines(text: string, maxWidth: number, measure: (line: string) => number): { lines: string[]; scale: number } {
  return { lines: wrapToWidth(text, maxWidth / SMALLEST_SCALE, measure), scale: SMALLEST_SCALE };
}

/** How far down a text drawn at `scale` stands from the top of its capitals, so it keeps its middle (`cap` tall at full size). */
export function centredOffset(scale: number, cap = 7): number {
  return (cap * (1 - scale)) / 2;
}

/**
 * The room between `widths` words set side by side from `room` wide: `gap` when they fit with it, else what is left, at least
 * `least`. For a row of choices that must keep clear of the page's edge.
 */
export function gapBetween(widths: readonly number[], room: number, gap: number, least: number): number {
  if (widths.length < 2) return gap;
  const free = (room - widths.reduce((sum, w) => sum + w, 0)) / (widths.length - 1);
  return Math.max(least, Math.min(gap, free));
}
