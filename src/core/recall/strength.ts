/**
 * Recall strength for the skill axes (core_14 rules 4 and 5, core_15): a topic's strength at a time is the mean FSRS
 * retrievability of its recall cards, and an axis's current value is `skillValues` weighted by it, so the current value fades
 * with the days since a review while the best value kept never falls (program-curriculum choice 4). Pure: no DOM, no
 * engine; the time is the caller's (an ISO string).
 *
 * `AX-3 provisional:` a topic with no card, or only cards never reviewed, keeps full strength: the recall clock of a topic
 * starts at its first review, and a topic no card asks is not on it.
 */
import type { Knowledge } from '../knowledge/knowledge';
import { skillValues, type KnowledgeRules, type RecallStrength, type SkillValues } from '../knowledge/skills';
import type { TopicId } from '../knowledge/topics';
import { retrievability } from './fsrs';

/** Each topic's recall strength at `at`: the mean retrievability of its reviewed cards; 1 for a topic with none. */
export function recallStrength(knowledge: Knowledge, at: string): RecallStrength {
  const sums = new Map<TopicId, { sum: number; cards: number }>();
  for (const card of knowledge.cards ?? []) {
    if (card.fsrs.reps === 0) continue;
    const held = sums.get(card.topic) ?? { sum: 0, cards: 0 };
    sums.set(card.topic, { sum: held.sum + retrievability(card.fsrs, at), cards: held.cards + 1 });
  }
  return (topic) => {
    const held = sums.get(topic);
    return held ? held.sum / held.cards : 1;
  };
}

/** Each skill axis's current value at `at` (core_14 rule 5): weighted by the topics' recall strength then. */
export function currentSkills(knowledge: Knowledge, rules: KnowledgeRules, at: string): SkillValues {
  return skillValues(knowledge, rules, recallStrength(knowledge, at));
}
