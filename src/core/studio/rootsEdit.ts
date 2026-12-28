/**
 * The roots a step is played on (core_17 rule 11), as the desk edits them: which, in the order they are pressed, and how many
 * of the steps after it go round them with it. Pure: no DOM.
 */
import { midiToSpelling, pitchClass, type Spelling } from '../chart/pitch';
import { playedSteps } from '../lessons/run';
import { rootGroups, writtenRoot, type RootGroup } from '../lessons/roots';
import { medalStepOf } from './exercises';
import type { LessonSource, LessonStep } from '../lessons/source';

/** How far a root is from the written one, in half steps: the twelve keys nearest it. */
export const ROOT_STEPS = Array.from({ length: 12 }, (_, i) => i - 5);
/** The black keys a chord or a scale is more often written on by its flat. */
const FLAT_ROOTS: ReadonlySet<number> = new Set([1, 3, 8, 10]);

/** A root by its name; null where the step holds no notes. */
export function rootName(lesson: LessonSource, at: number, by: number): Spelling | null {
  const group = groupOf(lesson, at), first = group?.first ?? at;
  const root = lesson.steps.slice(first, (group?.last ?? at) + 1).map(writtenRoot).find((midi) => midi !== null);
  return root == null ? null : midiToSpelling(root + by, FLAT_ROOTS.has(pitchClass(root + by)));
}

/** The steps that go round the roots with step `at`; null when it is played once, as written. */
export const groupOf = (lesson: LessonSource, at: number): RootGroup | null => rootGroups(lesson).find((g) => g.first <= at && at <= g.last) ?? null;

/** Whether step `at` can have roots: it holds notes of its own, or the step after it can bring them, and it does not give the medal. */
export const mayHaveRoots = (lesson: LessonSource, at: number): boolean => at !== medalStepOf(lesson) && writtenRoot(lesson.steps[at]!) !== null;

/** The furthest step that can go round with step `at`: up to the medal's or the next with roots of its own. */
export function furthestWith(lesson: LessonSource, at: number): number {
  const medal = medalStepOf(lesson);
  let last = at;
  while (lesson.steps[last + 1] && last + 1 !== medal && !lesson.steps[last + 1]!.roots) last++;
  return last;
}

const withSteps = (lesson: LessonSource, change: (step: LessonStep, i: number) => LessonStep): LessonSource => ({ ...lesson, steps: lesson.steps.map(change) });

/** The steps from `at` to `last` going round together. */
export function setLast(lesson: LessonSource, at: number, last: number): LessonSource {
  const end = furthestWith(lesson, at);
  return withSteps(lesson, (step, i) => {
    if (i <= at || i > end || (i <= last) === (step.withRoot === true)) return step;
    const held = { ...step };
    delete held.withRoot;
    return i <= last ? { ...held, withRoot: true } : held;
  });
}

/**
 * Root `by` put after the others, or taken away; with only the written one left the step is played once again. The first one put
 * takes along the question right after an example (a step that asks nothing), the pair it is most often for.
 */
export function toggleRoot(lesson: LessonSource, at: number, by: number): LessonSource {
  const step = lesson.steps[at];
  if (!step) return lesson;
  const before = step.roots ?? [0], roots = before.includes(by) ? before.filter((r) => r !== by) : [...before, by];
  if (roots.length === 0) return lesson;
  if (roots.length === 1 && roots[0] === 0) {
    const alone = setLast(lesson, at, at);
    return withSteps(alone, (s, i) => {
      if (i !== at) return s;
      const held = { ...s };
      delete held.roots;
      return held;
    });
  }
  const made = withSteps(lesson, (s, i) => {
    if (i !== at) return s;
    const held = { ...s, roots };
    delete held.withRoot;
    return held;
  });
  if (step.roots) return made;
  const played = playedSteps(lesson), asksNext = !played[at]!.task && !!played[at + 1]?.task;
  return asksNext && furthestWith(made, at) > at ? setLast(made, at, at + 1) : made;
}
