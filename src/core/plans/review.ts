/**
 * A review node's topics (ft_1_45 rule 4, core_16 rule 1): a review asks the due recall cards (core_15) of the topics it
 * reviews. `AX-3 provisional:` those are the topics of the nearest lessons before it: the ones linked into it (a group by the
 * lessons it holds), else, through the pieces and trainers between, the ones before those; when nothing comes before it, every
 * lesson of its plan that does not come after it (a lesson that waits for the review can never be learnt before it). A plan
 * does not name a review's topics yet. Pure.
 */
import type { TopicId } from '../knowledge/topics';
import type { Plan } from './plan';

export function reviewTopics(plan: Plan, node: string, topicOf: (lesson: string) => TopicId | undefined): TopicId[] {
  const groupOf = new Map(plan.nodes.map((n) => [n.id, n.group]));
  const held = (id: string): string[] => {
    const inside = plan.nodes.filter((n) => n.group === id);
    return inside.length === 0 ? [id] : inside.flatMap((n) => held(n.id));
  };
  /** What stands right before: what is linked in, else what is linked into the group holding it. */
  const before = (id: string): string[] => {
    const into = plan.links.filter((l) => l.to === id).flatMap((l) => held(l.from)), group = groupOf.get(id);
    return into.length > 0 || group === undefined ? into : before(group);
  };
  const topicsIn = (ids: ReadonlySet<string>): TopicId[] => {
    const topics = plan.nodes.filter((n) => ids.has(n.id) && n.kind === 'lesson' && n.ref !== undefined).map((n) => topicOf(n.ref!));
    return [...new Set(topics.filter((t): t is TopicId => t !== undefined))];
  };
  const first = before(node), seen = new Set([node, ...first]);
  for (let step = first; step.length > 0;) {
    const topics = topicsIn(new Set(step));
    if (topics.length > 0) return topics;
    step = [...new Set(step.flatMap(before))].filter((id) => !seen.has(id));
    for (const id of step) seen.add(id);
  }
  if (first.length > 0) return [];
  // the review's own unit counts as after it only by what the unit is linked to, not by what else it holds
  const after = new Set<string>();
  const follow = (id: string): void => {
    const group = groupOf.get(id);
    if (group !== undefined) for (const l of plan.links) if (l.from === group) reach(l.to);
    for (const l of plan.links) if (l.from === id) reach(l.to);
  };
  const reach = (id: string): void => {
    for (const at of new Set([id, ...held(id)])) if (!after.has(at)) { after.add(at); follow(at); }
  };
  follow(node);
  return topicsIn(new Set(plan.nodes.map((n) => n.id).filter((id) => !after.has(id))));
}
