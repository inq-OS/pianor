/**
 * The ways of a lesson (core_17 rule 11): each step leads on to the one after it, or where its right way says, and a wrong
 * answer may lead to any step. A wrong way is walked a few times at most (`LESSON_RULES.wrongWays`), so only a ring of right
 * ways would never end; the studio refuses one, and a lesson is never played round one. Pure.
 */
import type { LessonSource } from './source';

/** Where a step leads, as places in the lesson: after a right answer, and after a wrong one (null: it is asked until it is right). */
export interface StepWay {
  right: number;
  wrong: number | null;
}

/** The place of the step a way or a version's change names: by its id, else the first of its kind, as a version's operations do; -1 when there is none. */
export function placeOf(steps: LessonSource['steps'], ref: string): number {
  const at = steps.findIndex((s) => s.id === ref);
  return at < 0 ? steps.findIndex((s) => s.kind === ref) : at;
}

/** The ways as written; one to a step that is not there (left out of a version) is none. */
function written({ steps }: Pick<LessonSource, 'steps'>): StepWay[] {
  const place = (ref: string | undefined) => { const at = ref === undefined ? -1 : placeOf(steps, ref); return at < 0 ? null : at; };
  return steps.map(({ way }, i) => ({ right: place(way?.right) ?? i + 1, wrong: place(way?.wrong) }));
}

function ringIn(ways: readonly StepWay[]): number[] | null {
  for (const start of ways.keys()) {
    const seen: number[] = [];
    let at = start;
    while (at < ways.length && !seen.includes(at)) {
      seen.push(at);
      at = ways[at]!.right;
    }
    if (at < ways.length) return [...seen.slice(seen.indexOf(at)), at];
  }
  return null;
}

/** The steps of a ring of right ways, by their places, the first of them again at its end; null when every way comes to the lesson's end. */
export const endlessRing = (lesson: Pick<LessonSource, 'steps'>): number[] | null => ringIn(written(lesson));

/** The ways as played: a ring (a version may leave out the step that led out of it) is opened where it turns back, which leads on to the next step. */
export function waysOf(lesson: Pick<LessonSource, 'steps'>): StepWay[] {
  const ways = written(lesson);
  for (let ring = ringIn(ways); ring; ring = ringIn(ways)) {
    const back = ring.find((at) => ways[at]!.right <= at)!;
    ways[back]!.right = back + 1;
  }
  return ways;
}
