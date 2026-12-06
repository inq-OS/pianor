/**
 * The edits of the studio's lessons desk (ft_1_43 rule 3) on a lesson in format 2 (core_17): steps added, moved and removed,
 * blocks added, changed and removed, notes put on a staff and taken off. Each returns a new lesson (undo keeps the old one,
 * rule 8) and leaves it valid in format 2; an edit that cannot apply returns the lesson as it was. Pure: no DOM.
 */
import type { Block, LessonSource, LessonStep, StepKind } from '../lessons/source';

const withSteps = (lesson: LessonSource, steps: LessonStep[]): LessonSource => ({ ...lesson, steps });
const withBlocks = (lesson: LessonSource, step: number, blocks: (blocks: readonly Block[]) => Block[]): LessonSource =>
  withSteps(lesson, lesson.steps.map((s, i) => (i === step ? { ...s, blocks: blocks(s.blocks) } : s)));

/** A new, empty step of `kind` after step `after`. */
export function addStep(lesson: LessonSource, after: number, kind: StepKind): LessonSource {
  const steps = [...lesson.steps];
  steps.splice(after + 1, 0, { kind, blocks: [] });
  return withSteps(lesson, steps);
}

/** Step `at` taken out; a lesson keeps at least one step. */
export function removeStep(lesson: LessonSource, at: number): LessonSource {
  if (lesson.steps.length <= 1 || !lesson.steps[at]) return lesson;
  return withSteps(lesson, lesson.steps.filter((_, i) => i !== at));
}

/** Step `at` moved one place earlier (-1) or later (+1); at an end, nothing moves. */
export function moveStep(lesson: LessonSource, at: number, by: -1 | 1): LessonSource {
  const to = at + by;
  if (!lesson.steps[at] || !lesson.steps[to]) return lesson;
  const steps = [...lesson.steps];
  [steps[at], steps[to]] = [steps[to]!, steps[at]!];
  return withSteps(lesson, steps);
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
