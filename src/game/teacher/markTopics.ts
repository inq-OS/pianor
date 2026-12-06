import type { PlayerRoad } from '../../core/plans/playerRoad';
import { LESSONS, TEST_SPECS } from '../lessonContent';

/**
 * The topics of a player's plans, for the teacher's Marks page (ft_1_43 rule 6, read back per topic): each lesson node's
 * topic and each test's topics (a test node, or a test on a link), in the order the plans hold them, each once.
 */
export function planTopics(roads: readonly PlayerRoad[]): string[] {
  const topics: string[] = [];
  const testTopics = (id: string) => TEST_SPECS.find((s) => s.id === id)?.topics ?? [];
  for (const { plan } of roads) {
    for (const node of plan.nodes) {
      if (node.kind === 'lesson' && node.ref !== undefined) {
        const topic = LESSONS.find((l) => l.id === node.ref)?.topic;
        if (topic !== undefined) topics.push(topic);
      }
      if (node.kind === 'test' && node.ref !== undefined) topics.push(...testTopics(node.ref));
    }
    for (const link of plan.links) if (link.test !== undefined) topics.push(...testTopics(link.test));
  }
  return [...new Set(topics)];
}
