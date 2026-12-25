/**
 * A curriculum plan as content (core_16 rules 1 and 2, contract in `docs/architect/program-curriculum.md` section 3): nodes
 * (a lesson, a piece, a test, a review, a milestone, a group holding others) and links between them. A `needs` link says the
 * road suggests `to` after `from` is done, and needs links form no loop; a `suggests` link is a softer order and may loop. A
 * group's needs hold for every node in it. Nothing here locks a node: the plan only orders and suggests (d305). Shipped plans
 * live in `content/curricula/`; a teacher's own come with the studio. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import { findLoop, type TopicId } from '../knowledge/topics';

export const NODE_KINDS = ['lesson', 'piece', 'test', 'review', 'milestone', 'group', 'helper', 'trainer'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

/** The trainers a plan may ask rounds of (core_16 rule 1), by their picture's id on the stand: First sight (ft_1_49), its rounds the counted passages; the ear trainer (ft_1_10), its rounds the sessions kept; and the rhythm trainer (ft_1_78), its rounds those played to the end. */
export const PLAN_TRAINERS = ['sight', 'ear', 'rhythm'] as const;
export type PlanTrainer = (typeof PLAN_TRAINERS)[number];
/** The most rounds a trainer node may ask: a profile always keeps this many of each trainer's newest (`TRAINER_SESSIONS_EACH`), so a node done stays done. */
export const PLAN_ROUNDS_MAX = 10;

/** The kinds that name what they are by `ref`: a lesson id, a piece id, a test spec id, a helper's piece id, a trainer. */
const NEEDS_REF: ReadonlySet<NodeKind> = new Set(['lesson', 'piece', 'test', 'helper', 'trainer']);

const planNodeSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(NODE_KINDS),
    /** The lesson id, piece id, test spec id or trainer the node stands for. */
    ref: z.string().min(1).optional(),
    /** The lesson's variant to teach (core_17). */
    variant: z.string().min(1).optional(),
    /** The id of the group node holding this one. */
    group: z.string().min(1).optional(),
    /** The teacher's own name for the node; a shipped node is named by what it refers to. */
    title: z.string().min(1).optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    /** A milestone's prize. */
    prize: z.string().min(1).optional(),
    /** A helper's bars of its piece, first and last (ft_1_55 rule 1). */
    bars: z.tuple([z.int().min(1), z.int().min(1)]).refine(([from, to]) => from <= to, 'bars run from low to high').optional(),
    /** The hand a helper asks for; absent, both. */
    hand: z.enum(['left', 'right']).optional(),
    /** The clean plays a helper asks for, or the rounds a trainer does. */
    plays: z.int().min(1).optional(),
  })
  .strict();

const planLinkSchema = z
  .object({
    from: z.string().min(1),
    to: z.string().min(1),
    kind: z.enum(['needs', 'suggests']),
    /** A test spec's id: `to` is suggested once the test is passed. */
    test: z.string().min(1).optional(),
  })
  .strict();

/** `AX-3 provisional:` what a template is for; a teacher's goal is one of these (core_16 rule 7). */
export const TEMPLATE_GOALS = ['reading', 'technique', 'pieces', 'theory'] as const;
export type TemplateGoal = (typeof TEMPLATE_GOALS)[number];

const range = z.tuple([z.int().min(0), z.int().min(0)]).refine(([from, to]) => from <= to, 'a range runs from low to high');

/** Who a template fits, how many weeks it spans and what it is for (core_16 rule 7). Absent on a plan that is not a template. */
const templateFitSchema = z
  .object({
    /** Ages it fits, from and to. */
    ages: range,
    /** Player levels it fits, from and to. */
    levels: range,
    weeks: z.int().min(1),
    goal: z.enum(TEMPLATE_GOALS),
  })
  .strict();

export type TemplateFit = z.infer<typeof templateFitSchema>;

/** The most characters of a plan's own name: what a row of the register's Plans page holds beside its count. */
export const PLAN_TITLE_MAX = 32;

export const planSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-z0-9-]+$/),
    /** The name the teacher gave their own plan; a shipped plan is named by a string key. */
    title: z.string().trim().min(1).max(PLAN_TITLE_MAX).exactOptional(),
    nodes: z.array(planNodeSchema).readonly(),
    links: z.array(planLinkSchema).readonly(),
    /** The template a teacher's copy came from. */
    template: z.string().min(1).optional(),
    /** The version of that template the copy was made from. */
    templateVersion: z.int().min(1).optional(),
    /** A template's own version, raised when its content changes (core_16 rule 7). */
    version: z.int().min(1).optional(),
    /** Who a template fits, its weeks and its goal; makes the plan a template (`src/core/plans/template.ts`). */
    fit: templateFitSchema.optional(),
  })
  .strict();

