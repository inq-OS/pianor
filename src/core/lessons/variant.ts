/**
 * Variants of a lesson (core_17 slice 2, rules 1 to 6): a variant is an overlay on the master or on another variant
 * (`basedOn`) that hides a step or a block, replaces a block's words (remembering a hash of the master's words it replaced),
 * or adds a step or a block after another; nothing else, so a variant always resolves. Resolution is the master, each
 * overlay down the chain, then the player's conditions; a teacher-only block (and the teacher's `note`) never reaches a
 * student. A replaced text whose master text changed since is stale until the teacher keeps one. The short form is the
 * lesson's `short` blocks in order, else its Show step. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import { keepGroups } from './roots';
import { LESSON_TITLE_MAX, blockSchema, stepSchema, type Block, type BlockWhen, type LessonSource, type LessonStep } from './source';

/** A step by its id, else by its kind (the master's first of that kind). */
const stepRef = z.string().min(1);

const opSchema = z.discriminatedUnion('op', [
  /** Hide a step, or one of its blocks by its place in the master's step. */
  z.object({ op: z.literal('hide'), step: stepRef, block: z.number().int().min(0).optional() }).strict(),
  /** Replace a `say` or `note` block's words; `was` is the hash of the master's words it replaced (`textHash`). */
  z.object({ op: z.literal('replace'), step: stepRef, block: z.number().int().min(0), text: z.string().min(1), was: z.string().min(1) }).strict(),
  /** Add a block after the master block at `block` (at the step's start when absent), `instead` of it when it is a changed copy of it, or with a step, a new step after `step`. */
  z.object({ op: z.literal('add'), step: stepRef, block: z.number().int().min(0).optional(), instead: z.literal(true).exactOptional(), add: z.union([blockSchema, stepSchema.required({ id: true })]) }).strict(),
]);

export const variantSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** The master lesson's id. */
  lesson: z.string().min(1),
  /** The name the teacher gave it; without one it is called by its players. */
  title: z.string().trim().min(1).max(LESSON_TITLE_MAX).exactOptional(),
  /** The players who get it (their profile ids); a player has at most one variant of a lesson. */
  players: z.array(z.string().min(1)).exactOptional(),
  /** The variant this one builds on; absent, the master. */
  basedOn: z.string().min(1).optional(),
  /** The master's version it was written against (rule 5); a pinned variant keeps it, others follow the latest. */
  version: z.number().int().min(1),
  pinned: z.boolean().optional(),
  ops: z.array(opSchema),
  /** What it changed in a step or a block its base leaves out now, made again when the base brings that back; `of` is the hash of the thing as it was. */
  aside: z.array(z.object({ step: stepRef, of: z.string().min(1), whole: z.boolean(), ops: z.array(opSchema).min(1) }).strict()).exactOptional(),
}).strict();
export type Variant = z.infer<typeof variantSchema>;

/** Who a lesson is resolved for: a student with what is known of them, or the teacher (who sees every block). */
export interface LessonViewer {
  readonly role: 'student' | 'teacher';
  readonly audience?: NonNullable<BlockWhen['audience']>[number];
  readonly level?: number;
  readonly groups?: readonly string[];
  readonly player?: string;
}

/** A short, stable hash of a text (FNV-1a, 32 bits, hex): what a `replace` remembers of the master's words. */
export function textHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** A block while overlays are applied: its place in the master's step (none for one a variant added), hidden or not. */
export interface Working {
  block: Block;
  readonly origin: number | null;
  hidden: boolean;
}
export interface WorkingStep {
  readonly step: LessonStep;
  readonly blocks: Working[];
  hidden: boolean;
}

/**
 * The master with the overlays applied in order (`chain`: the furthest base first), every block kept with its conditions.
 * Throws, naming it, for a step or a block an op names that the lesson does not have.
 */
export function overlay(master: LessonSource, chain: readonly Variant[]): WorkingStep[] {
  const steps: WorkingStep[] = master.steps.map((step) => ({ step, blocks: step.blocks.map((block, origin) => ({ block, origin, hidden: false })), hidden: false }));
  const find = (variant: string, ref: string): WorkingStep => {
    const at = steps.find((s) => s.step.id === ref) ?? steps.find((s) => s.step.kind === ref && master.steps.includes(s.step));
    if (!at) throw new Error(`variant ${variant}: no step ${ref}`);
    return at;
  };
  const block = (variant: string, step: WorkingStep, origin: number): Working => {
    const at = step.blocks.find((b) => b.origin === origin);
    if (!at) throw new Error(`variant ${variant}: no block ${origin} in step ${step.step.id ?? step.step.kind}`);
    return at;
  };
  for (const variant of chain) {
    for (const op of variant.ops) {
      const step = find(variant.id, op.step);
      if (op.op === 'hide') {
        if (op.block === undefined) step.hidden = true;
        else block(variant.id, step, op.block).hidden = true;
      } else if (op.op === 'replace') {
        const at = block(variant.id, step, op.block);
        if (at.block.type !== 'say' && at.block.type !== 'note') throw new Error(`variant ${variant.id}: block ${op.block} of step ${op.step} has no words`);
        at.block = { ...at.block, text: op.text };
      } else if ('kind' in op.add) {
        const added = op.add as LessonStep;
        steps.splice(steps.indexOf(step) + 1, 0, { step: added, blocks: added.blocks.map((b) => ({ block: b, origin: null, hidden: false })), hidden: false });
      } else {
        const after = op.block === undefined ? -1 : step.blocks.indexOf(block(variant.id, step, op.block));
        step.blocks.splice(after + 1, 0, { block: op.add, origin: null, hidden: false });
      }
    }
  }
  return steps;
}

