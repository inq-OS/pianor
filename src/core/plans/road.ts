/**
 * The student's road (core_16 rules 3 to 5): a pure function of a checked plan and what the player has done, marking each
 * node `done`, `ready` (its needs done), `suggested` (the one ready node to take next), `due` (its due day reached), `ahead`
 * (done before its needs: it keeps its medal, and counts for the plan once its needs are done, the soft gate) or `open`.
 * A test node is done once its test is passed; a needs link that carries a test is crossed once the node before it is done and
 * the test is passed, so the node after it is suggested only then (rule 2), and a link's ready test can be the step suggested.
 * A milestone is done when what it needs is done. There is no locked state: every node opens at any time, whatever the road
 * says (d305), and a test is taken again at any time. Pure: no DOM, no engine.
 */
import { effectiveNeeds, type NodeKind, type Plan } from './plan';

export const ROAD_STATES = ['done', 'ready', 'suggested', 'due', 'ahead', 'open'] as const;
export type RoadState = (typeof ROAD_STATES)[number];

/** What the player has done, as the caller reads it. Every field may be left out. */
export interface RoadProgress {
  /** Each lesson's medal by lesson id (the knowledge document's `medals`); any medal makes a lesson node done, unless the teacher grades it. */
  readonly medals?: Readonly<Record<string, unknown>>;
  /** The lesson nodes the teacher grades, by node id: whether the teacher's mark has passed them. For these the medal does not count. */
  readonly teacher?: Readonly<Record<string, boolean>>;
  /** The ids of the piece, test, review and trainer nodes the caller found done (a piece retained at its level, a test passed, a review answered, a trainer's rounds played). */
  readonly done?: ReadonlySet<string>;
  /** Due days by node id, as ISO days (`YYYY-MM-DD`), from assignments and recall. */
  readonly due?: Readonly<Record<string, string>>;
  /** Today as an ISO day; with none, no node is due. */
  readonly today?: string;
  /**
   * The ids of the test specs passed (`testsPassed` in `src/core/knowledge/assessment.ts`): a test node whose ref is one is
   * done, and a needs link carrying one is crossed.
   */
  readonly tests?: ReadonlySet<string>;
}

/** A needs link's test: `passed`, `ready` (the node before it done), `suggested` (the one step to take next) or `open`. */
export const LINK_TEST_STATES = ['passed', 'ready', 'suggested', 'open'] as const;
export type LinkTestState = (typeof LINK_TEST_STATES)[number];

export interface RoadTest {
  readonly from: string;
  readonly to: string;
  /** The test spec's id. */
  readonly test: string;
  readonly state: LinkTestState;
}

export interface RoadNode {
  readonly id: string;
  readonly kind: NodeKind;
  readonly ref?: string;
  readonly state: RoadState;
}

export interface Road {
  /** Every node of the plan, in the plan's order. */
  readonly nodes: readonly RoadNode[];
  /** The suggested node's id, or null when no node is ready or the step to take next is a link's test. */
  readonly suggested: string | null;
  /** The test of every needs link that carries one, in the plan's order of links. */
  readonly tests: readonly RoadTest[];
  /** The link's test to take next, when it comes before every ready node; then `suggested` is null. */
  readonly suggestedTest: RoadTest | null;
}

