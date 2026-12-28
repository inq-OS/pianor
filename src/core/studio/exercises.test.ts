// Covers ft_1_43.AC8.
import { describe, expect, it } from 'vitest';
import { shippedLessonJsons } from '../../../tests/fixtures/shippedLessons';
import { LessonRun } from '../lessons/run';
import { lessonSourceSchema, type LessonSource } from '../lessons/source';
import { addBlock } from './edit';
import { askExercise, CHECK_COUNT, countTask, exerciseOf, exercisesOf, MAX_COUNT, medalStepOf, type Task } from './exercises';
import { emptyStudio, newLesson } from './studio';

const shipped = shippedLessonJsons().map((json) => lessonSourceSchema.parse(json));
const exercises = exercisesOf(shipped);
const words = (key: string) => `«${key}»`;
const halfSteps = exercises.find((e) => e.topic === 'D1')!;
const scales = exercises.find((e) => e.items.kind === 'majorScale')!;
/** The teacher's empty lesson with a task on its Try (step 3) and its Check (step 5). */
const lesson = [3, 5].reduce((l, at) => addBlock(l, at, { type: 'task' }), newLesson(emptyStudio(), 'D1').lessons[0]!.source);
const taskAt = (l: LessonSource, step: number) => l.steps[step]!.blocks.find((b): b is Task => b.type === 'task')!;

describe('the questions a teacher\'s step asks (ft_1_43.AC8)', () => {
  it('every shipped lesson\'s questions can be asked, each set once', () => {
    for (const { steps } of shipped) for (const { blocks } of steps) for (const b of blocks) if (b.type === 'task' && b.items) expect(exerciseOf(b, exercises)).not.toBeNull();
    expect(new Set(exercises.map((e) => JSON.stringify(e.items))).size).toBe(exercises.length);
  });

  it('ft_1_43.AC8 a check asks a number of them and gives the medal; Try asks until they are right in a row', () => {
    const tried = askExercise(lesson, 3, halfSteps, exercises, words);
    expect(taskAt(tried, 3)).toEqual({ type: 'task', items: halfSteps.items });
    expect(medalStepOf(tried)).toBe(-1);
    const checked = askExercise(tried, 5, halfSteps, exercises, words);
    expect(taskAt(checked, 5)).toEqual({ type: 'task', items: halfSteps.items, count: CHECK_COUNT });
    expect(medalStepOf(checked)).toBe(5);
    expect(lessonSourceSchema.safeParse(checked).success).toBe(true);
    // played as written: the check's questions right the first time give gold
    const run = new LessonRun(checked, 'seed');
    run.startAt(5);
    while (run.step() === 'check') {
      const { answer, played } = run.current()!;
      run.press({ kind: 'on', midi: answer[played]!, velocity: 80, timeMs: 0, source: 'test' });
    }
    expect(run.medal()).toBe('gold');
  });

  it('the mark over the questions comes and goes with them, and never over the teacher\'s own words', () => {
    const marked = askExercise(lesson, 3, halfSteps, exercises, words);
    expect(marked.steps[3]!.blocks[0]).toEqual({ type: 'say', text: words(halfSteps.line!) });
    const other = askExercise(marked, 3, scales, exercises, words);
    expect(other.steps[3]!.blocks.filter((b) => b.type === 'say').map((b) => b.text)).toEqual(scales.line === undefined ? [] : [words(scales.line)]);
    expect(askExercise(marked, 3, null, exercises, words).steps[3]!.blocks).toEqual([{ type: 'task' }]);
    const own = addBlock(lesson, 3, { type: 'say', text: 'Slowly.' });
    expect(askExercise(own, 3, halfSteps, exercises, words).steps[3]!.blocks.filter((b) => b.type === 'say').map((b) => b.text)).toEqual(['Slowly.']);
  });

  it('a count stays within what a step can ask, and none means until right in a row', () => {
    const task: Task = { type: 'task', items: halfSteps.items };
    expect(countTask(task, 99).count).toBe(MAX_COUNT);
    expect(countTask(task, 0).count).toBe(1);
    expect(countTask(countTask(task, 4), null)).toEqual(task);
  });

  it('a step with no task is left as it is', () => {
    expect(askExercise(lesson, 0, halfSteps, exercises, words)).toBe(lesson);
  });
});
