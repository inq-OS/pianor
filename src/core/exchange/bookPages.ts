/**
 * The phrase book's pages (ft_1_22.AC13, the look the maintainer chose): heard pairs on the left page, mine on the right,
 * grouped by piece in the order the book lists them, `perPage` staff rows to a page (a title half a row); a spread is the two pages shown together.
 * The tunes the characters taught the student come first (ft_1_22.AC18), on spreads of their own. Pure: the view draws a spread.
 */
import type { Chart } from '../chart';
import { handsOf } from '../learn/plan';
import type { TurnCharts } from './exchangePlay';
import type { PairState } from './pairBook';

/**
 * How a pair stands in the book, so its notes are near the size they are played at: the question's line over the answer's, a
 * long one of one hand in twice as many. `rows` is the room it takes, `perLine` the bars to a line to try, the best first.
 */
export function pairLines({ staff, answerBars }: Pick<TurnCharts, 'staff' | 'answerBars'>): { readonly rows: number; readonly perLine: readonly number[] } {
  const own = answerBars.from, half = Math.ceil(own / 2), long = own >= 4;
  return { rows: handsOf(staff).length > 1 || long ? 4 : 2, perLine: long ? [own, half] : [own] };
}

/** A staff's rows on one line: two for two hands (a grand staff). */
export function rowsOf(staff: Chart): number {
  return handsOf(staff).length > 1 ? 2 : 1;
}

export interface BookEntry {
  readonly pair: string;
  readonly piece: string;
  readonly state: PairState;
  /** How much of a page it takes, in rows of a staff (`pairLines`); 1 by default. */
  readonly rows?: number;
  /** What its title takes, in rows; half a row by default. */
  readonly head?: number;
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
 * One side's pairs cut into pages of at most `perPage` rows, each page grouped by piece; a piece's title takes half a row, or its `head`.
 * A pair taller than a page still gets a page of its own.
 */
function pages(entries: readonly BookEntry[], perPage: number): BookGroup[][] {
  const out: BookGroup[][] = [];
  let groups: { piece: string; pairs: string[] }[] = [];
  let used = 0;
  for (const e of entries) {
    const last = groups.at(-1);
    const cost = (e.rows ?? 1) + (last?.piece === e.piece ? 0 : e.head ?? 0.5);
    if (used > 0 && used + cost > perPage) {
      out.push(groups);
      groups = [];
      used = 0;
    }
    const top = groups.at(-1);
    if (top?.piece === e.piece) top.pairs.push(e.pair);
    else groups.push({ piece: e.piece, pairs: [e.pair] });
    used += (e.rows ?? 1) + (top?.piece === e.piece ? 0 : e.head ?? 0.5);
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

/** The whole book: the taught tunes' spreads, then the pairs'; no empty spread for a kind the student has none of. */
export function wholeBook(tunes: readonly BookEntry[], pairs: readonly BookEntry[], perPage: number): BookSpread[] {
  return [...(tunes.length > 0 ? bookSpreads(tunes, perPage) : []), ...(pairs.length > 0 || tunes.length === 0 ? bookSpreads(pairs, perPage) : [])];
}
