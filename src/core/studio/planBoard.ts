/**
 * The edits of the studio's plans desk (ft_1_43 rule 5) on a plan of the teacher's (core_16): boxes added after another or
 * between two, taken out, put in a unit; one said to come after another, a loop refused with the loop named. Each returns a
 * new plan (undo keeps the old one, rule 8). A plan being written may still lack something (`planLacks`); it is given to a
 * student only once it lacks nothing. Pure: no DOM; where the boxes stand is the desk's to lay out.
 */
import { findLoop } from '../knowledge/topics';
import { PLAN_ROUNDS_MAX, PLAN_TITLE_MAX, checkPlan, dependencies, type Plan, type PlanLink, type PlanNode, type PlanRefs } from '../plans/plan';
import { reviewTopics } from '../plans/review';
import { freeId, rememberGone, type Studio } from './studio';

/** What a box stands for: a kind of the plan's, and what it names. */
export type NewBox = Pick<PlanNode, 'kind' | 'ref' | 'plays' | 'prize'>;
/**
 * Where a new box goes: after a box (into it, when that is a unit), before all that came after that box unless it begins a
 * `branch` beside them; between two joined ones; or by itself.
 */
export type Place = { readonly after: string; readonly branch?: boolean } | { readonly between: Pick<PlanLink, 'from' | 'to'> } | null;

const isLink = (a: Pick<PlanLink, 'from' | 'to'>) => (b: PlanLink) => a.from === b.from && a.to === b.to;
const withoutUnit = (box: PlanNode): PlanNode => {
  const free = { ...box };
  delete free.group;
  return free;
};
export const boxOf = (plan: Plan, id: string): PlanNode | undefined => plan.nodes.find((n) => n.id === id);

/** `box` put in the plan at `place`, right after that box in the plan's order (which settles what is suggested first). */
export function addBox(plan: Plan, box: NewBox, place: Place): { plan: Plan; id: string } {
  const base = box.ref ?? (box.kind === 'group' ? 'unit' : box.kind);
  let id = base;
  for (let n = 2; boxOf(plan, id); n++) id = `${base}-${n}`;
  const beside = place === null ? undefined : boxOf(plan, 'after' in place ? place.after : place.between.from);
  // a unit never stands in a unit: one is added after the unit the chosen box is in
  const inside = box.kind === 'group' ? undefined : beside?.kind === 'group' ? (place && 'after' in place ? beside.id : undefined) : beside?.group;
  const from = beside && (box.kind === 'group' && beside.group !== undefined ? beside.group : beside.id);
  const node: PlanNode = { id, ...box, ...(inside === undefined ? {} : { group: inside }) };
  const at = beside ? Math.max(...plan.nodes.map((n, i) => (n.id === from || n.group === from ? i : -1))) + 1 : plan.nodes.length;
  const nodes = [...plan.nodes.slice(0, at), node, ...plan.nodes.slice(at)];
  if (!place || from === undefined || inside === from) return { plan: { ...plan, nodes }, id };
  if ('after' in place) {
    const rest = place.branch ? plan.links : plan.links.map((l) => (l.from === from ? { ...l, from: id } : l));
    return { plan: { ...plan, nodes, links: [...rest, { from, to: id, kind: 'needs' }] }, id };
  }
  const links = plan.links.flatMap((l): PlanLink[] => (isLink(place.between)(l) ? [{ from: l.from, to: id, kind: 'needs' }, { ...l, from: id }] : [l]));
  return { plan: { ...plan, nodes, links }, id };
}

/** Whether something already comes after where a box put at `place` would go, so it can stand in the line or beside it. */
export function hasNext(plan: Plan, place: Place, kind: PlanNode['kind'] = 'lesson'): boolean {
  if (!place || !('after' in place)) return false;
  const beside = boxOf(plan, place.after);
  if (beside?.kind === 'group' && kind !== 'group') return false;
  return plan.links.some((l) => l.from === (kind === 'group' ? beside?.group ?? place.after : place.after));
}

/** The boxes of a unit nothing in it stands before, or after. */
const edge = (plan: Plan, unit: string, side: 'first' | 'last'): string[] => {
  const inside = plan.nodes.filter((n) => n.group === unit).map((n) => n.id);
  return inside.filter((id) => !plan.links.some((l) => (side === 'first' ? l.to === id && inside.includes(l.from) : l.from === id && inside.includes(l.to))));
};

/**
 * The box taken out, what came after it now after what it came after. A unit taken out leaves its boxes on the board in the
 * order they had: its first ones after what the unit came after, and what came after the unit after its last ones.
 */
