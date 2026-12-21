import type { Medal } from '../learn/progress';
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
 * The medal of a counted final pass (rule 13, d372): the lower of the target's share of the written tempo and the pass's
 * steadiness, the lowest Pulse medal of its bars.
 */
export function tempoMedal(targetPercent: number, barMedals: readonly (Medal | null)[], rules: Pick<AutotrainRules, 'bronzeFrom' | 'silverFrom'>): Medal | null {
  const medals = barMedals.filter((m): m is Medal => m !== null);
  const share = shareMedal(targetPercent, rules);
  // a pass with no bar measured for steadiness (rests and held notes only) takes the share's medal
  if (medals.length === 0) return share;
  return lowerMedal(share, medals.reduce((a, b) => (RANK[b] < RANK[a] ? b : a)));
}
