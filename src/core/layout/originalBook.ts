import { NUMBERS_A_PAGE } from '../books/originalBook';
import { bookPages } from './bookPages';
import type { Rect } from './rect';

/**
 * An old teaching book's pages (ft_1_59 rule 9): the title page's lines and its chapters, and a spread of numbers, each row
 * with the sign of the book's remark, its prize, the number, its first bars and its three dots. Pure: the scene writes and
 * draws what this places. Layout cells.
 */
/** Bare page kept inside the pages, so no word touches the painted page's edge or the gutter. */
const INSET = 1;
/** What the page numbers take at the pages' feet. */
const FOLIO = 11;
/** From the page's top to its first row: the heading's line. */
const HEAD = 13;
/** Along a row from its outer left: the prize over the sign of a remark, the number's column up to `number`, the staff, the dots' press at the end. */
const ROW = { number: 27, staff: 30, dots: 15, gap: 1 } as const;
/** The most a chapter's row takes on the title page. */
const CHAPTER_ROW = 17;

/** The button to the other books at the title page's foot. */
const OTHERS = 20;
/** So many books stand on a page of the stack, and the most a book's row takes. */
const BOOKS_A_PAGE = 4, BOOK_ROW = 36;

/** The slip with the names of lessons (ft_1_59 rule 12): a line's height, big enough for a finger, the paper round the lines, and the column of the signs before the names. */
const SLIP = { line: 13, pad: 4, signs: 14 } as const;

export interface LessonSlip {
  readonly panel: Rect;
  /** Where the sign that says these are lessons stands, its middle; null where the slip hangs from that sign itself. */
  readonly sign: { readonly x: number; readonly y: number } | null;
  /** One press a lesson, its name inside, the medal before it. */
  readonly lines: readonly Rect[];
}

/** A slip of `count` lessons, its names `w` wide, hung from `by`: under it, or over it where the `screen` ends, its left side at `by`'s own where it fits; `signed` with the lessons' sign before the names. */
export function lessonSlip(count: number, w: number, by: Rect, screen: { readonly w: number; readonly h: number }, signed = true): LessonSlip {
  const signs = signed ? SLIP.signs : 0, width = signs + w + 2 * SLIP.pad, h = count * SLIP.line + 2 * SLIP.pad;
  const x = Math.max(1, Math.min(by.x, screen.w - width - 1)), under = by.y + by.h + 1;
  const y = under + h <= screen.h - 1 ? under : Math.max(1, by.y - h - 1);
  return {
    panel: { x, y, w: width, h },
    sign: signed ? { x: x + SLIP.pad + signs / 2 - 1, y: y + h / 2 } : null,
    lines: Array.from({ length: count }, (_, i) => ({ x: x + SLIP.pad + signs, y: y + SLIP.pad + i * SLIP.line, w, h: SLIP.line })),
  };
}

/** One number's row on a page. */
export interface NumberRow {
  /** The whole row, but the dots' press: what opens the number. */
  readonly open: Rect;
  /** The press of the book's remark, the row's whole height. */
  readonly remark: Rect;
  /** The top left of the remark's sign: below the prize and the figures. */
  readonly remarkSign: { readonly x: number; readonly y: number };
  /** Where the number's figures end, and its rows' top. */
  readonly number: { readonly right: number; readonly y: number };
  /** The one sign of what was won on the number, in front of it: its centre; the next number's mark stands there instead. */
  readonly prize: { readonly x: number; readonly y: number };
  /** The press of the parts of a number in parts, over the lower half of the number's column; it lies over `open`. */
  readonly parts: Rect;
  readonly staff: Rect;
  /** The three dots' press, the row's whole height. */
  readonly dots: Rect;
}

export interface NumberPage {
  readonly heading: { readonly x: number; readonly y: number; readonly w: number };
  readonly rows: readonly NumberRow[];
}

/** The two pages of numbers in the open book over `book`. */
export function numberPages(book: Rect): { left: NumberPage; right: NumberPage } {
  const pages = bookPages(book);
  const page = (p: Rect): NumberPage => {
    const x = p.x + INSET, w = p.w - 2 * INSET, first = p.y + HEAD, step = Math.floor((p.y + p.h - FOLIO - first) / NUMBERS_A_PAGE);
    return {
      heading: { x, y: p.y, w },
      rows: Array.from({ length: NUMBERS_A_PAGE }, (_, i) => {
        const y = first + i * step, h = step - ROW.gap, end = x + w;
        const dots = { x: end - ROW.dots, y, w: ROW.dots, h };
        return {
          remark: { x: x - 1, y, w: 10, h },
          remarkSign: { x: x + 2, y: y + 16 },
          open: { x: x + 9, y, w: dots.x - x - 9, h },
          number: { right: x + ROW.number, y: y + 4 },
          prize: { x: x + 4, y: y + 8 },
          parts: { x: x + 9, y: y + 13, w: ROW.staff - 9, h: h - 13 },
          staff: { x: x + ROW.staff, y, w: dots.x - x - ROW.staff, h },
          dots,
        };
      }),
    };
  };
  return { left: page(pages.left), right: page(pages.right) };
}

export interface TitlePage {
  /** The left page's lines are centred here, `w` wide at most, each at its height. */
  readonly centre: number;
  readonly w: number;
  readonly composer: number;
  /** The baselines of the title's lettering, on two lines. */
  readonly title: readonly [number, number];
  readonly subtitle: number;
  readonly opus: number;
  readonly learned: number;
  /** At the left page's foot the button to the other books. */
  readonly others: Rect;
  /** A row for each chapter on the right page. */
  readonly chapters: readonly Rect[];
}

/** The title page in the open book over `book`, with `chapters` chapters. */
export function titlePage(book: Rect, chapters: number): TitlePage {
  const { left, right } = bookPages(book);
  const first = right.y + HEAD, room = right.y + right.h - FOLIO - 2 - first, h = Math.min(CHAPTER_ROW, Math.floor(room / Math.max(1, chapters)));
  const foot = left.y + left.h - FOLIO - 2, lines = left.h - FOLIO - OTHERS;
  const at = (share: number) => left.y + Math.round(lines * share);
  return {
    centre: left.x + Math.floor(left.w / 2), w: left.w - 2 * INSET,
    composer: at(0.12), title: [at(0.36), at(0.48)], subtitle: at(0.56), opus: at(0.67), learned: at(0.82),
    others: { x: left.x + INSET, y: foot - OTHERS, w: left.w - 2 * INSET, h: OTHERS - 2 },
    chapters: Array.from({ length: chapters }, (_, i) => ({ x: right.x + INSET, y: first + i * h, w: right.w - 2 * INSET, h })),
  };
}

/** How many books of the stack stand on two open pages. */
export const BOOKS_A_SPREAD = 2 * BOOKS_A_PAGE;

/** The rows of the stack's books on two open pages over `book`, for `books` of them, at most a spread: down the left page, then the right one. */
export function stackPage(book: Rect, books: number): Rect[] {
  const pages = bookPages(book);
  return Array.from({ length: Math.min(books, BOOKS_A_SPREAD) }, (_, i) => {
    const page = i < BOOKS_A_PAGE ? pages.left : pages.right, h = Math.min(BOOK_ROW, Math.floor((page.h - HEAD - FOLIO) / BOOKS_A_PAGE));
    return { x: page.x + INSET, y: page.y + HEAD + (i % BOOKS_A_PAGE) * h, w: page.w - 2 * INSET, h: h - 2 };
  });
}
