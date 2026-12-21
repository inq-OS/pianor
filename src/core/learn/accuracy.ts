import type { Medal } from './progress';

/**
 * The accuracy lines (ft_1_67 rule 6, d373; the outside review's point 7): how many slips a run of a given number of steps
 * may have for each medal, so that a long piece asks the same accuracy per step as a short one and luck over many notes does
 * not decide. Pure; the one rule every stage's gate reads.
 *
 * A line is the slips a player who plays its share of steps right stays within in `sure` of their runs (the binomial
 * quantile), never fewer than its floor, so a short piece keeps a plain count (gold none, silver one, bronze three).
 * `AX-3 provisional` (ft_1_67 rule 13): every number; tunables of the System config page's Learn group.
 */
export const ACCURACY_RULES = { gold: 0.995, silver: 0.99, bronze: 0.98, sure: 0.75, goldFloor: 0, silverFloor: 1, bronzeFloor: 3 };

/**
 * The fewest slips k with P(slips <= k) >= `ACCURACY_RULES.sure` for `steps` steps each slipped with chance 1 - `share`, and
 * at least `floor`. The binomial terms are built by their ratio in log space, so a piece of thousands of steps neither
 * underflows nor overflows.
 */
export function slipLine(steps: number, share: number, floor: number): number {
  const n = Math.max(0, Math.round(steps));
  const p = Math.min(1, Math.max(0, 1 - share));
  if (n === 0 || p === 0) return Math.max(0, floor);
  if (p === 1) return Math.max(n, floor);
  const logRatio = Math.log(p) - Math.log(1 - p);
  let logTerm = n * Math.log(1 - p);
  let cdf = Math.exp(logTerm);
  let k = 0;
  while (cdf < ACCURACY_RULES.sure - 1e-12 && k < n) {
    logTerm += Math.log(n - k) - Math.log(k + 1) + logRatio;
    k++;
    cdf += Math.exp(logTerm);
  }
  return Math.max(k, floor);
}

/** Each medal's line for a run of `steps` steps: the most slips that still earn it. */
export function slipLines(steps: number): Record<Medal, number> {
  const r = ACCURACY_RULES;
  const gold = slipLine(steps, r.gold, r.goldFloor);
  const silver = Math.max(gold, slipLine(steps, r.silver, r.silverFloor));
  return { gold, silver, bronze: Math.max(silver, slipLine(steps, r.bronze, r.bronzeFloor)) };
}

/** The medal of `slips` slips in `steps` steps: the tightest line it is within; null past the bronze line. */
export function accuracyMedal(steps: number, slips: number): Medal | null {
  const lines = slipLines(steps);
  if (slips <= lines.gold) return 'gold';
  if (slips <= lines.silver) return 'silver';
  return slips <= lines.bronze ? 'bronze' : null;
}