/**
 * The steps as a version shows them, where a master's step without an id goes by its kind, as the operations name it: a way in
 * the version (rule 11) then leads to that very step, never to another of its kind.
 */
export function namedByKind(master: LessonSource, step: LessonStep): LessonStep {
  if (step.id !== undefined || master.steps.find((s) => s.kind === step.kind) !== step || master.steps.some((s) => s.id === step.kind)) return step;
  return { ...step, id: step.kind };
}

/** The steps a version shows (`of`: each as the master or the version holds it), the master's that go round roots together still together (rule 11). */
export const regroupedAs = (master: LessonSource, steps: readonly LessonStep[], of: readonly LessonStep[]): LessonStep[] =>
  keepGroups(master.steps, steps, of.map((step) => { const at = master.steps.indexOf(step); return at < 0 ? null : at; }));

/** Whether a block's condition holds for the viewer; a condition on something not known of them does not. */
function meets(when: BlockWhen | undefined, who: LessonViewer): boolean {
  if (when === undefined || who.role === 'teacher') return true;
  if (when.audience && (who.audience === undefined || !when.audience.includes(who.audience))) return false;
  if (when.levels && (who.level === undefined || who.level < when.levels[0] || who.level > when.levels[1])) return false;
  if (when.groups && !when.groups.some((g) => who.groups?.includes(g))) return false;
  if (when.players && (who.player === undefined || !when.players.includes(who.player))) return false;
  return true;
}

/**
 * What the viewer sees (rule 4): the master, the overlays of `chain` in order (the furthest base first, the variant last),
 * then the conditions; for a student, teacher-only blocks and the teacher's notes are dropped.
 */
export function resolveLesson(master: LessonSource, chain: readonly Variant[], who: LessonViewer): LessonSource {
  // a variant names the steps and blocks of the lesson its base makes, so the bases are made first, whole
  if (chain.length > 1) return resolveLesson(resolveLesson(master, chain.slice(0, -1), { role: 'teacher' }), chain.slice(-1), who);
  const shown = overlay(master, chain).filter((s) => !s.hidden);
  const steps = shown.map((s) => ({
    ...(chain.length === 0 ? s.step : namedByKind(master, s.step)),
    blocks: s.blocks
      .filter((b) => !b.hidden && meets(b.block.when, who) && (who.role === 'teacher' || (!b.block.teacherOnly && b.block.type !== 'note')))
      .map((b) => b.block),
  }));
  return { ...master, steps: chain.length === 0 ? steps : regroupedAs(master, steps, shown.map((s) => s.step)) };
}

/**
 * Why a variant cannot be kept (AX-0, AC3): it leaves no played step (a step with a task, other than the check), or no check
 * with its task, or names a step or a block the lesson does not have; null when it can. Read with every condition met.
 */
export function checkVariant(master: LessonSource, chain: readonly Variant[]): string | null {
  let steps: LessonStep[];
  try {
    steps = resolveLesson(master, chain, { role: 'teacher' }).steps.map((s) => ({ ...s, blocks: s.blocks.filter((b) => !b.teacherOnly && b.type !== 'note') }));
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  // one of three picked is not playing (AX-0)
  const task = (s: LessonStep) => s.blocks.some((b) => b.type === 'task' && b.pick === undefined);
  if (!steps.some((s) => s.kind === 'check' && s.blocks.some((b) => b.type === 'task' && b.items !== undefined))) return 'it leaves no check';
  if (!steps.some((s) => s.kind !== 'check' && task(s))) return 'it leaves no played step';
  return null;
}

/** A replaced text whose master text changed since the variant was written: both texts, until the teacher keeps one (AC4). */
export interface StaleText {
  readonly step: string;
  readonly block: number;
  readonly master: string;
  readonly variant: string;
}

export function staleTexts(master: LessonSource, variant: Variant): StaleText[] {
  return variant.ops.flatMap((op) => {
    if (op.op !== 'replace') return [];
    const step = master.steps.find((s) => s.id === op.step) ?? master.steps.find((s) => s.kind === op.step);
    const block = step?.blocks[op.block];
    if (!block || (block.type !== 'say' && block.type !== 'note')) return [];
    return textHash(block.text) === op.was ? [] : [{ step: op.step, block: op.block, master: block.text, variant: op.text }];
  });
}

/** The short form (rule 6, AC5): the `short` blocks in step order, else the Show step's blocks. */
export function shortForm(lesson: LessonSource): Block[] {
  const short = lesson.steps.flatMap((s) => s.blocks.filter((b) => b.short === true));
  return short.length > 0 ? short : (lesson.steps.find((s) => s.kind === 'show')?.blocks ?? []);
}
