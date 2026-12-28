/**
 * Assignments (core_16 rules 6 and 8; contract `Assignment` in `docs/architect/program-curriculum.md` section 3): a plan, or
 * one node of it, given to players, with the day it opens, the due day, a priority and how it is graded. They are kept in
 * the curriculum document beside the teacher's pieces, whose deadlines and priorities read as the piece nodes of the
 * player's default plan. An assignment counts from the day it opens: before that it is not on the road and its due day
 * counts for nothing, though its node can still be opened from the book; from its due day its node is `due` on the road.
 * Nothing is locked and nothing counts down (AX-1.2). Pure: no DOM, no engine.
 */
import { z } from 'zod';
import { storedDaySchema, type DayString } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { checkPlan, planSchema, type NodeKind, type Plan, type PlanNode } from './plan';

const day = storedDaySchema;

export const GRADINGS = ['medal', 'score', 'teacher', 'none'] as const;
export type Grading = (typeof GRADINGS)[number];

/** One assignment as the curriculum document keeps it (d069.3: an optional field of version 1). */
export const assignmentSchema = z
  .object({
    /** The plan's id. */
    plan: z.string().min(1),
    /** One node of the plan; absent, the whole plan. */
    node: z.string().min(1).exactOptional(),
    /** The players it is given to, by id. */
    players: z.array(z.string().min(1)),
    /** Or a named group of players on the install. */
    group: z.string().min(1).exactOptional(),
    /** The day it shows on the road and the telephone rings; absent, at once. */
    opens: day.exactOptional(),
    /** The day its node is due; absent, never. */
    due: day.exactOptional(),
    /** 1 to 10, as a curriculum piece's. */
    priority: z.int().min(1).max(10).exactOptional(),
    grading: z.enum(GRADINGS).exactOptional(),
  })
  .refine((a) => a.players.length > 0 || a.group !== undefined, 'an assignment names its players or a group');

export type Assignment = z.infer<typeof assignmentSchema>;

/** One plan on the player's road, as the curriculum document lists it; the per-player overrides come as optional fields. */
export const curriculumPlanSchema = z.object({
  plan: z.string().min(1),
  /**
   * The teacher's own plan, copied from a template (`copyTemplate`), held here until the studio document keeps it.
   * `AX-3 provisional:` core_16 slice 4 keeps a copy in the curriculum document; core_17's studio document takes it
   * over (TODO(R3) in core_16). Read with the plan's own checks (no loop, no unknown node; refs are not known
   * here), so a saved copy is as sound as one just made.
   */
  own: planSchema
    .superRefine((plan, ctx) => {
      try {
        checkPlan(plan);
      } catch (error) {
        ctx.addIssue({ code: 'custom', message: error instanceof Error ? error.message : String(error) });
      }
    })
    .exactOptional(),
});
export type CurriculumPlan = z.infer<typeof curriculumPlanSchema>;

/** The id of the player's default plan, whose piece nodes are the curriculum's pieces. Kept in saved assignments: frozen. */
export const DEFAULT_PLAN_ID = 'default';

/**
 * The player's default plan: the curriculum's pieces as piece nodes, each named by its piece id, ordered by deadline, the
 * higher priority first on the same day, then the curriculum's order. A piece listed twice is one node, at its first place
 * in that order. No links: the teacher's pieces need nothing of each other.
 */
export function defaultPlan(curriculum: Pick<Curriculum, 'pieces'>): Plan {
  const sorted = [...curriculum.pieces].sort((a, b) => a.deadline.localeCompare(b.deadline) || b.priority - a.priority);
  const nodes: PlanNode[] = [];
  for (const p of sorted) if (!nodes.some((n) => n.id === p.piece)) nodes.push({ id: p.piece, kind: 'piece', ref: p.piece });
  return { schemaVersion: 1, id: DEFAULT_PLAN_ID, nodes, links: [] };
}

/** The default plan's pieces done for the road (`RoadProgress.done`): those retained at their expected level (core_12). */
export function piecesDone(statuses: readonly { readonly piece: string; readonly retained: boolean }[]): Set<string> {
  return new Set(statuses.filter((s) => s.retained).map((s) => s.piece));
}

/** The player an assignment may be given to: their id and the groups on the install they are in. */
export interface AssignedPlayer {
  readonly id: string;
  readonly groups?: readonly string[];
}

/** Whether the assignment is given to the player, by id or by a group they are in. */
export function assignsTo(assignment: Assignment, who: AssignedPlayer): boolean {
  return assignment.players.includes(who.id) || (assignment.group !== undefined && (who.groups ?? []).includes(assignment.group));
}

