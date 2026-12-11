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

/** Weights at zero or above that put the later of each pair higher, pulled towards `prior` by `pull`. */
export function fitPairs(pairs: readonly (readonly [PairItem, PairItem])[], prior: readonly number[], options: { pull: number; steps?: number; rate?: number }): number[] {
  const w = [...prior];
  if (pairs.length === 0) return w;
  const diffs = pairs.map(([e, l]) => l.x.map((v, i) => v - e.x[i]!));
  const steps = options.steps ?? 4000;
  const rate = options.rate ?? 0.1;
  for (let s = 0; s < steps; s++) {
    const grad = w.map((v, i) => 2 * options.pull * (v - prior[i]!));
    for (const d of diffs) {
      const miss = 1 / (1 + Math.exp(dot(w, d))); // the chance the pair is ordered wrong
      for (let i = 0; i < w.length; i++) grad[i]! -= (miss * d[i]!) / diffs.length;
    }
    for (let i = 0; i < w.length; i++) w[i] = Math.max(0, w[i]! - rate * grad[i]!);
  }
  return w;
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
