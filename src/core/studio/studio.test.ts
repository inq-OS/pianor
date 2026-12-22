// Covers core_17 rule 5, rule 9.
import { describe, expect, it } from 'vitest';
import halfStep from '../../../content/lessons/half-step.json';
import { lessonSourceSchema, type LessonSource } from '../lessons/source';
import { copyShippedLesson, draftLesson, emptyStudio, newLesson, saveDrafts, saveLesson, studioLesson } from './studio';

const shipped = lessonSourceSchema.parse(halfStep);
const words = (key: string) => `words of ${key}`;

describe('the studio document (core_17 slice 3)', () => {
  it('core_17 rule 9: a copy of a shipped lesson is a master of its own, naming the lesson and version it came from, in the teacher\'s words', () => {
    const studio = copyShippedLesson(emptyStudio(), shipped, words);
    expect(studio.lessons).toHaveLength(1);
    const [copy] = studio.lessons;
    expect(copy!.from).toEqual({ lesson: 'half-step', version: shipped.version });
    expect(copy!.source.id).not.toBe('half-step');
    expect(copy!.source.version).toBe(1);
    const said = copy!.source.steps.flatMap((s) => s.blocks).filter((b) => b.type === 'say').map((b) => b.text);
    expect(said.length).toBeGreaterThan(0);
    // a string key of a shipped lesson becomes words the teacher can change (never a key in the teacher's own lesson)
    for (const text of said) expect(text.startsWith('words of lessons.')).toBe(true);
    // the steps and their notes are the shipped lesson's
    expect(copy!.source.steps.map((s) => s.kind)).toEqual(shipped.steps.map((s) => s.kind));
  });

  it('core_17 rule 9: a second copy of the same lesson gets an id of its own', () => {
    const twice = copyShippedLesson(copyShippedLesson(emptyStudio(), shipped, words), shipped, words);
    const ids = twice.lessons.map((l) => l.source.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('core_17 rule 5: each save of a master is a new version; the document itself is never changed in place', () => {
    const studio = newLesson(emptyStudio(), 'C1');
    const id = studio.lessons[0]!.source.id;
    const before = structuredClone(studio);
    const edited: LessonSource = { ...studio.lessons[0]!.source, steps: [{ kind: 'show', blocks: [{ type: 'keys', notes: [60] }] }] };
    const saved = saveLesson(studio, edited);
    expect(studio).toEqual(before);
    expect(studioLesson(saved, id)!.source.version).toBe(2);
    expect(studioLesson(saved, id)!.source.steps[0]!.blocks).toEqual([{ type: 'keys', notes: [60] }]);
  });

  it('core_17 rule 7: a new lesson starts as the six steps of the default template on its topic, and passes the lesson format', () => {
    const studio = newLesson(emptyStudio(), 'C1');
    const lesson = studio.lessons[0]!.source;
    expect(lesson.topic).toBe('C1');
    expect(lesson.steps.map((s) => s.kind)).toEqual(['show', 'copy', 'pitfall', 'try', 'playAlong', 'check']);
    expect(lessonSourceSchema.safeParse(lesson).success).toBe(true);
  });

  it('a draft keeps the lesson\'s version while the teacher writes; leaving it saves the next version', () => {
    const studio = newLesson(emptyStudio(), 'C1');
    const lesson = studio.lessons[0]!.source;
    const drafted = draftLesson(studio, { ...lesson, needs: ['A1'] });
    expect(drafted.lessons[0]!.source).toMatchObject({ version: 1, needs: ['A1'] });
    expect(saveLesson(drafted, drafted.lessons[0]!.source).lessons[0]!.source.version).toBe(2);
  });

  it('a lesson left as a draft (the tab closed on the desk) gets its next version on the next start, once', () => {
    const two = newLesson(newLesson(emptyStudio(), 'C1'), 'D1');
    const [first, second] = two.lessons;
    const left = draftLesson(two, { ...first!.source, needs: ['A1'] });
    const started = saveDrafts(left);
    expect(started.lessons.map((l) => l.source.version)).toEqual([2, 1]);
    expect(started.lessons[0]!.source.needs).toEqual(['A1']);
    expect(started.lessons[1]).toBe(second);
    // nothing left to make: the next start changes nothing, as after the teacher left the lesson themselves
    expect(saveDrafts(started)).toBe(started);
    const closed = saveLesson(left, left.lessons[0]!.source);
    expect(saveDrafts(closed)).toBe(closed);
  });

  it('a save of a lesson the document does not hold is refused', () => {
    const studio = emptyStudio();
    expect(() => saveLesson(studio, shipped)).toThrow(/half-step/);
  });
});
