// Covers ft_1_43 rule 10 and core_17 rule 11: the ways of a lesson as the flow view edits them.
import { describe, expect, it } from 'vitest';
import { lessonSourceSchema, type LessonSource } from '../lessons/source';
import { changedStep, removeStep } from './edit';
import { asksOf, neverReached, setWay, waysIn } from './ways';

const say = { type: 'say', text: 'Look.' }, ask = { type: 'task', ask: { notes: [60] } }, items = { kind: 'step', semitones: 1, direction: 'up' };
const lesson = lessonSourceSchema.parse({ schemaVersion: 2, id: 'mine', version: 1, topic: 'D1', needs: [], steps: [
  { kind: 'explain', blocks: [say] }, { kind: 'copy', blocks: [ask] }, { kind: 'recap', blocks: [say] },
  { kind: 'try', blocks: [{ type: 'task', items }] }, { kind: 'check', blocks: [{ type: 'task', items, count: 3 }] },
] });
const list = (l: LessonSource) => waysIn(l).map((w) => `${w.from}${w.side === 'right' ? '>' : 'x'}${w.to}`);

describe('the ways of a lesson on the desk', () => {
  it('only a question with a right and a wrong end takes a wrong answer elsewhere', () => {
    expect(asksOf(lesson)).toEqual(['nothing', 'may', 'nothing', 'run', 'medal']);
    expect(list(lesson)).toEqual(['0>1', '1>2', '2>3', '3>4']);
  });

  it('a way set names its step and is taken back without a trace of it', () => {
    const wrong = setWay(lesson, 1, 'wrong', 0).lesson;
    expect(list(wrong)).toContain('1x0');
    const both = setWay(wrong, 1, 'right', 3).lesson;
    expect(list(both)).toEqual(['0>1', '1>3', '1x0', '2>3', '3>4']);
    expect(neverReached(both)).toEqual([2]);
    expect(neverReached(setWay(both, 1, 'wrong', 2).lesson)).toEqual([]);
    const back = setWay(setWay(both, 1, 'wrong', null).lesson, 1, 'right', 2).lesson;
    expect(back.steps[1]).toEqual(lesson.steps[1]);
    expect(() => lessonSourceSchema.parse(both)).not.toThrow();
  });

  it('a ring of right answers is refused with its steps; a wrong answer may go back', () => {
    const refused = setWay(lesson, 2, 'right', 1);
    expect(refused).toEqual({ lesson, ring: [1, 2, 1] });
    expect(setWay(lesson, 1, 'wrong', 1).lesson).toBe(lesson);
    expect(setWay(setWay(lesson, 1, 'right', 3).lesson, 2, 'right', 1).ring).toBeNull();
  });

  it('a step taken out takes the ways to it along, so a step named later is not led to', () => {
    const made = setWay(lesson, 1, 'wrong', 2).lesson;
    expect(removeStep(made, 2).steps[1]).toEqual(lesson.steps[1]);
  });

  it('an undo of a way shows the step it left from, not the one it named', () => {
    expect(changedStep(setWay(lesson, 1, 'wrong', 0).lesson, lesson)).toBe(1);
  });
});
