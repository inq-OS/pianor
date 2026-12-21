import type { AutotrainRules } from './rules';
import type { TempoVerdict } from './verdict';

/** The bars the struggle rule looks back over (ft_1_35 rule 8). */
export const STRUGGLE_WINDOW = 4;

/** A bar that loses the pace: a stop, uneven by Pulse's bands, or slower than the pass tempo allows. A wrong key is the fix's. */
const lost = (v: TempoVerdict | null): boolean => v === 'stop' || v === 'uneven' || v === 'slow';

/**
 * The one struggle rule (ft_1_35 rule 8; the close-ups of ft_1_38 cite it): over the bars played so far in order, the student
 * clearly struggles when the last one has a stop, or when `struggleBars` bars of the last four lost the pace. Gives the places
 * (indices into `recent`) of the bars that lost it within those four, or null: one uneven bar alone is a wobble (d281).
 */
export function struggle(recent: readonly (TempoVerdict | null)[], rules: Pick<AutotrainRules, 'struggleBars'>): number[] | null {
  const from = Math.max(0, recent.length - STRUGGLE_WINDOW);
  const at: number[] = [];
  for (let i = from; i < recent.length; i++) if (lost(recent[i]!)) at.push(i);
  const stopped = recent.length > 0 && recent.at(-1) === 'stop';
  return stopped || at.length >= rules.struggleBars ? at : null;
}