export type PlanNode = z.infer<typeof planNodeSchema>;
export type PlanLink = z.infer<typeof planLinkSchema>;
export type Plan = z.infer<typeof planSchema>;

/** `AX-3 provisional:` a test passes at a first-try share of 90 percent, the AX-1 calibration line, unless it names its own. */
export const TEST_PASS_SHARE = 0.9;

const testSpecSchema = z
  .object({
    id: z.string().min(1),
    /** The topics its items are drawn from. */
    topics: z.array(z.string().min(1)).readonly(),
    /** How many items it asks. */
    items: z.number().int().min(1),
    /** Items made by the topics' generators. */
    generated: z.boolean().optional(),
    /** Steps the teacher wrote instead: core_17's `Step`, typed when the lesson format 2 lands. */
    written: z.array(z.unknown()).readonly().optional(),
    /** The first-try share that passes, 0 to 1 (`TEST_PASS_SHARE` when left out). */
    pass: z.number().min(0).max(1).optional(),
  })
  .strict();

export type TestSpec = z.infer<typeof testSpecSchema>;

/** A test spec from content; with `topics`, every topic it draws from must be one of them. */
export function loadTestSpec(json: unknown, topics?: ReadonlySet<TopicId>): TestSpec {
  const spec = testSpecSchema.parse(json);
  const unknown = topics ? spec.topics.filter((id) => !topics.has(id)) : [];
  if (unknown.length > 0) throw new Error(`test ${spec.id}: unknown topics: ${unknown.join(', ')}`);
  return spec;
}

const testSpecsSchema = z.object({ schemaVersion: z.literal(1), tests: z.array(z.unknown()) }).strict();

/** A file of test specs (`content/curricula/tests.json`): each checked as `loadTestSpec`, each id once. */
export function loadTestSpecs(json: unknown, topics?: ReadonlySet<TopicId>): TestSpec[] {
  const specs = testSpecsSchema.parse(json).tests.map((t) => loadTestSpec(t, topics));
  const seen = new Set<string>();
  for (const spec of specs) {
    if (seen.has(spec.id)) throw new Error(`test ${spec.id}: written twice`);
    seen.add(spec.id);
  }
  return specs;
}

/** What the caller knows exists, by kind; a ref of a kind left out is not checked. */
export interface PlanRefs {
  readonly lessons?: ReadonlySet<string>;
  readonly pieces?: ReadonlySet<string>;
  readonly tests?: ReadonlySet<string>;
  /** The lessons that make recall cards, which a review asks. */
  readonly cards?: ReadonlySet<string>;
  /** The item ids a milestone's prize may name (`content/items/items.json`, ft_1_20's backpack). */
  readonly prizes?: ReadonlySet<string>;
}

/** A plan from content, validated and checked (`checkPlan`). */
export function loadPlan(json: unknown, refs: PlanRefs = {}): Plan {
  return checkPlan(planSchema.parse(json), refs);
}

/**
 * Checks a plan and returns it: every node named once; every link, and every node's group, names a node of the plan, and a
 * group is a group; a lesson, piece or test names its ref, and each ref the caller knows the kind of is known (a milestone's
 * prize too, and only a milestone has one); groups nest with no loop; the needs links, with the needs a node takes from its
 * groups, form no loop; and every milestone needs something. Each failure throws with
 * the ids named (core_16.AC1). A loop of `suggests` links is allowed.
 */
