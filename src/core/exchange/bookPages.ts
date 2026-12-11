/**
 * The phrase book's pages (ft_1_22.AC13, the look the maintainer chose): heard pairs on the left page, mine on the right,
 * grouped by piece in the order the book lists them, `perPage` staff rows to a page (a title half a row); a spread is the two pages shown together.
 * Pure: the view draws a spread.
 */
import type { PairState } from './pairBook';

export interface BookEntry {
  readonly pair: string;
  readonly piece: string;
  readonly state: PairState;
  /** How much of a page it takes: its staff's rows (2 for a two-hand pair); 1 by default. */
  readonly rows?: number;
}

export interface BookGroup {
  readonly piece: string;
  readonly pairs: readonly string[];
}

export interface BookSpread {
  readonly heard: readonly BookGroup[];
  readonly mine: readonly BookGroup[];
}

/**
 * One side's pairs cut into pages of at most `perPage` rows, each page grouped by piece; a piece's title takes half a row.
 * A pair taller than a page still gets a page of its own.
 */
function pages(entries: readonly BookEntry[], perPage: number): BookGroup[][] {
  const out: BookGroup[][] = [];
  let groups: { piece: string; pairs: string[] }[] = [];
  let used = 0;
  for (const e of entries) {
    const last = groups.at(-1);
    const cost = (e.rows ?? 1) + (last?.piece === e.piece ? 0 : 0.5);
    if (used > 0 && used + cost > perPage) {
      out.push(groups);
      groups = [];
      used = 0;
    }
    const top = groups.at(-1);
    if (top?.piece === e.piece) top.pairs.push(e.pair);
    else groups.push({ piece: e.piece, pairs: [e.pair] });
    used += (e.rows ?? 1) + (top?.piece === e.piece ? 0 : 0.5);
  }
  if (groups.length > 0) out.push(groups);
  return out;
}

/** The book as spreads: page n of the heard pairs beside page n of the mine; at least one spread. */
export function bookSpreads(entries: readonly BookEntry[], perPage: number): BookSpread[] {
  const byPiece = (state: PairState) => {
    const side = entries.filter((e) => e.state === state);
    const order = [...new Set(side.map((e) => e.piece))];
    return order.flatMap((piece) => side.filter((e) => e.piece === piece));
  };
  const heard = pages(byPiece('heard'), perPage);
  const mine = pages(byPiece('mine'), perPage);
  const count = Math.max(1, heard.length, mine.length);
  return Array.from({ length: count }, (_, i) => ({ heard: heard[i] ?? [], mine: mine[i] ?? [] }));
}