export function removeBox(plan: Plan, id: string): Plan {
  if (plan.nodes.some((n) => n.group === id)) {
    const first = edge(plan, id, 'first'), last = edge(plan, id, 'last');
    const ways = plan.links.flatMap((l): PlanLink[] => {
      const from = l.from === id ? last : [l.from], to = l.to === id ? first : [l.to];
      return l.from === id || l.to === id ? from.flatMap((a) => to.map((b) => ({ ...l, from: a, to: b }))) : [l];
    });
    const links = ways.filter((l, i) => ways.findIndex(isLink(l)) === i);
    return { ...plan, links, nodes: plan.nodes.flatMap((n) => (n.id === id ? [] : [n.group === id ? withoutUnit(n) : n])) };
  }
  const before = plan.links.filter((l) => l.to === id && l.from !== id), after = plan.links.filter((l) => l.from === id && l.to !== id);
  const links = plan.links.filter((l) => l.from !== id && l.to !== id);
  for (const a of before) for (const b of after) if (!links.some(isLink({ from: a.from, to: b.to }))) links.push({ ...b, from: a.from });
  return { ...plan, nodes: plan.nodes.filter((n) => n.id !== id), links };
}

/** A unit taken out with all it holds. */
export const removeUnit = (plan: Plan, id: string): Plan => removeBox(plan.nodes.filter((n) => n.group === id).reduce((p, n) => removeBox(p, n.id), plan), id);

/** The box `id` trades places with when moved a step earlier or later: the nearest one linked to it that stands in the same unit; null, none. */
export function neighbour(plan: Plan, id: string, way: 'earlier' | 'later'): string | null {
  const unit = boxOf(plan, id)?.group;
  const linked = new Set(plan.links.flatMap((l) => (way === 'earlier' ? (l.to === id ? [l.from] : []) : l.from === id ? [l.to] : [])));
  return plan.nodes.find((n) => linked.has(n.id) && n.group === unit)?.id ?? null;
}

/** The box a step earlier or later: it and its neighbour trade places, the ways staying as they are drawn. */
export function moveBox(plan: Plan, id: string, way: 'earlier' | 'later'): Joined {
  const other = neighbour(plan, id, way);
  if (other === null) return { plan, loop: null };
  const swap = (at: string) => (at === id ? other : at === other ? id : at);
  return unlessLoop(plan, { ...plan, nodes: plan.nodes.map((n) => boxOf(plan, swap(n.id))!), links: plan.links.map((l) => ({ ...l, from: swap(l.from), to: swap(l.to) })) });
}

/** What a link or a unit came to: the plan with it, or as it was with the loop it would close (its boxes, the first again at the end). */
export interface Joined { readonly plan: Plan; readonly loop: readonly string[] | null }

function unlessLoop(plan: Plan, next: Plan): Joined {
  const loop = findLoop(next.nodes.map((n) => n.id), dependencies(next));
  return loop ? { plan, loop } : { plan: next, loop: null };
}

/** `to` comes after `from`; what is so already changes nothing. */
export function joinBoxes(plan: Plan, from: string, to: string): Joined {
  if (from === to || !boxOf(plan, from) || !boxOf(plan, to) || plan.links.some((l) => isLink({ from, to })(l) && l.kind === 'needs')) return { plan, loop: null };
  // a unit already waits for what it holds, and what it holds for what the unit comes after
  if (boxOf(plan, from)!.group === to || boxOf(plan, to)!.group === from) return { plan, loop: [from, to, from] };
  return unlessLoop(plan, { ...plan, links: [...plan.links.filter((l) => !isLink({ from, to })(l)), { from, to, kind: 'needs' }] });
}

export const partBoxes = (plan: Plan, from: string, to: string): Plan => ({ ...plan, links: plan.links.filter((l) => !isLink({ from, to })(l)) });

/** The test on the way from one box to the next (core_16 rule 2): the next is suggested once it is passed; null, none. */
export const setWayTest = (plan: Plan, from: string, to: string, test: string | null): Plan => ({ ...plan, links: plan.links.map((l) => {
  if (!isLink({ from, to })(l)) return l;
  const bare = { ...l };
  delete bare.test;
  return test === null ? bare : { ...bare, test };
}) });

/**
 * The box moved to the end of the unit `unit`, or out of its unit to stand after it (null). What stood before and after it is
 * joined where it was, so its own ways never keep it from moving.
 */
