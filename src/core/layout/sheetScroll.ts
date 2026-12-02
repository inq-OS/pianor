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
