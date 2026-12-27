import { bookPages } from './bookPages';
import type { Rect } from './rect';

/**
 * The lesson book (ft_1_39 rule 1): the open book, one area of the catalog a spread (its name at the head of the left page,
 * then its topics down the left page and on down the right), and a tab per area along the pages' feet, half on each page,
 * over the page numbers. Pure: the scene writes and draws what this places. Layout cells.
 */
/** The room of a topic's row: one line of the pixel font at least, and no more than this. */
const ROW = { least: 9, most: 14 } as const;
/** Bare page kept inside the pages, so no word touches the painted page's edge or the gutter. */
const INSET = 1;
/** From the page's top to the first row: the heading's line. */
const HEAD = 13;
/** A tab per area over the page numbers, as wide as a page allows, one beside the next, for a finger. */
const TAB = { w: 14, h: 15 } as const;
/** What the page numbers take at the pages' feet. */
const FOLIO = 14;

export interface LessonBookLayout {
  /** The area's name, at the head of the left page. */
  heading: { x: number; y: number; w: number };
  /** Where each topic is written, left page first. */
  rows: { x: number; y: number; w: number }[];
  tabs: Rect[];
}

/** The writing in the open book over `book` for an area of `count` topics, with `areas` tabs. */
export function lessonBookLayout(book: Rect, count: number, areas: number): LessonBookLayout {
  const { left, right } = bookPages(book);
  const pages = [left, right].map((p) => ({ x: p.x + INSET, w: p.w - 2 * INSET }));
  const tabsY = left.y + left.h - FOLIO - TAB.h;
  const first = left.y + HEAD;
  const perPage = Math.ceil(count / 2);
  const step = Math.max(ROW.least, Math.min(ROW.most, Math.floor((tabsY - 2 - first) / Math.max(1, perPage))));
  // both pages' rows start under the heading's line (the frame's gear sits over the right page's top corner)
  const rows = Array.from({ length: count }, (_, k) => {
    const onRight = k >= perPage;
    const page = pages[onRight ? 1 : 0]!;
    return { x: page.x, y: first + (onRight ? k - perPage : k) * step, w: page.w };
  });
  const half = Math.ceil(areas / 2);
  const tabs = Array.from({ length: areas }, (_, k) => {
    const page = k < half ? left : right, n = k < half ? half : areas - half;
    return { x: page.x + Math.floor((page.w - n * TAB.w) / 2) + (k < half ? k : k - half) * TAB.w, y: tabsY, w: TAB.w, h: TAB.h };
  });
  return { heading: { x: pages[0]!.x, y: left.y, w: pages[0]!.w }, rows, tabs };
}