/** The player's assignments that have opened by today, in the document's order. */
function openedFor(curriculum: Pick<Curriculum, 'assignments'>, who: AssignedPlayer, today: DayString): Assignment[] {
  return (curriculum.assignments ?? []).filter((a) => assignsTo(a, who) && (a.opens === undefined || a.opens <= today));
}

/**
 * The plans on the player's road: the default plan, the plans the curriculum lists, then those of an opened assignment, each
 * once. A plan of the teacher's own that is given to the player with an opening day is not on it before that day.
 */
export function roadPlanIds(curriculum: Pick<Curriculum, 'plans' | 'assignments'>, who: AssignedPlayer, today: DayString): string[] {
  const opened = openedFor(curriculum, who, today).map((a) => a.plan);
  const waits = (plan: string) => !opened.includes(plan) && (curriculum.assignments ?? []).some((a) => a.plan === plan && assignsTo(a, who));
  const ids = [DEFAULT_PLAN_ID, ...(curriculum.plans ?? []).filter((p) => p.own === undefined || !waits(p.plan)).map((p) => p.plan), ...opened];
  return [...new Set(ids)];
}

/** One node given to the player by an opened assignment. */
export interface AssignedNode {
  readonly plan: string;
  readonly node: string;
  readonly kind: NodeKind;
  readonly ref?: string;
  /** Given only by an assignment of its whole plan, not by name (nor by a group that holds it). */
  readonly wholePlan: boolean;
  readonly due?: DayString;
  readonly priority?: number;
  readonly grading?: Grading;
}

/**
 * The nodes given to the player by the assignments opened by today: a node assignment gives its node and, for a group,
 * every node the group holds; a whole-plan assignment gives every node of the plan. An assignment of a plan or a node the
 * caller does not know (one deleted since) is passed over. A node given twice keeps its earliest due day, its highest
 * priority, the first grading, and is named when any assignment names it. Ordered by due day (none last), the higher
 * priority (none last), then the order they were given in.
 */
export function assignedNodes(
  curriculum: Pick<Curriculum, 'assignments'>, plans: ReadonlyMap<string, Plan>, who: AssignedPlayer, today: DayString,
): AssignedNode[] {
  const given = new Map<string, AssignedNode>();
  for (const a of openedFor(curriculum, who, today)) {
    const plan = plans.get(a.plan);
    if (plan === undefined) continue;
    const nodes = a.node === undefined ? plan.nodes : held(plan, a.node);
    for (const node of nodes) {
      const key = `${plan.id}\u0000${node.id}`;
      const before = given.get(key);
      const due = [before?.due, a.due].filter((d) => d !== undefined).sort()[0];
      const priority = Math.max(before?.priority ?? 0, a.priority ?? 0);
      const grading = before?.grading ?? a.grading;
      given.set(key, {
        plan: plan.id,
        node: node.id,
        kind: node.kind,
        ...(node.ref === undefined ? {} : { ref: node.ref }),
        wholePlan: (before?.wholePlan ?? true) && a.node === undefined,
        ...(due === undefined ? {} : { due }),
        ...(priority > 0 ? { priority } : {}),
        ...(grading === undefined ? {} : { grading }),
      });
    }
  }
  return [...given.values()].sort(
    (a, b) => (a.due ?? '￿').localeCompare(b.due ?? '￿') || (b.priority ?? 0) - (a.priority ?? 0),
  );
}

/** The node and, for a group, every node it holds at any depth; none when the plan has no such node. */
function held(plan: Plan, id: string): PlanNode[] {
  const root = plan.nodes.find((n) => n.id === id);
  if (root === undefined) return [];
  const result = [root];
  for (let i = 0; i < result.length; i++) {
    const holder = result[i]!;
    if (holder.kind === 'group') result.push(...plan.nodes.filter((n) => n.group === holder.id && !result.includes(n)));
  }
  return result;
}

/**
 * The due days by node id for the road over `plan` (`RoadProgress.due`): the opened assignments' due days and, in the
 * default plan, each piece's deadline; the earliest wins.
 */
export function dueDays(plan: Plan, curriculum: Pick<Curriculum, 'pieces' | 'assignments'>, who: AssignedPlayer, today: DayString): Record<string, DayString> {
  const due: Record<string, DayString> = {};
  const keep = (node: string, day: DayString) => {
    const before = due[node];
    if (before === undefined || day < before) due[node] = day;
  };
  if (plan.id === DEFAULT_PLAN_ID) for (const p of curriculum.pieces) keep(p.piece, p.deadline);
  for (const n of assignedNodes(curriculum, new Map([[plan.id, plan]]), who, today)) if (n.due !== undefined) keep(n.node, n.due);
  return due;
}
