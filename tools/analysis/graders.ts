/**
 * The graders of the anchors beside each other and beside the scorer (core_08 rule 17). Our mapping puts one board's grades
 * on the points a steady distance above another's: that distance is the mapping's, not a dispute about a piece. So for every
 * two graders this takes it out and says how far they still part: the scorer cannot be asked to stand closer to a grader
 * than another grader does. Every piece counts, inside its band or not. Pure.
 */
import { BEGINNER_TOP, type AnchorResult, type AnchorsFile } from './anchors';
import { pairwiseAccuracy, type BenchItem } from './bench';

/** The scorer's name among the graders. */
export const SCORER = 'our score';

export interface GraderPair {
  a: string;
  b: string;
  /** Pieces both graded. */
  pieces: number;
  /** How far `a` stands above `b` on the points, on average, and the error of that average. */
  offset: number;
  offsetError: number;
  /** How far the two part on a piece once the offset is out (standard deviation, points). */
  spread: number;
}

/** Every two graders (the scorer one of them) with at least three pieces in common, above the Beginner grade. */
export function graderPairs(file: AnchorsFile, results: readonly AnchorResult[]): GraderPair[] {
  const points = new Map(results.map((r) => [r.id, r.points]));
  const grades = file.anchors.filter((a) => a.band.max > BEGINNER_TOP).map((a) => {
    const own = points.get(a.id) ?? null;
    return new Map([...a.sources.filter((s) => s.url).map((s) => [s.grader, (s.points[0] + s.points[1]) / 2] as const), ...(own === null ? [] : [[SCORER, own] as const])]);
  });
  const names = [...new Set(grades.flatMap((g) => [...g.keys()]))].sort((a, b) => Number(a === SCORER) - Number(b === SCORER) || a.localeCompare(b));
  const out: GraderPair[] = [];
  names.forEach((a, i) => {
    for (const b of names.slice(i + 1)) {
      const gaps = grades.flatMap((g) => (g.has(a) && g.has(b) ? [g.get(a)! - g.get(b)!] : []));
      if (gaps.length < 3) continue;
      const offset = gaps.reduce((s, x) => s + x, 0) / gaps.length;
      const spread = Math.sqrt(gaps.reduce((s, x) => s + (x - offset) ** 2, 0) / (gaps.length - 1));
      out.push({ a, b, pieces: gaps.length, offset, offsetError: spread / Math.sqrt(gaps.length), spread });
    }
  });
  return out;
}

export function graderReport(pairs: readonly GraderPair[]): string[] {
  return [
    'Graders beside each other above the Beginner grade (the steady distance is our mapping; what is left after it is dispute):',
    ...pairs.map((p) => `  ${p.a} ${p.offset < 0 ? 'under' : 'over'} ${p.b} by ${Math.abs(p.offset).toFixed(1)} (error ${p.offsetError.toFixed(1)}), then ${p.spread.toFixed(1)} apart on a piece; ${p.pieces} pieces`),
  ];
}

export interface GraderOrder {
  grader: string;
  pieces: number;
  /** How often this grader's order of two pieces is another grader's too, over every pair two graders tell apart: as far as a score can be asked to go. */
  others: number;
  /** How often the measure orders those same pairs as this grader does. */
  score: number;
  pairs: number;
}

/**
 * Where one piece is graded by several boards (each a book, `BenchItem.piece`): how often the boards put two pieces in the same
 * order, beside how often `measure` agrees with them on the very same pairs. Empty when no piece has two graders.
 */
export function graderOrders(items: readonly BenchItem[], measure = 'score'): GraderOrder[] {
  const graders = [...new Set(items.map((it) => it.book))].sort();
  const of = (grader: string) => new Map(items.flatMap((it) => (it.book === grader && it.piece !== undefined ? [[it.piece, it] as const] : [])));
  return graders.flatMap((grader) => {
    let others = 0, score = 0, pairs = 0;
    const own = of(grader);
    for (const other of graders) {
      if (other === grader) continue;
      const theirs = of(other);
      const both = [...own].filter(([piece]) => theirs.has(piece)).map(([piece, it]) => ({ own: it.label, theirs: theirs.get(piece)!.label, value: it.measures[measure]! }));
      both.forEach((a, i) => {
        for (const b of both.slice(i + 1)) {
          if (a.own === b.own || a.theirs === b.theirs) continue;
          pairs++;
          others += pairwiseAccuracy([a.own, b.own], [a.theirs, b.theirs]).accuracy;
          score += pairwiseAccuracy([a.own, b.own], [a.value, b.value]).accuracy;
        }
      });
    }
    return pairs === 0 ? [] : [{ grader, pieces: own.size, others: others / pairs, score: score / pairs, pairs }];
  });
}

export function graderOrderReport(orders: readonly GraderOrder[]): string[] {
  if (orders.length === 0) return [];
  const share = (x: number) => x.toFixed(3);
  const total = orders.reduce((n, o) => n + o.pairs, 0);
  const pooled = (of: 'others' | 'score') => share(orders.reduce((sum, o) => sum + o[of] * o.pairs, 0) / total);
  return ['Pairs of pieces two graders both tell apart: in the same order for both, and for the grader and our score (0.500 is a coin):', ...orders.map((o) => `  ${o.grader}: the other graders ${share(o.others)}, our score ${share(o.score)}; ${o.pieces} pieces, ${o.pairs} pairs`), `  every grader: the other graders ${pooled('others')}, our score ${pooled('score')}`];
}
