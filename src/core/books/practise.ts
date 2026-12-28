/** Which number of an old teaching book to play after a lesson (ft_1_59 rule 12). Pure: no DOM, no engine. */
import { stretch } from '../difficulty';

/** A number that practises the lesson: what it asks on each ladder and whether the student learned it. */
export interface PractiseOffer {
  readonly demand: Readonly<Record<string, number>>;
  readonly learned: boolean;
}

/**
 * The number offered at a lesson's end, of those that practise it, given the most telling first (`numbersOfLessons`): the
 * first not learned that is at most one level above the student on one ladder (as `nextNumber`), else the one not learned
 * that asks least above them; with all learned, the same of the learned ones. Null for a lesson no number practises.
 */
export function numberToPractise<T extends PractiseOffer>(offers: readonly T[], levels: Readonly<Record<string, number>>): T | null {
  const open = offers.filter((o) => !o.learned), left = open.length > 0 ? open : offers;
  const above = left.map((o) => stretch(o.demand, levels).reduce((sum, s) => sum + s.by, 0));
  const near = above.findIndex((by) => by <= 1);
  return left[near >= 0 ? near : above.indexOf(Math.min(...above))] ?? null;
}
