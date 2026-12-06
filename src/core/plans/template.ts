/**
 * Templates and the starter (core_16 rule 7). A template is a plan in `content/curricula/` with a `version` and a `fit`: the
 * ages and levels it suits, its weeks and its goal. The starter takes who the player is (an age, a level, or both), how many
 * weeks the teacher has and the goal, and picks the template nearest by a stated distance; a copy is the teacher's own plan,
 * tagged with the template and version it came from. Pure: no DOM, no engine.
 */
import { loadPlan, type Plan, type PlanRefs, type TemplateFit, type TemplateGoal } from './plan';

/** A plan that is a template: it has a version and a fit. */
export type Template = Plan & { readonly version: number; readonly fit: TemplateFit };

export function isTemplate(plan: Plan): plan is Template {
  return plan.version !== undefined && plan.fit !== undefined;
}

/** A template from content, validated and checked like any plan; one with no version or no fit is refused. */
export function loadTemplate(json: unknown, refs: PlanRefs = {}): Template {
  const plan = loadPlan(json, refs);
  if (!isTemplate(plan)) throw new Error(`template ${plan.id}: a template names its version and its fit`);
  return plan;
}

/** What the teacher gives the starter. */
export interface TemplateWish {
  /** The player's age in years, if known. */
  readonly age?: number;
  /** The player's level, if known. */
  readonly level?: number;
  readonly weeks: number;
  readonly goal: TemplateGoal;
}

/**
 * `AX-3 provisional:` the distance is the sum of three terms, 0 for a perfect fit:
 * - who: the years an age lies outside the template's ages, over `AGE_YEARS_PER_UNIT`, plus the levels a level lies outside
 *   its levels (inside a range counts 0; an age or level not given counts 0);
 * - weeks: the difference in weeks over the larger of the two, 0 to 1;
 * - goal: 0 when equal, `GOAL_MISS` otherwise.
 */
export const AGE_YEARS_PER_UNIT = 5;
export const GOAL_MISS = 1;

export interface TemplateDistance {
  readonly who: number;
  readonly weeks: number;
  readonly goal: number;
  readonly total: number;
}

const outside = (value: number | undefined, [from, to]: readonly [number, number]) =>
  value === undefined ? 0 : value < from ? from - value : value > to ? value - to : 0;

export function templateDistance(fit: TemplateFit, wish: TemplateWish): TemplateDistance {
  const who = outside(wish.age, fit.ages) / AGE_YEARS_PER_UNIT + outside(wish.level, fit.levels);
  const weeks = Math.abs(fit.weeks - wish.weeks) / Math.max(fit.weeks, wish.weeks);
  const goal = fit.goal === wish.goal ? 0 : GOAL_MISS;
  return { who, weeks, goal, total: who + weeks + goal };
}

/** The template nearest the wish and its distance; a tie goes to the lower id; none when there are no templates. */
export function nearestTemplate(
  templates: readonly Template[],
  wish: TemplateWish,
): { template: Template; distance: TemplateDistance } | undefined {
  let best: { template: Template; distance: TemplateDistance } | undefined;
  for (const template of templates) {
    const distance = templateDistance(template.fit, wish);
    if (!best || distance.total < best.distance.total || (distance.total === best.distance.total && template.id < best.template.id)) {
      best = { template, distance };
    }
  }
  return best;
}

/**
 * The teacher's own plan copied from a template: the same nodes and links under a new id, tagged with the template and its
 * version, and no longer a template itself (no fit, no version). The new id must differ from the template's and from
 * `takenIds`, and be a plan id.
 */
export function copyTemplate(template: Template, id: string, takenIds: readonly string[] = []): Plan {
  if (id === template.id || takenIds.includes(id)) throw new Error(`plan ${id}: the id is taken`);
  return loadPlan({
    schemaVersion: 1,
    id,
    nodes: structuredClone(template.nodes),
    links: structuredClone(template.links),
    template: template.id,
    templateVersion: template.version,
  });
}
