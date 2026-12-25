/** What the teacher's phone shows of the lesson taught in live mode (ft_1_43 rule 7), as the home book holds it (`core/errands/liveNotes.ts`). Pure. */
import { LIVE_MOST, type LiveNotes } from '../errands/liveNotes';
import type { LessonSource } from '../lessons/source';
import { notesFor } from './live';

const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1)}…` : text);

/** `lesson`, called `name`, at step `step` (from 0; its length once done), at `at` ms; `title` names a step. */
export function phoneNotes(lesson: LessonSource, name: string, step: number, title: (step: number) => string, at: number): LiveNotes {
  const of = lesson.steps.length;
  const notes = (i: number) => (i < of ? { title: cut(title(i), LIVE_MOST.name), notes: notesFor(lesson, i).filter((n) => n !== '').slice(0, LIVE_MOST.notes).map((n) => cut(n, LIVE_MOST.chars)) } : null);
  return { lesson: cut(name, LIVE_MOST.name) || '?', step: Math.min(step, of) + 1, of, now: notes(step), next: notes(step + 1), at };
}
