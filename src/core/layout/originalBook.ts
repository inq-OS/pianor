import { NUMBERS_A_PAGE } from '../books/originalBook';
import { bookPages } from './bookPages';
import type { Rect } from './rect';

/**
 * An old teaching book's pages (ft_1_59 rule 9): the title page's lines and its chapters, and a spread of numbers, each row
 * with the sign of the book's remark, the number over its medal, its first bars and its three dots. Pure: the scene writes and
 * draws what this places. Layout cells.
 */
/** Bare page kept inside the pages, so no word touches the painted page's edge or the gutter. */
const INSET = 1;
/** What the page numbers take at the pages' feet. */
const FOLIO = 11;
/** From the page's top to its first row: the heading's line. */
const HEAD = 13;
/** Along a row from its outer left: the sign of a remark, the number's column up to `number`, the staff, the dots' press at the end. */
const ROW = { number: 23, staff: 27, dots: 15, gap: 1 } as const;
/** The line of signs at a played number's foot, and the bare room under it, so it reads with the notes over it and not with the next number's. */
const SIGNS = 8, UNDER_SIGNS = 1.5;
/** The most a chapter's row takes on the title page. */
const CHAPTER_ROW = 17;

/** A row for another book of the stack at the title page's foot. */
const OTHER_ROW = 20;

/** One number's row on a page. */
export interface NumberRow {
  /** The whole row, but the dots' press: what opens the number. */
  readonly open: Rect;
  /** The press of the book's remark, the row's whole height. */
  readonly remark: Rect;
  /** The top left of the remark's sign: beside the medal, below the figures, which are wide enough to reach it from 10 on. */
  readonly remarkSign: { readonly x: number; readonly y: number };
  /** Where the number's figures end, and its rows' top. */
  readonly number: { readonly right: number; readonly y: number };
  /** The line of a played number's signs along the row's foot: its first sign, the clef, stands under the number, the others under the staff. */
  readonly signs: { readonly clef: number; readonly y: number; readonly x: number; readonly end: number };
  /** The press of the parts of a number in parts, over the lower half of the number's column; it lies over `open`. */
  readonly parts: Rect;
  readonly staff: Rect;
  /** The staff of a played number, over the line of its signs. */
  readonly staffOverSigns: Rect;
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
          signs: { clef: x + ROW.number - 4, y: y + h - SIGNS - UNDER_SIGNS, x: x + ROW.staff + 2, end: dots.x - 2 },
          parts: { x: x + 9, y: y + 13, w: ROW.staff - 9, h: h - 13 },
          staff: { x: x + ROW.staff, y, w: dots.x - x - ROW.staff, h },
          staffOverSigns: { x: x + ROW.staff, y, w: dots.x - x - ROW.staff, h: h - SIGNS - UNDER_SIGNS },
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
  /** At the left page's foot a row for each of the other books. */
  readonly others: readonly Rect[];
  /** A row for each chapter on the right page. */
  readonly chapters: readonly Rect[];
}

/** The title page in the open book over `book`, with `chapters` chapters and `others` more books on the stack. */
export function titlePage(book: Rect, chapters: number, others = 0): TitlePage {
  const { left, right } = bookPages(book);
  const first = right.y + HEAD, room = right.y + right.h - FOLIO - 2 - first, h = Math.min(CHAPTER_ROW, Math.floor(room / Math.max(1, chapters)));
  const foot = left.y + left.h - FOLIO - 2, lines = left.h - FOLIO - others * OTHER_ROW;
  const at = (share: number) => left.y + Math.round(lines * share);
  return {
    centre: left.x + Math.floor(left.w / 2), w: left.w - 2 * INSET,
    composer: at(0.12), title: [at(0.36), at(0.48)], subtitle: at(0.56), opus: at(0.67), learned: at(0.82),
    others: Array.from({ length: others }, (_, i) => ({ x: left.x + INSET, y: foot - (others - i) * OTHER_ROW, w: left.w - 2 * INSET, h: OTHER_ROW - 2 })),
    chapters: Array.from({ length: chapters }, (_, i) => ({ x: right.x + INSET, y: first + i * h, w: right.w - 2 * INSET, h })),
  };
}
