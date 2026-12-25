// Covers core_17 rule 11 on the desk: the roots a step is played on, and the steps that go round them with it.
import { describe, expect, it } from 'vitest';
import { noteName } from '../chart/pitch';
import { rootGroups } from '../lessons/roots';
import { resolveLesson } from '../lessons/variant';
import { lessonSourceSchema } from '../lessons/source';
import { addStep, moveStep, removeStep } from './edit';
import { mayHaveRoots, rootName, setLast, toggleRoot } from './rootsEdit';
import { newVersion, editVersion, versionView } from './variants';
import { setWay } from './ways';

const lesson = lessonSourceSchema.parse({ schemaVersion: 2, id: 'mine', version: 1, topic: 'D1', needs: [], steps: [
  { kind: 'listen', blocks: [{ type: 'sound', notes: [60, 64, 67], shown: true }] },
  { kind: 'copy', blocks: [{ type: 'task', ask: { notes: [60, 63, 67], chords: [3] } }] },
  { kind: 'explain', blocks: [{ type: 'say', text: 'Good' }] },
  { kind: 'try', blocks: [{ type: 'task', items: { kind: 'step', semitones: 1, direction: 'up' }, count: 1 }] },
] });

describe('the roots of a step on the desk', () => {
  it('are put in the order pressed, the question after an example going along', () => {
    const made = toggleRoot(toggleRoot(lesson, 0, 7), 0, -2);
    expect(rootGroups(made)).toEqual([{ first: 0, last: 1, roots: [0, 7, -2] }]);
    expect(lessonSourceSchema.parse(made)).toEqual(made);
    expect(rootGroups(toggleRoot(lesson, 1, 7))).toEqual([{ first: 1, last: 1, roots: [0, 7] }]);
    expect(rootGroups(toggleRoot(made, 0, 0))[0]!.roots).toEqual([7, -2]);
  });

  it('leave the lesson as it was once only the written one is left', () => {
    expect(toggleRoot(toggleRoot(lesson, 0, 7), 0, 7)).toEqual(lesson);
    expect(toggleRoot(lesson, 0, 0)).toBe(lesson);
  });

  it('take as many steps along as the teacher says, never the one with the medal', () => {
    const made = toggleRoot(lesson, 0, 7);
    expect(rootGroups(setLast(made, 0, 0))[0]!.last).toBe(0);
    expect(rootGroups(setLast(made, 0, 3))[0]!.last).toBe(2);
    expect([0, 1, 2, 3].map((i) => mayHaveRoots(lesson, i))).toEqual([true, true, false, false]);
  });

  it('are named from the note the step is written on', () => {
    expect([-5, -2, 0, 3, 6].map((by) => noteName(rootName(lesson, 0, by)!))).toEqual(['G3', 'Bb3', 'C4', 'Eb4', 'F#4']);
    expect(rootName(lesson, 2, 0)).toBeNull();
  });

  it('stay with a step whose ways are changed, and with a version\'s own step', () => {
    const made = toggleRoot(lesson, 0, 7);
    expect(rootGroups(setWay(made, 0, 'right', 2).lesson)).toEqual(rootGroups(made));
    const studio = newVersion({ schemaVersion: 1, lessons: [{ source: lesson }], variants: [] } as never, 'mine');
    const added = editVersion(studio, 'mine-v1', (l) => ({ ...l, steps: [l.steps[0]!, { kind: 'listen', blocks: lesson.steps[0]!.blocks }, ...l.steps.slice(1)] })).studio;
    const rooted = editVersion(added, 'mine-v1', (l) => toggleRoot(l, 1, 7)).studio;
    expect(versionView(lesson, rooted.variants[0]!).lesson.steps[1]!.roots).toEqual([0, 7]);
  });
});

describe('steps that go round roots together, when steps come and go', () => {
  const pair = toggleRoot(lesson, 0, 7);
  it('a step put between goes along, one put after does not', () => {
    expect(rootGroups(addStep(pair, 0, 'explain'))).toEqual([{ first: 0, last: 2, roots: [0, 7] }]);
    expect(rootGroups(addStep(pair, 1, 'explain'))).toEqual(rootGroups(pair));
  });

  it('the first taken out leaves its roots to the next, which joins no other group', () => {
    expect(rootGroups(removeStep(pair, 0))).toEqual([{ first: 0, last: 0, roots: [0, 7] }]);
    const two = { ...pair, steps: [{ ...pair.steps[0]!, roots: [0, 5] }, pair.steps[1]!, { ...pair.steps[0]!, roots: [0, 2] }, { ...pair.steps[1]! }, ...pair.steps.slice(2)] };
    expect(rootGroups(removeStep(two, 2))).toEqual([{ first: 0, last: 1, roots: [0, 5] }, { first: 2, last: 2, roots: [0, 2] }]);
  });

  it('two that change places keep the roots on the first of them', () => {
    const turned = moveStep(pair, 0, 1);
    expect(turned.steps.slice(0, 2).map((s) => s.kind)).toEqual(['copy', 'listen']);
    expect(rootGroups(turned)).toEqual(rootGroups(pair));
  });

  it('a version that leaves out the first, or puts a step between, asks the question on every root still', () => {
    const studio = newVersion({ schemaVersion: 1, lessons: [{ source: pair }], variants: [] } as never, 'mine');
    const shown = (change: Parameters<typeof editVersion>[2]) => {
      const { variants } = editVersion(studio, 'mine-v1', change).studio;
      expect(rootGroups(versionView(pair, variants[0]!).lesson)).toEqual(rootGroups(resolveLesson(pair, variants, { role: 'student' })));
      return rootGroups(resolveLesson(pair, variants, { role: 'student' }));
    };
    expect(shown((l) => removeStep(l, 0))).toEqual([{ first: 0, last: 0, roots: [0, 7] }]);
    expect(shown((l) => addStep(l, 0, 'explain'))).toEqual([{ first: 0, last: 2, roots: [0, 7] }]);
  });
});
