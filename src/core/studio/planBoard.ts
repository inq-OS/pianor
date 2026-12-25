/**
 * The edits of the studio's plans desk (ft_1_43 rule 5) on a plan of the teacher's (core_16): boxes added after another or
 * between two, taken out, put in a unit; one said to come after another, a loop refused with the loop named. Each returns a
 * new plan (undo keeps the old one, rule 8). A plan being written may still lack something (`planLacks`); it is given to a
 * student only once it lacks nothing. Pure: no DOM; where the boxes stand is the desk's to lay out.
 */
import { findLoop } from '../knowledge/topics';
import { PLAN_ROUNDS_MAX, PLAN_TITLE_MAX, checkPlan, dependencies, type Plan, type PlanLink, type PlanNode, type PlanRefs } from '../plans/plan';
import { freeId, rememberGone, type Studio } from './studio';

/** What a box stands for: a kind of the plan's, and what it names. */
export type NewBox = Pick<PlanNode, 'kind' | 'ref' | 'plays' | 'prize'>;
/** Where a new box goes: after a box (into it, when that is a unit), between two joined ones, or by itself. */
export type Place = { readonly after: string } | { readonly between: Pick<PlanLink, 'from' | 'to'> } | null;

const isLink = (a: Pick<PlanLink, 'from' | 'to'>) => (b: PlanLink) => a.from === b.from && a.to === b.to;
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
  const at = beside ? Math.max(...plan.nodes.map((n, i) => (n.id === beside.id || (inside === beside.id && n.group === inside) ? i : -1))) + 1 : plan.nodes.length;
  const nodes = [...plan.nodes.slice(0, at), node, ...plan.nodes.slice(at)];
  if (!place || from === undefined || inside === from) return { plan: { ...plan, nodes }, id };
  if ('after' in place) return { plan: { ...plan, nodes, links: [...plan.links, { from, to: id, kind: 'needs' }] }, id };
  const links = plan.links.flatMap((l): PlanLink[] => (isLink(place.between)(l) ? [{ from: l.from, to: id, kind: 'needs' }, { ...l, from: id }] : [l]));
  return { plan: { ...plan, nodes, links }, id };
}

/** The box taken out, what came after it now after what it came after; a unit taken out leaves its boxes on the board. */
export function removeBox(plan: Plan, id: string): Plan {
  const before = plan.links.filter((l) => l.to === id && l.from !== id), after = plan.links.filter((l) => l.from === id && l.to !== id);
  const links = plan.links.filter((l) => l.from !== id && l.to !== id);
  for (const a of before) for (const b of after) if (!links.some(isLink({ from: a.from, to: b.to }))) links.push({ ...b, from: a.from });
  const nodes = plan.nodes.filter((n) => n.id !== id).map((n) => {
    if (n.group !== id) return n;
    const free = { ...n };
    delete free.group;
    return free;
  });
  return { ...plan, nodes, links };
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

/** The box in the unit `unit`, or in none. */
export function setUnit(plan: Plan, id: string, unit: string | null): Joined {
  const next = plan.nodes.map((n) => {
    if (n.id !== id) return n;
    const free = { ...n };
    delete free.group;
    return unit === null ? free : { ...free, group: unit };
  });
  return unlessLoop(plan, { ...plan, nodes: next });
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
export interface PlanLack { readonly id: string | null; readonly why: 'nothing' | 'emptyUnit' | 'prizeFirst' | 'gone' }

/** What a plan lacks before it can be given: something in it, a box in each unit, something before each prize, and what each box names. */
export function planLacks(plan: Plan, refs: PlanRefs = {}): PlanLack[] {
  if (!plan.nodes.some((n) => n.kind !== 'group' && n.kind !== 'milestone')) return [{ id: null, why: 'nothing' }];
  const known: Partial<Record<PlanNode['kind'], ReadonlySet<string> | undefined>> = { lesson: refs.lessons, piece: refs.pieces, test: refs.tests };
  const waits = dependencies(plan);
  return plan.nodes.flatMap(({ id, kind, ref }): PlanLack[] => {
    if (kind === 'group' && !plan.nodes.some((n) => n.group === id)) return [{ id, why: 'emptyUnit' }];
    if (kind === 'milestone' && waits.get(id)!.length === 0) return [{ id, why: 'prizeFirst' }];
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
