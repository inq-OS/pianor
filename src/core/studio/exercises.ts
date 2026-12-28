/**
 * The questions a teacher's step can ask (ft_1_43 rule 3): the ones the shipped lessons ask in Try and Check, each named by its
 * lesson's topic, so a lesson shipped later brings its questions along. A step asks a set until so many are right in a row, or
 * a fixed number of them, and the last step that asks a number gives the lesson's medal (`LessonRun`). Pure: no DOM.
 */
import type { LessonItems } from '../lessons/lesson';
import type { Block, LessonSource, LessonStep } from '../lessons/source';

export type Task = Extract<Block, { type: 'task' }>;

export interface Exercise {
  /** The topic it practises, whose name it goes by. */
  topic: string;
  items: LessonItems;
  /** The shipped lesson's mark over these questions (a string key), when they do not carry a sign of their own. */
  line?: string;
}

/** `AX-3 provisional:` how many questions a check asks unless the teacher says otherwise: as the shipped lessons do. */
export const CHECK_COUNT = 8;
/** The most a step asks (`blockSchema`). */
export const MAX_COUNT = 20;

const same = (a: LessonItems, b: LessonItems) => JSON.stringify(a) === JSON.stringify(b);
const taskOf = (step: LessonStep) => step.blocks.find((b): b is Task => b.type === 'task');

/** The shipped lessons' questions, each once, in the order of `shipped`. */
export function exercisesOf(shipped: readonly LessonSource[]): Exercise[] {
  const found: Exercise[] = [];
  for (const lesson of shipped) {
    for (const step of lesson.steps) {
      const items = taskOf(step)?.items;
      if (!items || found.some((e) => same(e.items, items))) continue;
      const line = step.blocks.find((b) => b.type === 'say')?.text;
      found.push({ topic: lesson.topic, items, ...(line === undefined ? {} : { line }) });
    }
  }
  return found;
}

/** The exercise a task asks, or null: the step's own notes, or questions no shipped lesson asks any more. */
export const exerciseOf = (task: Task, exercises: readonly Exercise[]): Exercise | null => (task.items ? exercises.find((e) => same(e.items, task.items!)) ?? null : null);

/** The place of the step whose count gives the medal: the last with one; -1, no medal. */
export const medalStepOf = (lesson: LessonSource): number => lesson.steps.map((s) => taskOf(s)?.count !== undefined).lastIndexOf(true);

/**
 * The lesson with the task of step `step` asking `exercise` (null: the step's own notes, uncounted): a check asks a number of
 * them, any other step until they are right in a row. The exercise's mark in `words` is written over them unless the step
 * already says something else than the mark of the exercise asked before.
 */
export function askExercise(lesson: LessonSource, step: number, exercise: Exercise | null, exercises: readonly Exercise[], words: (key: string) => string): LessonSource {
  const at = lesson.steps[step];
  const task = at && taskOf(at);
  if (!task) return lesson;
  const before = exerciseOf(task, exercises)?.line;
  const asked: Task = { ...task };
  delete asked.ask;
  delete asked.pick;
  if (exercise) {
    asked.items = exercise.items;
    if (at.kind === 'check') asked.count ??= CHECK_COUNT;
  } else {
    delete asked.items;
    delete asked.count;
  }
  // the mark written for the exercise before goes with it; the teacher's own words stay
  const kept = at.blocks.filter((b) => !(before !== undefined && b.type === 'say' && b.text === words(before))).map((b) => (b === task ? asked : b));
  const line = exercise?.line;
  const blocks: Block[] = line === undefined || kept.some((b) => b.type === 'say') ? kept : [{ type: 'say', text: words(line) }, ...kept];
  return { ...lesson, steps: lesson.steps.map((s, i) => (i === step ? { ...s, blocks } : s)) };
}

/** The task asking `count` questions (kept within 1 and `MAX_COUNT`), or with null until they are right in a row. */
export function countTask(task: Task, count: number | null): Task {
  const asked: Task = { ...task };
  if (count === null) delete asked.count;
  else asked.count = Math.max(1, Math.min(MAX_COUNT, Math.round(count)));
  return asked;
}
