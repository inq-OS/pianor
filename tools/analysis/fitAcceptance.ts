/**
 * The acceptance of the fit on page order (program-difficulty 4.4, ft_1_59 slice 2): each book is held out, the weights
 * fitted on the others, and its first half ordered by them, by today's weights and by counting notes. The fit is accepted
 * only when every book long enough to tell passes; otherwise today's weights stay and the failed books are named. Pure.
 */
import { pairwiseAccuracy } from './bench';
import { fitPairs, MIN_GAP, orderedPairs, type PairItem } from './pairFit';

/** `AX-3 provisional:` a book whose first half holds fewer pairs than this is reported but does not decide (one pair of ten moves it by 0.1). */
export const ACCEPT_MIN_PAIRS = 100;
/** 4.4: pairwise accuracy at or above this on the first half of a held-out book. */
export const ACCEPT_ACCURACY = 0.75;
/** 4.4: at least this far above counting notes. */
export const ACCEPT_ABOVE_NOTES = 0.05;

/** A piece of a book: `today` is today's score where the features were joined another way than today's (else today's weights over them). */
type Item = PairItem & { count: number; today?: number };

interface Orders {
  pairs: number;
  fitted: number;
  today: number;
  notes: number;
}

export interface AcceptanceRow {
  book: string;
  /** The whole book and its first half, ordered by the weights fitted without it, today's weights and the note count. */
  whole: Orders;
  half: Orders;
  /** Whether its first half meets 4.4, and whether it has pairs enough to decide. */
  passes: boolean;
  decides: boolean;
  weights: number[];
}

export interface Acceptance {
  rows: AcceptanceRow[];
  /** The books that decide and fail. */
  failed: string[];
  accepted: boolean;
  /** The weights fitted on every book, which the game takes only when accepted. */
  weights: number[];
}

/** The pieces of each book up to the middle of its numbers (the middle one included). */
export function firstHalf<T extends { book: string; label: number }>(items: readonly T[]): T[] {
  const middle = new Map<string, number>();
  for (const b of new Set(items.map((i) => i.book))) {
    const labels = items.filter((i) => i.book === b).map((i) => i.label).sort((x, y) => x - y);
    middle.set(b, labels[Math.floor((labels.length - 1) / 2)]!);
  }
  return items.filter((i) => i.label <= middle.get(i.book)!);
}

const dot = (w: readonly number[], x: readonly number[]) => w.reduce((s, v, i) => s + v * x[i]!, 0);

function orders(test: readonly Item[], weights: readonly number[], prior: readonly number[]): Orders {
  const acc = (values: number[]) => pairwiseAccuracy(test.map((t) => t.label), values);
  return { pairs: acc(test.map((t) => t.count)).pairs, fitted: acc(test.map((t) => dot(weights, t.x))).accuracy, today: acc(test.map((t) => t.today ?? dot(prior, t.x))).accuracy, notes: acc(test.map((t) => t.count)).accuracy };
}

/** Every book held out in turn and judged by 4.4 on its first half; the fit is accepted when no deciding book fails. */
export function acceptance(items: readonly Item[], prior: readonly number[], options: { pull: number; minGap?: number }): Acceptance {
  const minGap = options.minGap ?? MIN_GAP;
  const half = firstHalf(items);
  const rows = [...new Set(items.map((i) => i.book))].sort().map((book): AcceptanceRow => {
    const weights = fitPairs(orderedPairs(items.filter((i) => i.book !== book), minGap), prior, options);
    const h = orders(half.filter((i) => i.book === book), weights, prior);
    const passes = h.fitted >= ACCEPT_ACCURACY && h.fitted >= h.notes + ACCEPT_ABOVE_NOTES && h.fitted >= h.today;
    return { book, whole: orders(items.filter((i) => i.book === book), weights, prior), half: h, passes, decides: h.pairs >= ACCEPT_MIN_PAIRS, weights };
  });
  const failed = rows.filter((r) => r.decides && !r.passes).map((r) => r.book);
  return { rows, failed, accepted: failed.length === 0 && rows.some((r) => r.decides), weights: fitPairs(orderedPairs(items, minGap), prior, options) };
}
