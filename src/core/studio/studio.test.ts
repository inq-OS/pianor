// Covers core_17 rule 5, rule 9.
import { describe, expect, it } from 'vitest';
import halfStep from '../../../content/lessons/half-step.json';
import { lessonSourceSchema, type LessonSource } from '../lessons/source';
import { ownLessonName } from './names';
import { copyShippedLesson, draftLesson, duplicateLesson, emptyStudio, lessonChanged, newLesson, rememberGone, removeLesson, renameLesson, saveDrafts, saveLesson, studioLesson } from './studio';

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

  it('a lesson takes the teacher\'s own name, which is no new version, and an empty one gives it its topic\'s back', () => {
    const studio = newLesson(newLesson(emptyStudio(), 'D1'), 'D1');
    const names = (s: typeof studio) => s.lessons.map((l) => ownLessonName(s.lessons.map((x) => x.source), l.source.id));
    expect(names(studio)).toEqual(['Half steps', 'Half steps 2']);
    const named = renameLesson(studio, 'my-lesson', '  Steps for Tuesday ');
    // the unnamed one is then the only one by its topic's name
    expect(names(named)).toEqual(['Steps for Tuesday', 'Half steps']);
    expect(named.lessons[0]!.source.version).toBe(1);
    expect(lessonSourceSchema.safeParse(renameLesson(studio, 'my-lesson', 'x'.repeat(80)).lessons[0]!.source).success).toBe(true);
    expect(renameLesson(named, 'my-lesson', ' ')).toEqual(studio);
  });

  it('a second lesson like the first stands right after it, with an id and versions of its own; removing one takes its variants along', () => {
    const studio = newLesson(copyShippedLesson(emptyStudio(), shipped, words), 'C1');
    const twice = duplicateLesson(saveLesson(studio, studio.lessons[0]!.source), 'my-half-step', '(copy)');
    // a name at its longest is cut, never the mark
    const long = duplicateLesson(renameLesson(studio, 'my-half-step', 'x'.repeat(32)), 'my-half-step', '(copy)').lessons[1]!.source.title!;
    expect(long.endsWith('x (copy)')).toBe(true);
    expect(long).toHaveLength(32);
    expect(twice.lessons.map((l) => [l.source.id, l.source.version, l.source.title])).toEqual([['my-half-step', 2, undefined], ['my-half-step-2', 1, 'Half steps (copy)'], ['my-lesson', 1, undefined]]);
    expect(twice.lessons[1]!.from).toEqual(twice.lessons[0]!.from);
    expect(twice.lessons[1]!.source.steps).toEqual(twice.lessons[0]!.source.steps);
    const varied = { ...twice, variants: ['my-half-step', 'my-half-step-2'].map((lesson) => ({ id: `v-${lesson}`, lesson, version: 1, ops: [] })) };
    const left = removeLesson(varied, 'my-half-step');
    expect(left.lessons.map((l) => l.source.id)).toEqual(['my-half-step-2', 'my-lesson']);
    expect(left.variants.map((v) => v.lesson)).toEqual(['my-half-step-2']);
  });

  it('a removed lesson\'s id is never another lesson\'s, for a student may hold its place on the road or its medal', () => {
    const first = newLesson(emptyStudio(), 'D1');
    const next = newLesson(removeLesson(first, 'my-lesson'), 'C1');
    expect(next.lessons.map((l) => l.source.id)).toEqual(['my-lesson-2']);
    // where it was given it is named as not found, never by its id
    expect(ownLessonName([], 'my-lesson')).toBe('Lesson not found');
    // the same when a new lesson is undone; undoing a removal brings the lesson back under its own id
    expect(newLesson(rememberGone(first, emptyStudio()), 'C1').lessons[0]!.source.id).toBe('my-lesson-2');
    expect(rememberGone(removeLesson(first, 'my-lesson'), first)).toEqual(first);
  });

  it('a new name alone does not count as a change of the lesson', () => {
    const lesson = newLesson(emptyStudio(), 'D1').lessons[0]!.source;
    expect(lessonChanged(lesson, { ...lesson, title: 'Tuesday' })).toBe(false);
    expect(lessonChanged(lesson, { ...lesson, steps: lesson.steps.slice(1) })).toBe(true);
  });

  it('a save of a lesson the document does not hold is refused', () => {
    const studio = emptyStudio();
    expect(() => saveLesson(studio, shipped)).toThrow(/half-step/);
  });
});