export function setUnit(plan: Plan, id: string, unit: string | null): Plan {
  const box = boxOf(plan, id);
  if (!box || box.kind === 'group' || (box.group ?? null) === unit) return plan;
  const rest = removeBox(plan, id), last = unit === null ? box.group : edge(rest, unit, 'last').at(-1);
  const at = Math.max(...rest.nodes.map((n, i) => (n.id === (unit ?? box.group) || n.group === (unit ?? box.group) ? i : -1))) + 1;
  const moved = unit === null ? withoutUnit(box) : { ...withoutUnit(box), group: unit };
  return { ...rest, nodes: [...rest.nodes.slice(0, at), moved, ...rest.nodes.slice(at)], links: last === undefined ? rest.links : [...rest.links, { from: last, to: id, kind: 'needs' }] };
}

/** The box under a name of the teacher's; an empty one calls it by what it stands for again. */
export const nameBox = (plan: Plan, id: string, name: string): Plan => ({ ...plan, nodes: plan.nodes.map((n) => {
  if (n.id !== id) return n;
  const bare = { ...n };
  delete bare.title;
  const title = name.trim().slice(0, PLAN_TITLE_MAX).trim();
  return title === '' ? bare : { ...bare, title };
}) });

export const setRounds = (plan: Plan, id: string, rounds: number): Plan => ({ ...plan, nodes: plan.nodes.map((n) => (n.id === id && n.kind === 'trainer' ? { ...n, plays: Math.min(PLAN_ROUNDS_MAX, Math.max(1, Math.round(rounds) || 1)) } : n)) });

/** Why a box, or the whole plan, keeps the plan from being given. */
export interface PlanLack { readonly id: string | null; readonly why: 'nothing' | 'emptyUnit' | 'prizeFirst' | 'reviewFirst' | 'gone' }

/** What a plan lacks before it can be given: something in it, a box in each unit, something before each prize, a lesson that makes cards for each review, and what each box names. */
export function planLacks(plan: Plan, refs: PlanRefs = {}): PlanLack[] {
  if (!plan.nodes.some((n) => n.kind !== 'group' && n.kind !== 'milestone')) return [{ id: null, why: 'nothing' }];
  const known: Partial<Record<PlanNode['kind'], ReadonlySet<string> | undefined>> = { lesson: refs.lessons, piece: refs.pieces, test: refs.tests };
  const waits = dependencies(plan);
  return plan.nodes.flatMap(({ id, kind, ref }): PlanLack[] => {
    if (kind === 'group' && !plan.nodes.some((n) => n.group === id)) return [{ id, why: 'emptyUnit' }];
    if (kind === 'milestone' && waits.get(id)!.length === 0) return [{ id, why: 'prizeFirst' }];
    if (kind === 'review' && refs.cards && reviewTopics(plan, id, (l) => (refs.cards!.has(l) ? l : undefined)).length === 0) return [{ id, why: 'reviewFirst' }];
    if (ref !== undefined && known[kind] && !known[kind].has(ref)) return [{ id, why: 'gone' }];
    return [];
  });
}

/** Whether the plan can be given: it lacks nothing and passes the plan's own checks. */
export function canGive(plan: Plan, refs: PlanRefs = {}): boolean {
  if (planLacks(plan, refs).length > 0) return false;
  try {
    checkPlan(plan, refs);
    return true;
  } catch {
    return false;
  }
}

export const studioPlan = (studio: Studio, id: string): Plan | null => studio.plans?.find((p) => p.id === id) ?? null;

/** A new plan of the teacher's, last in the list: empty, or a copy of a shipped one, called `title`. */
export function newPlan(studio: Studio, title: string, from?: Plan): Studio {
  const copied = from ? { nodes: structuredClone(from.nodes), links: structuredClone(from.links), template: from.id, ...(from.version === undefined ? {} : { templateVersion: from.version }) } : { nodes: [], links: [] };
  const plan: Plan = { schemaVersion: 1, id: freeId(studio, 'my-plan'), title: title.trim().slice(0, PLAN_TITLE_MAX).trim(), ...copied };
  return { ...studio, plans: [...(studio.plans ?? []), plan] };
}

export const editPlan = (studio: Studio, id: string, change: (plan: Plan) => Plan): Studio => ({ ...studio, plans: (studio.plans ?? []).map((p) => (p.id === id ? change(p) : p)) });

/** The plan under another name; an empty one keeps the name it has. */
export function namePlan(studio: Studio, id: string, name: string): Studio {
  const title = name.trim().slice(0, PLAN_TITLE_MAX).trim();
  return title === '' ? studio : editPlan(studio, id, (plan) => ({ ...plan, title }));
}

/** The studio without the plan; a student it was given to keeps the copy given. Its id is never another plan's. */
export const removePlan = (studio: Studio, id: string): Studio => rememberGone(studio, { ...studio, plans: (studio.plans ?? []).filter((p) => p.id !== id) });
