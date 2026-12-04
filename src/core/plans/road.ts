/**
 * The student's road (core_16 rules 3 to 5): a pure function of a checked plan and what the player has done, marking each
 * node `done`, `ready` (its needs done), `suggested` (the one ready node to take next), `due` (its due day reached), `ahead`
 * (done before its needs: it keeps its medal, and counts for the plan once its needs are done, the soft gate) or `open`.
 * There is no locked state: every node opens at any time, whatever the road says (d305). Pure: no DOM, no engine.
 */
import { effectiveNeeds, type NodeKind, type Plan } from './plan';

export const ROAD_STATES = ['done', 'ready', 'suggested', 'due', 'ahead', 'open'] as const;
export type RoadState = (typeof ROAD_STATES)[number];

/** What the player has done, as the caller reads it. Every field may be left out. */
export interface RoadProgress {
  /** Each lesson's medal by lesson id (the knowledge document's `medals`); any medal makes a lesson node done. */
  readonly medals?: Readonly<Record<string, unknown>>;
  /** The ids of the piece, test and review nodes the caller found done (a piece retained at its level, a test passed, a review answered). */
  readonly done?: ReadonlySet<string>;
  /** Due days by node id, as ISO days (`YYYY-MM-DD`), from assignments and recall. */
  readonly due?: Readonly<Record<string, string>>;
  /** Today as an ISO day; with none, no node is due. */
  readonly today?: string;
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
  /** The suggested node's id, or null when no node is ready. */
  readonly suggested: string | null;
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
        return node.ref !== undefined && progress.medals?.[node.ref] !== undefined;
      case 'piece':
      case 'test':
      case 'review':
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
  const needsDone = (id: string): boolean => needs.get(id)!.every(countsDone);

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

  // the ready node in the lowest group, then the earliest due day, then the plan's order; a group or milestone is not taken
  const rankOf = groupRanks(plan);
  const candidates = plan.nodes
    .map((node, order) => ({ node, order, state: nodes[order]!.state }))
    .filter((c) => (c.state === 'ready' || c.state === 'due') && needsDone(c.node.id) && c.node.kind !== 'group' && c.node.kind !== 'milestone');
  candidates.sort(
    (a, b) =>
      compareRanks(rankOf(a.node.id), rankOf(b.node.id)) ||
      (progress.due?.[a.node.id] ?? '￿').localeCompare(progress.due?.[b.node.id] ?? '￿') ||
      a.order - b.order,
  );
  const suggested = candidates[0]?.node.id ?? null;
  return { nodes: nodes.map((n) => (n.id === suggested ? { ...n, state: 'suggested' } : n)), suggested };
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