/** The road over `plan`, which must have passed `checkPlan`. */
export function road(plan: Plan, progress: RoadProgress = {}): Road {
  const needs = effectiveNeeds(plan);
  const byId = new Map(plan.nodes.map((n) => [n.id, n]));
  const members = new Map<string, string[]>();
  for (const node of plan.nodes) if (node.group !== undefined) members.set(node.group, [...(members.get(node.group) ?? []), node.id]);

  // the node's own work, apart from its needs: null for a milestone or a group, which have none of their own
  const ownWork = (id: string): boolean | null => {
    const node = byId.get(id)!;
    switch (node.kind) {
      case 'lesson':
        return progress.teacher?.[id] ?? (node.ref !== undefined && progress.medals?.[node.ref] !== undefined);
      case 'test':
        return (progress.done?.has(id) ?? false) || (node.ref !== undefined && (progress.tests?.has(node.ref) ?? false));
      case 'piece':
      case 'review':
      case 'helper':
      case 'trainer':
        return progress.done?.has(id) ?? false;
      case 'milestone':
      case 'group':
        return null;
    }
  };

  // done for the plan: its own work, its needs and, for a group, the nodes it holds, each done for the plan (the soft gate)
  const counted = new Map<string, boolean>();
  const countsDone = (id: string): boolean => {
    const known = counted.get(id);
    if (known !== undefined) return known;
    const result = ownWork(id) !== false && needsDone(id) && (members.get(id) ?? []).every(countsDone);
    counted.set(id, result);
    return result;
  };
  // a needs link that carries a test is crossed once the test is passed, as well as the node before it done (rule 2)
  const passed = (test: string) => progress.tests?.has(test) ?? false;
  const testsInto = linkTestsInto(plan);
  const needsDone = (id: string): boolean => needs.get(id)!.every(countsDone) && testsInto.get(id)!.every(passed);

  const reached = (id: string): boolean => {
    const day = progress.due?.[id];
    return day !== undefined && progress.today !== undefined && day <= progress.today;
  };
  const stateOf = (id: string): RoadState => {
    if (countsDone(id)) return 'done';
    if (ownWork(id) === true) return 'ahead';
    if (reached(id)) return 'due';
    return needsDone(id) ? 'ready' : 'open';
  };
  const nodes = plan.nodes.map((n) => ({ id: n.id, kind: n.kind, ...(n.ref === undefined ? {} : { ref: n.ref }), state: stateOf(n.id) }));

  const linkState = (from: string, test: string): LinkTestState => (passed(test) ? 'passed' : countsDone(from) ? 'ready' : 'open');
  const tests: RoadTest[] = plan.links.flatMap((l) => (l.kind === 'needs' && l.test !== undefined ? [{ from: l.from, to: l.to, test: l.test, state: linkState(l.from, l.test) }] : []));

  // the ready node in the lowest group, then the earliest due day, then the plan's order; a group or milestone is not taken.
  // A link's ready test stands just before the node it leads to, in that node's group and with its due day.
  const rankOf = groupRanks(plan);
  const orderOf = new Map(plan.nodes.map((n, i) => [n.id, i]));
  const nodeCandidates = plan.nodes
    .map((node, order) => ({ id: node.id, order, test: -1, state: nodes[order]!.state, kind: node.kind }))
    .filter((c) => (c.state === 'ready' || c.state === 'due') && needsDone(c.id) && c.kind !== 'group' && c.kind !== 'milestone')
    .map(({ id, order, test }) => ({ id, order, test }));
  const testCandidates = tests.flatMap((t, test) => (t.state === 'ready' ? [{ id: t.to, order: orderOf.get(t.to)! - 0.5, test }] : []));
  const candidates = [...nodeCandidates, ...testCandidates];
  candidates.sort(
    (a, b) =>
      compareRanks(rankOf(a.id), rankOf(b.id)) ||
      (progress.due?.[a.id] ?? '\uffff').localeCompare(progress.due?.[b.id] ?? '\uffff') ||
      a.order - b.order,
  );
  const first = candidates[0];
  const suggested = first && first.test < 0 ? first.id : null;
  const testIndex = first && first.test >= 0 ? first.test : -1;
  const roadTests = tests.map((t, i) => (i === testIndex ? { ...t, state: 'suggested' as const } : t));
  return {
    nodes: nodes.map((n) => (n.id === suggested ? { ...n, state: 'suggested' } : n)),
    suggested,
    tests: roadTests,
    suggestedTest: testIndex >= 0 ? roadTests[testIndex]! : null,
  };
}

/** The tests on the needs links into each node and into every group holding it, by node id. */
function linkTestsInto(plan: Plan): Map<string, string[]> {
  const own = new Map<string, string[]>();
  for (const link of plan.links) if (link.kind === 'needs' && link.test !== undefined) own.set(link.to, [...(own.get(link.to) ?? []), link.test]);
  const groupOf = new Map(plan.nodes.map((n) => [n.id, n.group]));
  return new Map(plan.nodes.map((node) => {
    const all: string[] = [];
    for (let at: string | undefined = node.id; at !== undefined; at = groupOf.get(at)) all.push(...(own.get(at) ?? []));
    return [node.id, all];
  }));
}

/**
 * Where a node sits among the groups: the plan's index of each group holding it, outermost first. `AX-3 provisional:` a node
 * in no group comes after every group.
 */
function groupRanks(plan: Plan): (id: string) => readonly number[] {
  const groupOf = new Map(plan.nodes.map((n) => [n.id, n.group]));
  const index = new Map(plan.nodes.map((n, i) => [n.id, i]));
  return (id) => {
    const chain: number[] = [];
    for (let at = groupOf.get(id); at !== undefined; at = groupOf.get(at)) chain.unshift(index.get(at)!);
    return chain.length > 0 ? chain : [Infinity];
  };
}

function compareRanks(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return a.length - b.length;
}
