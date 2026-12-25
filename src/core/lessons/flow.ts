/**
 * The ways of a lesson (core_17 rule 11): each step leads on to the one after it, or where its right way says, and a wrong
 * answer may lead to any step. A wrong way is walked a few times at most (`LESSON_RULES.wrongWays`), so only a ring of right
 * ways would never end; the studio refuses one. Pure.
 */
import { playedSteps } from './run';
import type { LessonSource } from './source';

/** The steps of a ring of right ways, by their places, the first of them again at its end; null when every way comes to the lesson's end. */
export function endlessRing(lesson: LessonSource): number[] | null {
  const right = playedSteps(lesson).map((s) => s.way.right);
  for (const start of right.keys()) {
    const seen: number[] = [];
    let at = start;
    while (at < right.length && !seen.includes(at)) {
      seen.push(at);
      at = right[at]!;
    }
    if (at < right.length) return [...seen.slice(seen.indexOf(at)), at];
  }
  return null;
}
