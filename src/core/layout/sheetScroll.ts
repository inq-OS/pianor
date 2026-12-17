import type { StaffLayout } from './staffTypes.ts';

/**
 * Scrolling the sheet as one strip of lines (ft_0_16 rules 10 and 11): a scroll position is how far down the strip the
 * window's top is, in layout pixels; at `i * pitch` line `i` stands where the first line stands at 0. Pure numbers: the
 * view glides to them.
 */

/** When the sheet follows the play: as the line played leaves the window, or always keeping `lines` lines below it in sight. */
export type ScrollFollow = { mode: 'hidden' } | { mode: 'ahead'; lines: number };

const EPSILON = 0.5;

/** The scroll positions the strip has (both 0 for a layout without a strip or one that fits the window). */
export function scrollRange(layout: StaffLayout): { min: number; max: number } {
  const view = layout.scroll?.view ?? layout.height;
  return { min: 0, max: Math.max(0, layout.height - view) };
}

const clamp = (layout: StaffLayout, y: number) => Math.min(scrollRange(layout).max, Math.max(0, y));

/** The scroll position that stands line `line` where the first line stands at the top. */
export function lineTop(layout: StaffLayout, line: number): number {
  return clamp(layout, line * (layout.scroll?.pitch ?? 0));
}

/** The line at the top of the window: the one whose top place the scroll position is at or past (a half-hidden line counts). */
export function lineAtTop(layout: StaffLayout, scrollY: number): number {
  const pitch = layout.scroll?.pitch;
  if (!pitch) return 0;
  return Math.max(0, Math.min(layout.systems.length - 1, Math.floor((scrollY + EPSILON) / pitch)));
}

/** Whether line `line`'s room is wholly in the window at this scroll position. */
export function lineInSight(layout: StaffLayout, scrollY: number, line: number): boolean {
  const s = layout.scroll;
  if (!s) return true;
  const top = s.firstTop + line * s.pitch;
  return top >= scrollY - EPSILON && top + s.slot <= scrollY + s.view + EPSILON;
}

/** Where the window goes as line `line` is played, from `scrollY`. */
export function followScroll(layout: StaffLayout, scrollY: number, line: number, follow: ScrollFollow): number {
  const s = layout.scroll;
  if (!s) return 0;
  const above = s.firstTop + line * s.pitch < scrollY - EPSILON;
  if (follow.mode === 'hidden' || above) return lineInSight(layout, scrollY, line) ? scrollY : lineTop(layout, line);
  // the lowest of the lines to keep in sight, with as much room under it as the first line has over it; the line played first
  const last = Math.min(layout.systems.length - 1, line + Math.max(0, Math.floor(follow.lines)));
  const needed = s.firstTop + last * s.pitch + s.slot + s.firstTop - s.view;
  return clamp(layout, Math.min(Math.max(scrollY, needed), line * s.pitch));
}

/** A page button or key on the strip: a window of lines down (1) or up (-1), with a whole line at the top, stopping at the ends. */
export function pageScroll(layout: StaffLayout, scrollY: number, direction: 1 | -1): number {
  const s = layout.scroll;
  if (!s) return 0;
  const step = Math.max(1, layout.linesPerPage);
  const from = direction > 0 ? Math.floor((scrollY + EPSILON) / s.pitch) : Math.ceil((scrollY - EPSILON) / s.pitch);
  return lineTop(layout, from + direction * step);
}

/** The lines drawn on a strip (first and last, by index): those in the window and a window's worth on each side. */
export interface DrawnLines {
  first: number;
  last: number;
}

/**
 * The lines a strip draws with its window at `scrollY` (ft_0_16 rule 10): those in sight and a window's worth on each side,
 * so a glide has lines to show; a short strip draws them all. Drawing every line of a whole concert piece each frame made it
 * crawl.
 */
export function drawnLines(layout: StaffLayout, scrollY: number): DrawnLines {
  const s = layout.scroll;
  const lastLine = layout.systems.length - 1;
  if (!s || s.pitch <= 0) return { first: 0, last: lastLine };
  const top = lineAtTop(layout, scrollY);
  const perView = Math.ceil(s.view / s.pitch) + 1;
  return { first: Math.max(0, top - perView), last: Math.min(lastLine, top + 2 * perView) };
}

/** Whether the window at `scrollY` shows a line that `drawn` leaves out, or comes within a line of its edge. */
export function linesNeedDrawing(layout: StaffLayout, scrollY: number, drawn: DrawnLines): boolean {
  const s = layout.scroll;
  if (!s || s.pitch <= 0) return false;
  const top = lineAtTop(layout, scrollY);
  const bottom = Math.min(layout.systems.length - 1, top + Math.ceil(s.view / s.pitch));
  return (top - 1 < drawn.first && drawn.first > 0) || (bottom + 1 > drawn.last && drawn.last < layout.systems.length - 1);
}
