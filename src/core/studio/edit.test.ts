// Covers ft_1_43 rule 3, core_17 rule 2.
import { describe, expect, it } from 'vitest';
import { lessonSourceSchema, type LessonSource } from '../lessons/source';
import { addBlock, addStep, changedStep, moveStep, pressFingerKey, removeBlock, removeStep, setBlock, toggleNote } from './edit';

const lesson: LessonSource = lessonSourceSchema.parse({ schemaVersion: 2, id: 'my-lesson', version: 1, topic: 'D1', needs: [], steps: [{ kind: 'show', blocks: [] }] });

describe('editing a lesson in the studio (ft_1_43 rule 3)', () => {
  it('a step is added after the chosen one, moved and removed; the last step is never removed', () => {
    const two = addStep(lesson, 0, 'try');
    expect(two.steps.map((s) => s.kind)).toEqual(['show', 'try']);
    expect(moveStep(two, 1, -1).steps.map((s) => s.kind)).toEqual(['try', 'show']);
    expect(moveStep(two, 0, -1)).toBe(two);
    expect(removeStep(two, 0).steps.map((s) => s.kind)).toEqual(['try']);
    expect(removeStep(lesson, 0)).toBe(lesson);
  });

  it('an undo or a redo shows the step it changed', () => {
    const three = addStep(addStep(lesson, 0, 'try'), 1, 'check');
    expect(changedStep(removeStep(three, 1), three)).toBe(1);
    expect(changedStep(three, removeStep(three, 2))).toBe(1);
    expect(changedStep(three, addBlock(three, 2, { type: 'say', text: 'Count.' }))).toBe(2);
    expect(changedStep(three, { ...three, title: 'Mine' })).toBeNull();
  });

  it('blocks are added, changed and removed in a step, and the lesson stays valid', () => {
    let edited = addBlock(lesson, 0, { type: 'say', text: 'Count the keys.' });
    edited = addBlock(edited, 0, { type: 'staff', notes: [60], marks: [] });
    edited = setBlock(edited, 0, 0, { type: 'say', text: 'Count every key.' });
    expect(edited.steps[0]!.blocks).toEqual([{ type: 'say', text: 'Count every key.' }, { type: 'staff', notes: [60], marks: [] }]);
    expect(removeBlock(edited, 0, 0).steps[0]!.blocks).toEqual([{ type: 'staff', notes: [60], marks: [] }]);
    expect(lessonSourceSchema.safeParse(edited).success).toBe(true);
    // the lesson in the studio is not changed in place (undo keeps the old one)
    expect(lesson.steps[0]!.blocks).toEqual([]);
  });

  it('a note clicked on the staff is added in order of placing, clicked again it goes; the keys block follows the same notes', () => {
    const one = toggleNote([], 64);
    expect(toggleNote(toggleNote(one, 60), 64)).toEqual([60]);
    expect(toggleNote([60, 62], 64)).toEqual([60, 62, 64]);
  });
});

describe('finger marks put on the keys in the studio (ft_1_44 rule 2)', () => {
  const marks = [{ midi: 60, finger: 1 }, { midi: 64, finger: 3 }];
  it('a press on a key with no mark puts the lowest finger not yet used there, in the hand of the marks', () => {
    expect(pressFingerKey(marks, 67, 0, 5)).toEqual([...marks, { midi: 67, finger: 2 }]);
    expect(pressFingerKey([{ midi: 48, finger: 5, hand: 'L' }], 52, 0, 5)).toEqual([{ midi: 48, finger: 5, hand: 'L' }, { midi: 52, finger: 1, hand: 'L' }]);
  });

  it('a press on a key with a mark steps it to the key\'s next slot, round to the front', () => {
    expect(pressFingerKey(marks, 60, 0, 5)).toEqual([{ midi: 60, finger: 1, slot: 1 }, marks[1]]);
    expect(pressFingerKey([{ midi: 61, finger: 2, slot: 2 }], 61, 2, 3)).toEqual([{ midi: 61, finger: 2, slot: 0 }]);
  });

  it('a sixth mark is not put: five fingers to a hand', () => {
    const five = [60, 62, 64, 65, 67].map((midi, i) => ({ midi, finger: i + 1 }));
    expect(pressFingerKey(five, 69, 0, 5)).toEqual(five);
  });
});
