/**
 * The edits of the studio's lessons desk (ft_1_43 rule 3) on a lesson in format 2 (core_17): steps added, moved and removed,
 * blocks added, changed and removed, notes put on a staff and taken off. Each returns a new lesson (undo keeps the old one,
 * rule 8) and leaves it valid in format 2; an edit that cannot apply returns the lesson as it was. Pure: no DOM.
 */
import { keepGroups } from '../lessons/roots';
import { stepWithWay, type Block, type FingerMarkBlock, type LessonSource, type LessonStep, type StepKind } from '../lessons/source';

const withSteps = (lesson: LessonSource, steps: LessonStep[]): LessonSource => ({ ...lesson, steps });
const withBlocks = (lesson: LessonSource, step: number, blocks: (blocks: readonly Block[]) => Block[]): LessonSource =>
  withSteps(lesson, lesson.steps.map((s, i) => (i === step ? { ...s, blocks: blocks(s.blocks) } : s)));
/** The lesson with its steps added to, taken from or moved; those that go round roots together stay so. */
const regrouped = (lesson: LessonSource, steps: readonly LessonStep[]): LessonSource =>
  withSteps(lesson, keepGroups(lesson.steps, steps, steps.map((step) => { const was = lesson.steps.indexOf(step); return was < 0 ? null : was; })));

/** A new, empty step of `kind` after step `after`. */
export function addStep(lesson: LessonSource, after: number, kind: StepKind): LessonSource {
  const steps = [...lesson.steps];
  steps.splice(after + 1, 0, { kind, blocks: [] });
  return regrouped(lesson, steps);
}

/** Step `at` taken out, with the ways that led to it; a lesson keeps at least one step. */
export function removeStep(lesson: LessonSource, at: number): LessonSource {
  if (lesson.steps.length <= 1 || !lesson.steps[at]) return lesson;
  const { id } = lesson.steps[at];
  return withSteps(lesson, regrouped(lesson, lesson.steps.filter((_, i) => i !== at)).steps.map((step): LessonStep => {
    const { right, wrong } = step.way ?? {};
    if (id === undefined || (right !== id && wrong !== id)) return step;
    return stepWithWay(step, { right: right === id ? undefined : right, wrong: wrong === id ? undefined : wrong });
  }));
}

/** Step `at` moved one place earlier (-1) or later (+1); at an end, nothing moves. */
export function moveStep(lesson: LessonSource, at: number, by: -1 | 1): LessonSource {
  const to = at + by;
  if (!lesson.steps[at] || !lesson.steps[to]) return lesson;
  const steps = [...lesson.steps];
  [steps[at], steps[to]] = [steps[to]!, steps[at]!];
  return regrouped(lesson, steps);
}

/** The step where `after` first differs from `before`, or null when no step does: where an undo or a redo has something to show. A step that only got a name for a way to it is not the one that changed. */
export function changedStep(before: LessonSource, after: LessonSource): number | null {
  const places = Array.from({ length: Math.max(before.steps.length, after.steps.length) }, (_, i) => i);
  const seen = (step: LessonStep | undefined) => JSON.stringify(step && { ...step, id: undefined });
  const at = places.find((i) => seen(before.steps[i]) !== seen(after.steps[i])) ?? places.find((i) => before.steps[i]?.id !== after.steps[i]?.id);
  return at === undefined ? null : Math.min(at, after.steps.length - 1);
}

/** `block` added at the end of step `step`. */
export function addBlock(lesson: LessonSource, step: number, block: Block): LessonSource {
  return withBlocks(lesson, step, (blocks) => [...blocks, block]);
}

/** Block `at` of step `step` replaced by `block`. */
export function setBlock(lesson: LessonSource, step: number, at: number, block: Block): LessonSource {
  return withBlocks(lesson, step, (blocks) => blocks.map((b, i) => (i === at ? block : b)));
}

/** Block `at` of step `step` taken out. */
export function removeBlock(lesson: LessonSource, step: number, at: number): LessonSource {
  return withBlocks(lesson, step, (blocks) => blocks.filter((_, i) => i !== at));
}

/** A note clicked on a staff: added after the others, or taken off when it is there. */
export function toggleNote(notes: readonly number[], midi: number): number[] {
  return notes.includes(midi) ? notes.filter((n) => n !== midi) : [...notes, midi];
}

/**
 * A press on a key of the stage's keyboard while a step's finger marks are chosen (ft_1_44 rule 2): a key with a mark of
 * the step steps it to the key's next slot (`shown` is the slot it is drawn at, `slots` the key's count), round to the
 * front; a key with none gets the lowest finger the marks do not use yet, in their hand. Five marks are a hand's all.
 */
export function pressFingerKey(marks: readonly FingerMarkBlock[], midi: number, shown: number, slots: number): FingerMarkBlock[] {
  const at = marks.findIndex((m) => m.midi === midi);
  if (at >= 0) return marks.map((m, i) => (i === at ? { ...m, slot: (shown + 1) % slots } : m));
  const finger = [1, 2, 3, 4, 5].find((f) => !marks.some((m) => m.finger === f));
  if (finger === undefined) return [...marks];
  const hand = marks[0]?.hand;
  return [...marks, { midi, finger, ...(hand === undefined ? {} : { hand }) }];
}