export function checkPlan(plan: Plan, refs: PlanRefs = {}): Plan {
  const byId = new Map<string, PlanNode>();
  const twice: string[] = [];
  for (const node of plan.nodes) {
    if (byId.has(node.id) && !twice.includes(node.id)) twice.push(node.id);
    byId.set(node.id, node);
  }
  if (twice.length > 0) throw new Error(`plan ${plan.id}: nodes named twice: ${twice.join(', ')}`);

  const unknown: string[] = [];
  const check = (id: string) => {
    if (!byId.has(id) && !unknown.includes(id)) unknown.push(id);
  };
  for (const link of plan.links) [link.from, link.to].forEach(check);
  for (const node of plan.nodes) if (node.group !== undefined) check(node.group);
  if (unknown.length > 0) throw new Error(`plan ${plan.id}: unknown nodes: ${unknown.join(', ')}`);
  for (const node of plan.nodes) {
    const holder = node.group === undefined ? undefined : byId.get(node.group);
    if (holder && holder.kind !== 'group') throw new Error(`plan ${plan.id}: the node ${holder.id} holds ${node.id} but is not a group`);
  }

  const noRef = plan.nodes.filter((n) => NEEDS_REF.has(n.kind) && n.ref === undefined).map((n) => n.id);
  if (noRef.length > 0) throw new Error(`plan ${plan.id}: nodes with no ref: ${noRef.join(', ')}`);
  const refsOf = (kind: NodeKind) => plan.nodes.filter((n) => n.kind === kind).map((n) => n.ref!);
  const missing = (name: string, known: ReadonlySet<string> | undefined, ids: readonly string[]) => {
    const gone = known ? [...new Set(ids.filter((id) => !known.has(id)))] : [];
    if (gone.length > 0) throw new Error(`plan ${plan.id}: unknown ${name}: ${gone.join(', ')}`);
  };
  missing('lessons', refs.lessons, refsOf('lesson'));
  missing('pieces', refs.pieces, [...refsOf('piece'), ...refsOf('helper')]);
  const unasked = plan.nodes.filter((n) => n.kind === 'helper' && (n.bars === undefined || n.plays === undefined)).map((n) => n.id);
  if (unasked.length > 0) throw new Error(`plan ${plan.id}: helpers with no bars or plays: ${unasked.join(', ')}`);
  missing('trainers', new Set(PLAN_TRAINERS), refsOf('trainer'));
  const uncounted = plan.nodes.filter((n) => n.kind === 'trainer' && n.plays === undefined).map((n) => n.id);
  if (uncounted.length > 0) throw new Error(`plan ${plan.id}: trainers with no number of rounds: ${uncounted.join(', ')}`);
  const many = plan.nodes.filter((n) => n.kind === 'trainer' && (n.plays ?? 0) > PLAN_ROUNDS_MAX).map((n) => n.id);
  if (many.length > 0) throw new Error(`plan ${plan.id}: trainers with more than ${PLAN_ROUNDS_MAX} rounds: ${many.join(', ')}`);
  const stray = plan.nodes.filter((n) => n.kind !== 'helper' && (n.bars !== undefined || n.hand !== undefined || (n.plays !== undefined && n.kind !== 'trainer'))).map((n) => n.id);
  if (stray.length > 0) throw new Error(`plan ${plan.id}: bars, hand or plays on a node that is not a helper: ${stray.join(', ')}`);
  missing('tests', refs.tests, [...refsOf('test'), ...plan.links.flatMap((l) => (l.test === undefined ? [] : [l.test]))]);

  const prized = plan.nodes.filter((n) => n.prize !== undefined && n.kind !== 'milestone').map((n) => n.id);
  if (prized.length > 0) throw new Error(`plan ${plan.id}: a prize on a node that is not a milestone: ${prized.join(', ')}`);
  missing('prizes', refs.prizes, plan.nodes.flatMap((n) => (n.prize === undefined ? [] : [n.prize])));

  const ids = plan.nodes.map((n) => n.id);
  const holders = new Map(plan.nodes.filter((n) => n.group !== undefined).map((n) => [n.id, [n.group!]]));
  const groupLoop = findLoop(ids, holders);
  if (groupLoop) throw new Error(`plan ${plan.id}: a loop of groups: ${groupLoop.join(' → ')}`);
  const needLoop = findLoop(ids, dependencies(plan));
  if (needLoop) throw new Error(`plan ${plan.id}: a loop of needs: ${needLoop.join(' → ')}`);
  // a milestone is done when what it needs is done (rule 4): one that needs nothing would give its prize for nothing played (AX-2.2)
  const needed = effectiveNeeds(plan);
  const empty = plan.nodes.filter((n) => n.kind === 'milestone' && needed.get(n.id)!.length === 0).map((n) => n.id);
  if (empty.length > 0) throw new Error(`plan ${plan.id}: milestones that need nothing: ${empty.join(', ')}`);
  return plan;
}

/** The nodes each node needs directly by its own `needs` links, by id. */
export function directNeeds(plan: Plan): Map<string, string[]> {
  const needs = new Map<string, string[]>();
  for (const link of plan.links) if (link.kind === 'needs') needs.set(link.to, [...(needs.get(link.to) ?? []), link.from]);
  return needs;
}

/**
 * The nodes each node needs, its own and those of every group holding it, in the order the links give them. Call only on a
 * plan whose groups hold no loop.
 */
export function effectiveNeeds(plan: Plan): Map<string, string[]> {
  const direct = directNeeds(plan);
  const groupOf = new Map(plan.nodes.map((n) => [n.id, n.group]));
  const result = new Map<string, string[]>();
  for (const node of plan.nodes) {
    const all: string[] = [];
    for (let at: string | undefined = node.id; at !== undefined; at = groupOf.get(at)) {
      for (const id of direct.get(at) ?? []) if (!all.includes(id)) all.push(id);
    }
    result.set(node.id, all);
  }
  return result;
}

/** What each node's done-ness waits on: its effective needs and, for a group, the nodes it holds. */
export function dependencies(plan: Plan): Map<string, string[]> {
  const deps = effectiveNeeds(plan);
  for (const node of plan.nodes) {
    if (node.group !== undefined) deps.get(node.group)!.push(node.id);
  }
  return deps;
}
