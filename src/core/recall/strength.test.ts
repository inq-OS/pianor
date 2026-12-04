// Covers core_14.AC5.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import knowledgeJson from '../../../content/curriculum/knowledge.json';
import skillsJson from '../../../content/curriculum/skills.json';
import { catalogTopicIds, loadCatalog } from '../lessons/catalog.ts';
import type { Evidence } from '../knowledge/evidence.ts';
import { addEvidence, emptyKnowledge, type Knowledge } from '../knowledge/knowledge.ts';
import { loadLadderRules } from '../knowledge/ladder.ts';
import { loadSkillTable, raiseKnowledge, skillValues, type KnowledgeRules } from '../knowledge/skills.ts';
import type { RecallCard } from './cards.ts';
import { newSchedule, nextSchedule, retrievability } from './fsrs.ts';
import { addCards } from './recall.ts';
import { currentSkills, recallStrength } from './strength.ts';

const day = (n: number, hour = 10) => new Date(Date.UTC(1998, 10, 17 + n, hour)).toISOString();
const topics = catalogTopicIds(loadCatalog(catalogJson));
const rules: KnowledgeRules = {
  ladder: { rules: loadLadderRules(knowledgeJson), lessonTopics: { 'half-step': 'D1' } }, skills: loadSkillTable(skillsJson, new Set(topics)), topics,
};
const reviewedOn = (id: string, topic: string, n: number): RecallCard =>
  ({ id, topic, ask: { kind: 'hear', generator: 'step' }, fsrs: nextSchedule(newSchedule(day(n)), 3, day(n), 0.9) });
const fresh = (id: string, topic: string): RecallCard => ({ id, topic, ask: { kind: 'hear', generator: 'step' }, fsrs: newSchedule(day(1)) });
const round = (n: number, topic: string): Evidence => ({ at: day(n), topics: [topic], source: 'trainer', ref: `ear:${topic}`, items: 200, firstTry: 200 });

describe('recall strength for the skill axes (core_14 rule 5, core_15)', () => {
  it('core_14.AC5 a topic\'s recall strength is the mean retrievability of its reviewed cards at the day asked', () => {
    const a = reviewedOn('a', 'O1', 0);
    const b = reviewedOn('b', 'O1', 4);
    const k = addCards(emptyKnowledge(), [a, b]);
    const strength = recallStrength(k, day(10));
    expect(strength('O1')).toBeCloseTo((retrievability(a.fsrs, day(10)) + retrievability(b.fsrs, day(10))) / 2, 12);
    expect(strength('O1')).toBeLessThan(1);
  });

  it('core_14.AC5 AX-3 provisional: a topic with no card, or only cards never reviewed, keeps full strength', () => {
    const k = addCards(emptyKnowledge(), [fresh('a', 'O1')]);
    expect(recallStrength(k, day(30))('O1')).toBe(1);
    expect(recallStrength(k, day(30))('O2')).toBe(1);
    expect(recallStrength(emptyKnowledge(), day(30))('O1')).toBe(1);
  });

  it('core_14.AC5 the current value fades with the days since a review, while the best value kept never falls', () => {
    let k: Knowledge = addCards(emptyKnowledge(), [reviewedOn('o1', 'O1', 0)]);
    k = addEvidence(k, [round(0, 'O1'), round(0, 'O2')], undefined, raiseKnowledge(rules));
    const best = k.skillBest?.ear;
    expect(best).toBe(100);
    expect(currentSkills(k, rules, day(0)).ear).toBe(100);
    const soon = currentSkills(k, rules, day(5)).ear!;
    const late = currentSkills(k, rules, day(60)).ear!;
    expect(soon).toBeLessThan(100);
    expect(late).toBeLessThan(soon);
    expect(late).toBeGreaterThan(50); // O2 has no card: its half stays at full strength
    expect(currentSkills(k, rules, day(60))).toEqual(skillValues(k, rules, recallStrength(k, day(60))));
    expect(k.skillBest?.ear).toBe(best);
  });
});
