import { DEFAULT_EVALUATION_RULES, expectedLevel, isRetained } from '../curriculum/evaluate';
import type { DayString } from '../contracts';

/**
 * The consistency bonus (ft_0_10 reward signals, R3): a piece pays it once, on the pass with which core_12's retained status
 * is first reached and the piece has clean passes (every note right the first time, no wrong key) on at least
 * `CONSISTENCY_DAYS` separate days. Days of practice, not one long sitting, make a piece stay (AX-0). Pure.
 *
 * AX-3 provisional: the expected level is core_12's default base (no curriculum's priority), the scores are the passes'
 * grades. TODO(architect, R3) in ft_0_10.
 */
export const CONSISTENCY_DAYS = 3;

/** One finished pass of a piece, as the rule reads it: its day, its grade (0 to 1) and whether it was clean. */
export interface ConsistencyPass {
  day: DayString;
  grade: number;
  clean: boolean;
}

function reached(passes: readonly ConsistencyPass[]): boolean {
  const cleanDays = new Set(passes.filter((p) => p.clean).map((p) => p.day));
  if (cleanDays.size < CONSISTENCY_DAYS) return false;
  const expected = expectedLevel(DEFAULT_EVALUATION_RULES.base, 0);
  return isRetained(passes.map((p) => Math.round(p.grade * 100)), expected, DEFAULT_EVALUATION_RULES);
}

/** Whether the last of `passes` (one piece's, oldest first) is the one that first reaches consistency. */
export function firstReachesConsistency(passes: readonly ConsistencyPass[]): boolean {
  if (passes.length === 0 || !reached(passes)) return false;
  for (let n = 1; n < passes.length; n++) if (reached(passes.slice(0, n))) return false;
  return true;
}
