/**
 * How ready a read sheet is (ft_Y_19, the manager's piece maker): the share of its bars that came in whole, with nothing
 * left to fill by hand, from the reading's problems. The rows of the manager's page sort by it, and Fix goes to the
 * problem bars in order. Pure.
 */

/** A problem the reading left (`ImportProblem` of `core/editor/fromChart.ts`): bars count from 1. */
export interface BarProblem {
  readonly bar: number;
}

/** The bars with a problem, in order, each once; bars past the piece's end are left out. */
export function problemBars(bars: number, problems: readonly BarProblem[]): number[] {
  return [...new Set(problems.map((p) => p.bar))].filter((b) => b >= 1 && b <= bars).sort((a, b) => a - b);
}

/** The share of bars that came in whole, 0 to 1; a piece of no bars is not ready. */
export function readiness(bars: number, problems: readonly BarProblem[]): number {
  if (bars <= 0) return 0;
  return (bars - problemBars(bars, problems).length) / bars;
}
