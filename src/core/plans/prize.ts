/**
 * A plan's prizes (core_16 rules 1 and 4, slice 3): a milestone may name a prize, an item of `content/items/items.json`, and
 * it is earned once the road counts the milestone done, that is once what it needs is done (the soft gate included, so a
 * node raced ahead earns nothing the plan gives, AX-1).  Each prize names what was played to earn it (AX-2.2). The
 * room puts them into the backpack (ft_1_20) with `givePrizes`. Pure: no DOM, no engine.
 */
import { effectiveNeeds, type Plan } from './plan';
import type { Road } from './road';

export interface EarnedPrize {
  /** The milestone's node id. */
  readonly milestone: string;
  /** The item id of its prize. */
  readonly prize: string;
  /** The nodes it needed, its own and its groups', as the plan names them: what was played to earn it. */
  readonly earnedBy: readonly string[];
}

/** The prizes of the milestones `road` (the road over `plan`) counts done, in the plan's order. */
export function earnedPrizes(plan: Plan, road: Road): EarnedPrize[] {
  const done = new Set(road.nodes.filter((n) => n.state === 'done').map((n) => n.id));
  const needs = effectiveNeeds(plan);
  return plan.nodes.flatMap((n) =>
    n.kind === 'milestone' && n.prize !== undefined && done.has(n.id) ? [{ milestone: n.id, prize: n.prize, earnedBy: needs.get(n.id)! }] : [],
  );
}

/** The prizes earned that are not among `held` (the student's items): what the backpack would take. */
export function newPrizes(earned: readonly EarnedPrize[], held: Iterable<string>): EarnedPrize[] {
  const have = new Set(held);
  return earned.filter((p) => !have.has(p.prize));
}

/**
 * The student's items with every prize the roads have earned and they do not hold added, in the roads' order; a prize the
 * item catalogue (`known`) lacks is never written into a save. The same list when nothing is new. An item never leaves the
 * world's items, so a prize is given once.
 */
export function givePrizes(items: readonly string[], roads: readonly { readonly plan: Plan; readonly road: Road }[], known: ReadonlySet<string>): readonly string[] {
  const fresh = newPrizes(roads.flatMap((r) => earnedPrizes(r.plan, r.road)), items).filter((p) => known.has(p.prize)).map((p) => p.prize);
  return fresh.length === 0 ? items : [...items, ...new Set(fresh)];
}
