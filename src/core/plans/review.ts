/**
 * A review node's topics (ft_1_45 rule 4, core_16 rule 1): a review asks the due recall cards (core_15) of the topics it
 * reviews. `AX-3 provisional:` those are the topics of the lessons linked into it (a group by the lessons it holds), else,
 * when nothing links into it, of every lesson in its plan; a plan does not name a review's topics yet. Pure.
 */
import type { TopicId } from '../knowledge/topics';
import type { Plan } from './plan';

export function reviewTopics(plan: Plan, node: string, topicOf: (lesson: string) => TopicId | undefined): TopicId[] {
  const held = (id: string): string[] => {
    const inside = plan.nodes.filter((n) => n.group === id);
    return inside.length === 0 ? [id] : inside.flatMap((n) => held(n.id));
  };
  const into = plan.links.filter((l) => l.to === node).flatMap((l) => held(l.from));
  const ids = into.length > 0 ? new Set(into) : new Set(plan.nodes.map((n) => n.id));
  const topics = plan.nodes.filter((n) => ids.has(n.id) && n.kind === 'lesson' && n.ref !== undefined).map((n) => topicOf(n.ref!));
  return [...new Set(topics.filter((t): t is TopicId => t !== undefined))];
}
