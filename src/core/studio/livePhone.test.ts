import { describe, expect, it } from 'vitest';
import type { LessonSource } from '../lessons/source';
import { emptyBook, errandBookSchema } from '../errands/errands';
import { liveShown, withLive } from '../errands/liveNotes';
import { phoneNotes } from './livePhone';

const lesson: LessonSource = {
  schemaVersion: 2, id: 'my-lesson', version: 1, topic: 'D1', needs: [],
  steps: [
    { kind: 'show', blocks: [{ type: 'say', text: 'Look.' }, { type: 'note', text: 'Slowly.' }] },
    { kind: 'try', blocks: [{ type: 'note', text: 'x'.repeat(5000) }, { type: 'task' }] },
  ],
};

const liveNotes = (of: LessonSource, name: string, step: number, at: number) => phoneNotes(of, name, step, (i) => `Step ${i + 1}`, at);

describe('the teacher\'s notes on the phone (ft_1_43 rule 7)', () => {
  it('ft_1_43.AC10 are those of this step and the next, the student\'s words left out, and fit the home book however long they are', () => {
    const first = liveNotes(lesson, 'Half steps', 0, 1000);
    expect(first).toMatchObject({ lesson: 'Half steps', step: 1, of: 2, now: { title: 'Step 1', notes: ['Slowly.'] }, next: { title: 'Step 2' } });
    expect(errandBookSchema.safeParse(withLive(emptyBook(), first)).success).toBe(true);
    expect(liveNotes(lesson, '', 1, 1000)).toMatchObject({ step: 2, next: null });
    expect(liveNotes(lesson, 'Half steps', 2, 1000)).toMatchObject({ step: 3, now: null, next: null });
  });

  it('ft_1_43.AC10 go when the lesson ends, and are not shown once the teacher\'s window stopped writing', () => {
    const book = withLive(emptyBook(), liveNotes(lesson, 'Half steps', 0, 1_000_000));
    expect(liveShown(book, 1_030_000)?.step).toBe(1);
    expect(liveShown(book, 1_100_000)).toBeNull();
    expect(withLive(book, null)).toEqual(emptyBook());
  });
});
