import { accuracyMedal } from '../learn/accuracy';
import type { Medal } from '../learn/progress';
import { PULSE_RULES } from '../learn/pulse';
import type { AutotrainRules } from './rules';

const RANK: Record<Medal, number> = { bronze: 0, silver: 1, gold: 2 };

/** The lower of two medals; none when either is none. */
export function lowerMedal(a: Medal | null, b: Medal | null): Medal | null {
  if (a === null || b === null) return null;
  return RANK[a] <= RANK[b] ? a : b;
}

/** The better of a kept medal and a new one: a medal is never lowered (ft_1_35 rule 13). */
export function raiseMedal(kept: Medal | undefined, won: Medal | null): Medal | undefined {
  if (won === null) return kept;
  return kept !== undefined && RANK[kept] >= RANK[won] ? kept : won;
}

/** The medal of a target's share of the written tempo (rule 13): gold at 100%, silver from `silverFrom`, bronze from `bronzeFrom`. */
export function shareMedal(targetPercent: number, rules: Pick<AutotrainRules, 'bronzeFrom' | 'silverFrom'>): Medal | null {
  const share = targetPercent / 100;
  if (share >= 1) return 'gold';
  if (share >= rules.silverFrom - 1e-9) return 'silver';
  return share >= rules.bronzeFrom - 1e-9 ? 'bronze' : null;
}

/**
 * A complete pass's accuracy (ft_1_35 rules 5 and 9, d372): the lower of the accuracy medals (`accuracyMedal`, the shared lines of
 * src/core/learn/accuracy.ts) of its steps with a wrong key and of its steps off the beat, each counted apart over its `steps`;
 * the steps off the beat earn bronze up to one in 20 of the steps too (`PULSE_RULES.longOff`, as in Pulse's long runs). null when
 * either is past its bronze line. A pass counts (toward the climb, or as the final pass) only with one.
 */
export function passAccuracy(steps: number, wrong: number, off: number): Medal | null {
  const steady = accuracyMedal(steps, off) ?? (off <= Math.floor(PULSE_RULES.longOff * steps) ? 'bronze' : null);
  return lowerMedal(accuracyMedal(steps, wrong), steady);
}

/**
 * The medal of a counted final pass (rule 13, d372): the lower of the target's share of the written tempo and the pass's
 * accuracy (`passAccuracy`: its wrong keys and its steadiness, the steps off the beat).
 */
export function tempoMedal(targetPercent: number, accuracy: Medal | null, rules: Pick<AutotrainRules, 'bronzeFrom' | 'silverFrom'>): Medal | null {
  return lowerMedal(shareMedal(targetPercent, rules), accuracy);
}
