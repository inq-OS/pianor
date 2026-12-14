/**
 * Per-test coverage held against the other tests (docs/testing.md section 12): which tests run exactly the same lines
 * and branches (twins), which run a strict part of what one other test runs (subsumed), which run something nobody
 * else does, and the smallest set found that still runs everything. Overlap of code is not overlap of checks: two
 * tests through the same lines with different inputs and expected answers are two checks. The mutation report decides.
 */
export interface TestHits {
  readonly file: string;
  readonly name: string;
  /** `expect` calls the test made */
  readonly assertions: number;
  /** what it ran: `<file>:s<statement>` and `<file>:b<branch>.<arm>` */
  readonly hits: readonly string[];
}

export interface Overlap {
  readonly tests: number;
  readonly distinctHits: number;
  readonly noCode: readonly TestHits[];
  readonly noExpect: readonly TestHits[];
  readonly unique: readonly TestHits[];
  readonly twinGroups: readonly (readonly TestHits[])[];
  readonly subsumed: readonly { readonly test: TestHits; readonly by: TestHits }[];
  readonly minimalSet: readonly TestHits[];
}

/**
 * A greedy set cover over numbered items: each step takes the set that adds the most items not yet covered. Scores are
 * re-checked lazily (a set's gain only falls), with a binary max-heap, so a suite of thousands of tests takes a moment.
 * Returns the indices of the sets taken.
 */
export const greedyCover = (sets: readonly (readonly number[])[], universe: number): number[] => {
  const covered = new Uint8Array(universe);
  const gain = (i: number): number => sets[i]!.reduce((n, h) => n + (covered[h] ? 0 : 1), 0);
  const heap: { i: number; score: number }[] = [];
  const above = (a: { i: number; score: number }, b: { i: number; score: number }): boolean => a.score > b.score || (a.score === b.score && a.i < b.i);
  const push = (item: { i: number; score: number }): void => {
    heap.push(item);
    for (let k = heap.length - 1; k > 0;) {
      const parent = (k - 1) >> 1;
      if (!above(heap[k]!, heap[parent]!)) break;
      [heap[k], heap[parent]] = [heap[parent]!, heap[k]!];
      k = parent;
    }
  };
  const pop = (): { i: number; score: number } => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      for (let k = 0; ;) {
        const [l, r] = [2 * k + 1, 2 * k + 2];
        let best = k;
        if (l < heap.length && above(heap[l]!, heap[best]!)) best = l;
        if (r < heap.length && above(heap[r]!, heap[best]!)) best = r;
        if (best === k) break;
        [heap[k], heap[best]] = [heap[best]!, heap[k]!];
        k = best;
      }
    }
    return top;
  };
  sets.forEach((s, i) => { if (s.length > 0) push({ i, score: s.length }); });
  const chosen: number[] = [];
  while (heap.length > 0) {
    const top = pop();
    const real = gain(top.i);
    if (real === 0) continue;
    if (heap.length > 0 && heap[0]!.score > real) { push({ i: top.i, score: real }); continue; }
    chosen.push(top.i);
    for (const h of sets[top.i]!) covered[h] = 1;
  }
  return chosen;
};

export const analyseOverlap = (tests: readonly TestHits[]): Overlap => {
  const index = new Map<string, number>();
  const sets = tests.map((t) => [...new Set(t.hits.map((h) => index.get(h) ?? index.set(h, index.size).get(h)!))].sort((a, b) => a - b));
  const users: number[][] = Array.from({ length: index.size }, () => []);
  sets.forEach((s, i) => { for (const h of s) users[h]!.push(i); });

  const groups = new Map<string, number[]>();
  sets.forEach((s, i) => { if (s.length > 0) { const key = s.join(','); groups.set(key, [...(groups.get(key) ?? []), i]); } });
  const twinGroups = [...groups.values()].filter((g) => g.length > 1).map((g) => g.map((i) => tests[i]!));

  const lookup = sets.map((s) => new Set(s));
  const subsumed: { test: TestHits; by: TestHits }[] = [];
  sets.forEach((s, i) => {
    if (s.length === 0) return;
    const rarest = s.reduce((a, b) => (users[a]!.length <= users[b]!.length ? a : b));
    const by = users[rarest]!.find((j) => j !== i && sets[j]!.length > s.length && s.every((h) => lookup[j]!.has(h)));
    if (by !== undefined) subsumed.push({ test: tests[i]!, by: tests[by]! });
  });

  return {
    tests: tests.length,
    distinctHits: index.size,
    noCode: tests.filter((_, i) => sets[i]!.length === 0),
    noExpect: tests.filter((t) => t.assertions === 0),
    unique: tests.filter((_, i) => sets[i]!.some((h) => users[h]!.length === 1)),
    twinGroups,
    subsumed,
    minimalSet: greedyCover(sets, index.size).map((i) => tests[i]!),
  };
};
