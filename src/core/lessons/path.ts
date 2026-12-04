/**
 * The path through the lessons (ft_1_39 rule 13, d305): the lesson book's tree is a plan (`content/curricula/lesson-book.json`),
 * and the book suggests the lesson the plan's road suggests. Nothing is locked: the suggestion only marks one lesson. Pure:
 * no DOM, no engine.
 */
import type { Plan, PlanLink } from '../plans/plan';
import { road } from '../plans/road';
import type { Lesson } from './lesson';

/**
 * The suggested next lesson: the one the road over the book's plan suggests from the medals kept by lesson id (the knowledge
 * document's `medals`). Null when the road suggests none, or suggests a node that is no written lesson.
 */
export function suggestedLesson(plan: Plan, lessons: readonly Lesson[], medals: Readonly<Record<string, unknown>>): Lesson | null {
  const id = road(plan, { medals }).suggested;
  const ref = plan.nodes.find((n) => n.id === id)?.ref;
  return lessons.find((l) => l.id === ref) ?? null;
}

/**
 * The tree the lessons' own needs make, as needs links by lesson id: `from` is a written lesson whose topic `to` needs. A
 * needed topic with no written lesson makes no link. The book's plan must hold exactly these.
 */
export function lessonTreeLinks(lessons: readonly Lesson[]): PlanLink[] {
  const byTopic = new Map(lessons.map((l) => [l.topic, l.id]));
  return lessons.flatMap((l) => l.needs.flatMap((topic): PlanLink[] => {
    const from = byTopic.get(topic);
    return from === undefined ? [] : [{ from, to: l.id, kind: 'needs' }];
  }));
}
