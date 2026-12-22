/**
 * The fit on page order (program-difficulty section 4.4, slice 2.3): pairs of pieces inside one book, the later one
 * harder, those fewer than `minGap` places apart left out; logistic loss on the difference of their weighted features;
 * weights never negative; pulled towards today's weights so a thin book cannot throw them. Each book is then tested on
 * weights fitted without it. Pure: the CLI reads the set and prints.
 */
import { pairwiseAccuracy } from './bench';
import type { Manifest } from './labelledSet';

/** A piece of a book as the fit sees it: its place in the book and its features (the bar features' means). */
export interface PairItem {
  readonly book: string;
  readonly label: number;
  readonly x: readonly number[];
}

/** AX-3 provisional (4.4): pairs fewer than three places apart say little about difficulty; a book groups by topic. */
export const MIN_GAP = 3;

/**
 * The books in content as a labelled set: every piece whose `generator.params` names a `book`, labelled by its `number`.
 * `path` is the piece's folder from the set's folder when it is not just its id (a book's own folder in the corpus).
 */
export function booksManifest(metas: readonly { id: string; path?: string; generator: { params?: Record<string, unknown> | undefined } }[]): Manifest {
  const items = metas.flatMap((m) => {
    const p = m.generator.params;
    if (typeof p?.['book'] !== 'string' || typeof p['number'] !== 'number') return [];
    const part = typeof p['part'] === 'number' ? p['part'] : 1;
    return [{ id: m.id, group: p['book'], book: p['book'], label: p['number'] + (part - 1) / 2, files: [m.path ?? m.id] }];
  });
  items.sort((a, b) => a.book.localeCompare(b.book) || a.label - b.label);
  return { schemaVersion: 1, name: 'the books in content', licence: 'public-domain', publishable: true, label: { name: 'number in the book', min: 0, max: 1000 }, order: 'within-book', items };
}

/** Every pair inside one book at least `minGap` apart, as [earlier, later]. */
export function orderedPairs<T extends PairItem>(items: readonly T[], minGap = MIN_GAP): [T, T][] {
  const pairs: [T, T][] = [];
  for (const a of items) for (const b of items) if (a.book === b.book && b.label - a.label >= minGap) pairs.push([a, b]);
  return pairs;
}

const dot = (w: readonly number[], x: readonly number[]) => w.reduce((s, v, i) => s + v * x[i]!, 0);

/** The factor on `margins` with the least logistic loss: how large the prior's own scores have to be to say how sure they are. */
function bestFactor(margins: readonly number[], shares: readonly number[]): number {
  if (margins.every((m) => m === 0)) return 1;
  const slope = (q: number) => margins.reduce((sum, m, k) => sum - (shares[k]! * m) / (1 + Math.exp(q * m)), 0);
  let low = 0;
  let high = 1;
  while (slope(high) < 0 && high < 1024) high *= 2;
  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    if (slope(mid) < 0) low = mid;
    else high = mid;
  }
  return high;
}

/**
 * Weights at zero or above that put the later of each pair higher, pulled towards `prior` by `pull`. Every book counts the
 * same however many pairs it has, and every feature is pulled by its spread over the pieces, not by the unit it happens
 * to be counted in (a share of a bar needs a weight ten times that of a count). The weights come back at the prior's size.
 */
export function fitPairs(pairs: readonly (readonly [PairItem, PairItem])[], prior: readonly number[], options: { pull: number; steps?: number }): number[] {
  if (pairs.length === 0) return [...prior];
  const items = [...new Set(pairs.flat())];
  const spread = prior.map((_, i) => {
    const mean = items.reduce((sum, it) => sum + it.x[i]!, 0) / items.length;
    return Math.sqrt(items.reduce((sum, it) => sum + (it.x[i]! - mean) ** 2, 0) / items.length) || 1;
  });
  const inBook = new Map<string, number>();
  for (const [e] of pairs) inBook.set(e.book, (inBook.get(e.book) ?? 0) + 1);
  const shares = pairs.map(([e]) => 1 / inBook.get(e.book)! / inBook.size);
  const diffs = pairs.map(([e, l]) => l.x.map((v, i) => (v - e.x[i]!) / spread[i]!));
  const today = prior.map((v, i) => v * spread[i]!);
  const factor = bestFactor(diffs.map((d) => dot(today, d)), shares);
  const start = today.map((v) => v * factor);
  // projected gradient steps with momentum (Nesterov), as long as the steepest the loss can bend allows
  const rate = 1 / (2 * options.pull + 0.25 * diffs.reduce((sum, d, k) => sum + shares[k]! * dot(d, d), 0));
  let w = [...start];
  let ahead = [...start];
  for (let s = 1; s <= (options.steps ?? 600); s++) {
    const grad = ahead.map((v, i) => 2 * options.pull * (v - start[i]!));
    diffs.forEach((d, k) => {
      const miss = shares[k]! / (1 + Math.exp(dot(ahead, d))); // the chance the pair is ordered wrong, by the pair's share
      for (let i = 0; i < grad.length; i++) grad[i]! -= miss * d[i]!;
    });
    const next = ahead.map((v, i) => Math.max(0, v - rate * grad[i]!));
    ahead = next.map((v, i) => v + ((s - 1) / (s + 2)) * (v - w[i]!));
    w = next;
  }
  return w.map((v, i) => v / spread[i]! / factor);
}

export interface HeldOutRow {
  readonly book: string;
  readonly pairs: number;
  /** Pairwise accuracy on the book of weights fitted on the other books, of the prior weights, and of a plain count. */
  readonly fitted: number;
  readonly prior: number;
  readonly count: number;
  readonly weights: number[];
}

/** Each book tested on weights fitted without it (pairs of every gap count in the test, as the bench counts them). */
export function heldOutReport(items: readonly (PairItem & { count: number })[], prior: readonly number[], options: { minGap?: number; pull: number }): HeldOutRow[] {
  const books = [...new Set(items.map((it) => it.book))].sort();
  return books.map((book) => {
    const test = items.filter((it) => it.book === book);
    const weights = fitPairs(orderedPairs(items.filter((it) => it.book !== book), options.minGap ?? MIN_GAP), prior, options);
    const acc = (values: number[]) => pairwiseAccuracy(test.map((t) => t.label), values);
    return {
      book,
      pairs: acc(test.map((t) => t.count)).pairs,
      fitted: acc(test.map((t) => dot(weights, t.x))).accuracy,
      prior: acc(test.map((t) => dot(prior, t.x))).accuracy,
      count: acc(test.map((t) => t.count)).accuracy,
      weights,
    };
  });
}

/** The held-out accuracy over every book at once, each book counting by its pairs. */
export function pooledAccuracy(rows: readonly HeldOutRow[], pick: (row: HeldOutRow) => number): number {
  const pairs = rows.reduce((n, r) => n + r.pairs, 0);
  return pairs === 0 ? Number.NaN : rows.reduce((sum, r) => sum + pick(r) * r.pairs, 0) / pairs;
}
