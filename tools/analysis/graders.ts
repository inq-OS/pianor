/**
 * The graders of the anchors beside each other and beside the scorer (core_08 rule 17). Our mapping puts one board's grades
 * on the points a steady distance above another's: that distance is the mapping's, not a dispute about a piece. So for every
 * two graders this takes it out and says how far they still part: the scorer cannot be asked to stand closer to a grader
 * than another grader does. Every piece counts, inside its band or not. Pure.
 */
import { BEGINNER_TOP, type AnchorResult, type AnchorsFile } from './anchors';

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
