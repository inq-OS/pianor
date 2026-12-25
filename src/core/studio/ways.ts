/**
 * The ways of a lesson's steps as the flow view edits them (ft_1_43 rule 10, core_17 rule 11). Each edit returns a new lesson
 * and leaves it valid; one that would send right answers round a ring for ever is not made, and says which steps the ring
 * goes through. Pure: no DOM.
 */
import { endlessRing, waysOf } from '../lessons/flow';
import { playedSteps } from '../lessons/run';
import type { LessonSource, LessonStep } from '../lessons/source';
import { medalStepOf } from './exercises';

export type Side = 'right' | 'wrong';

/** What a step does with a wrong answer: it may go its own way, it is asked until it is right (`run`, the questions go on until so many are right in a row; `medal`), or nothing is asked. */
export type Asks = 'may' | 'run' | 'medal' | 'nothing';
export function asksOf(lesson: LessonSource): Asks[] {
  const medal = medalStepOf(lesson);
  return playedSteps(lesson).map(({ task }, i) => (!task ? 'nothing' : i === medal ? 'medal' : task.items && task.count === undefined ? 'run' : 'may'));
}

/** A way of the flow: from a step to one that is not simply the next, or to the next. */
export interface Way { readonly from: number; readonly to: number; readonly side: Side }

/** Every way a student can go, as places in the lesson; a way to the lesson's end (its number of steps) is left out. */
export function waysIn(lesson: LessonSource): Way[] {
  const asks = asksOf(lesson);
  return waysOf(lesson).flatMap(({ right, wrong }, from): Way[] => [
    ...(right < lesson.steps.length ? [{ from, to: right, side: 'right' as const }] : []),
    ...(wrong !== null && asks[from] === 'may' ? [{ from, to: wrong, side: 'wrong' as const }] : []),
  ]);
}

/** The steps no way leads to: the student never sees them. */
export function neverReached(lesson: LessonSource): number[] {
  const ways = waysIn(lesson), seen = new Set([0]);
  for (const at of seen) for (const way of ways) if (way.from === at) seen.add(way.to);
  return lesson.steps.map((_, i) => i).filter((i) => !seen.has(i));
}

/** The lesson with an id on step `at`, so that a way can name it. */
function named(lesson: LessonSource, at: number): { lesson: LessonSource; id: string } {
  const { id: held, kind } = lesson.steps[at]!;
  if (held !== undefined) return { lesson, id: held };
  const base = kind.toLowerCase(), taken = new Set(lesson.steps.map((s) => s.id));
  let n = 1;
  while (taken.has(`${base}-${n}`)) n++;
  const id = `${base}-${n}`;
  return { lesson: { ...lesson, steps: lesson.steps.map((s, i) => (i === at ? { ...s, id } : s)) }, id };
}

/** Step `at` leading to step `to` after a right or a wrong answer; null: to the next after a right one, asked until it is right after a wrong one. `ring`: the way was not made, for right answers would go round these steps for ever. */
export function setWay(lesson: LessonSource, at: number, side: Side, to: number | null): { lesson: LessonSource; ring: number[] | null } {
  if (!lesson.steps[at] || to === at || (to !== null && !lesson.steps[to])) return { lesson, ring: null };
  const made = to === null || (side === 'right' && to === at + 1) ? { lesson, id: null } : named(lesson, to);
  const other: Side = side === 'right' ? 'wrong' : 'right';
  const next = { ...made.lesson, steps: made.lesson.steps.map((step, i): LessonStep => {
    if (i !== at) return step;
    const kept = step.way?.[other], way = { ...(kept === undefined ? {} : { [other]: kept }), ...(made.id === null ? {} : { [side]: made.id }) };
    return { ...(step.id === undefined ? {} : { id: step.id }), kind: step.kind, blocks: step.blocks, ...(Object.keys(way).length > 0 && { way }) };
  }) };
  const ring = endlessRing(next);
  return ring && !endlessRing(lesson) ? { lesson, ring } : { lesson: next, ring: null };
}
