import { describe, expect, it } from 'vitest';
import { booksManifest, fitPairs, heldOutReport, orderedPairs, pooledAccuracy } from './pairFit';

const meta = (id: string, book?: string, number?: number, part = 1) => ({ id, generator: { kind: 'manual', params: book ? { book, number, part } : undefined } });

describe('the old books in content as a labelled set (core_08.AC21)', () => {
  it('core_08.AC21 takes the pieces that name a book, labels each by its number (a second part just after it) and groups by book', () => {
    const m = booksManifest([meta('b-2', 'beyer', 2), meta('b-1', 'beyer', 1), meta('b-1-part2', 'beyer', 1, 2), meta('song'), meta('c-1', 'czerny', 1)]);
    expect(m.order).toBe('within-book');
    expect(m.items.map((i) => [i.id, i.book, i.group, i.label, i.files])).toEqual([
      ['b-1', 'beyer', 'beyer', 1, ['b-1']],
      ['b-1-part2', 'beyer', 'beyer', 1.5, ['b-1-part2']],
      ['b-2', 'beyer', 'beyer', 2, ['b-2']],
      ['c-1', 'czerny', 'czerny', 1, ['c-1']],
    ]);
  });
});

describe('the fit on page order (core_08.AC22)', () => {
  // feature 0 grows with the order, feature 1 is noise that runs backwards
  const items = Array.from({ length: 12 }, (_, i) => ({ book: i < 6 ? 'a' : 'b', label: i % 6, x: [i % 6, 5 - (i % 6)] }));

  it('core_08.AC22 pairs pieces only inside one book and at least minGap places apart, the later one second', () => {
    const pairs = orderedPairs(items, 3);
    expect(pairs.every(([e, l]) => e.book === l.book && l.label - e.label >= 3)).toBe(true);
    expect(pairs).toHaveLength(2 * 6);
  });

  it('core_08.AC22 learns weights that are never negative and put the later piece higher', () => {
    const w = fitPairs(orderedPairs(items, 1), [1, 1], { pull: 0.01 });
    expect(w.every((v) => v >= 0)).toBe(true);
    expect(w[0]).toBeGreaterThan(1);
    expect(w[1]).toBeLessThan(0.05 * w[0]!);
  });

  it('core_08.AC22 counts every book the same and does not care in which unit a feature is counted', () => {
    // a long book that goes by feature 0 and a short one that goes by feature 1
    const long = Array.from({ length: 30 }, (_, i) => ({ book: 'long', label: i, x: [i, 0] }));
    const short = Array.from({ length: 6 }, (_, i) => ({ book: 'short', label: i, x: [0, i * 6] }));
    const both = fitPairs(orderedPairs([...long, ...short], 1), [1, 1], { pull: 0.01 });
    expect(both[1]! / both[0]!).toBeGreaterThan(0.5);
    const inTenths = [...long, ...short].map((it) => ({ ...it, x: [it.x[0]!, it.x[1]! / 10] }));
    const tenths = fitPairs(orderedPairs(inTenths, 1), [1, 10], { pull: 0.01 });
    expect(tenths[0]).toBeCloseTo(both[0]!, 6);
    expect(tenths[1]! / 10).toBeCloseTo(both[1]!, 6);
  });

  it('core_08.AC22 stays at the prior when there is no pair to learn from', () => {
    expect(fitPairs([], [1, 2], { pull: 0.01 })).toEqual([1, 2]);
  });

  it('core_08.AC22 tests each book on weights fitted without it, beside the prior and a plain count', () => {
    const rows = heldOutReport(items.map((it) => ({ ...it, count: it.label })), [1, 1], { minGap: 1, pull: 0.01 });
    expect(rows.map((r) => r.book)).toEqual(['a', 'b']);
    for (const r of rows) {
      expect(r.fitted).toBe(1);
      expect(r.prior).toBe(0.5);
      expect(r.count).toBe(1);
      expect(r.pairs).toBe(15);
    }
  });
});

describe('the held-out accuracy over every book (core_08.AC25)', () => {
  it('core_08.AC25 counts each book by its pairs', () => {
    const row = (pairs: number, fitted: number) => ({ book: 'x', pairs, fitted, prior: 0, count: 0, weights: [] });
    expect(pooledAccuracy([row(10, 1), row(30, 0.6)], (r) => r.fitted)).toBeCloseTo(0.7);
    expect(pooledAccuracy([], (r) => r.fitted)).toBeNaN();
  });
});
