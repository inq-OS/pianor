// Covers core_15.AC2, core_15.AC4, core_15.AC5, core_14.AC4.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import knowledgeJson from '../../../content/curriculum/knowledge.json';
import recallJson from '../../../content/curriculum/recall.json';
import skillsJson from '../../../content/curriculum/skills.json';
import { catalogTopicIds, loadCatalog } from '../lessons/catalog.ts';
import { evidenceRung, loadLadderRules } from '../knowledge/ladder.ts';
import { loadSkillTable, raiseKnowledge, type KnowledgeRules } from '../knowledge/skills.ts';
import { addEvidence, emptyKnowledge, keepMedal, knowledgeSchema, topicTotals, type Knowledge } from '../knowledge/knowledge.ts';
import type { RecallCard, RecallReview } from './cards.ts';
import { nextSchedule, newSchedule } from './fsrs.ts';
import {
  addCards, cardTopics, dailyQueue, kindMedian, loadRecallConfig, rateAnswer, REVIEW_LOG_CAP, reviewCard, type RecallAnswer,
} from './recall.ts';

const config = loadRecallConfig(recallJson);
const rules = config.rating;
const day = (n: number, hour = 10) => new Date(Date.UTC(1998, 10, 17 + n, hour)).toISOString();
const dayOf = (iso: string) => iso.slice(0, 10);
const card = (id: string, topic: string, due: string, kind: RecallCard['ask']['kind'] = 'name'): RecallCard =>
  ({ id, topic, ask: { kind, generator: 'step', args: { semitones: 1, direction: 'up' } }, fsrs: newSchedule(due) });
const answer = (at: string, latencyMs = 1000, firstTry = true, hint = false): RecallAnswer => ({ at, firstTry, hint, latencyMs });
const withCards = (...cards: RecallCard[]) => addCards(emptyKnowledge(), cards);
const topics = catalogTopicIds(loadCatalog(catalogJson));
const knowledgeRules: KnowledgeRules = {
  ladder: { rules: loadLadderRules(knowledgeJson), lessonTopics: { 'half-step': 'D1' } }, skills: loadSkillTable(skillsJson, new Set(topics)), topics,
};

describe('the recall content (core_15 rules 3 and 5)', () => {
  it('loads content/curriculum/recall.json: six cards a day, 90 percent recall, hard past twice the median and easy under half', () => {
    expect(config).toMatchObject({ schemaVersion: 1, dailyCards: 6, retention: 0.9, firstReviewDays: 1, rating: { hardAbove: 2, easyBelow: 0.5 } });
  });

  it('refuses factors that cannot work', () => {
    expect(() => loadRecallConfig({ ...recallJson, rating: { hardAbove: 0.5, easyBelow: 0.5 } })).toThrow();
    expect(() => loadRecallConfig({ ...recallJson, rating: { hardAbove: 2, easyBelow: 1.5 } })).toThrow();
    expect(() => loadRecallConfig({ ...recallJson, retention: 1.2 })).toThrow();
    expect(() => loadRecallConfig({ ...recallJson, dailyCards: 0 })).toThrow();
  });
});

describe('core_15.AC2: the rating comes from what was played, never asked', () => {
  it('core_15.AC2 a wrong first try is again, however fast', () => {
    expect(rateAnswer({ firstTry: false, hint: false, latencyMs: 100 }, 1000, rules)).toBe(1);
    expect(rateAnswer({ firstTry: false, hint: true, latencyMs: 5000 }, 1000, rules)).toBe(1);
  });

  it('core_15.AC2 right after a hint, or slower than twice the median, is hard', () => {
    expect(rateAnswer({ firstTry: true, hint: true, latencyMs: 300 }, 1000, rules)).toBe(2);
    expect(rateAnswer({ firstTry: true, hint: false, latencyMs: 2001 }, 1000, rules)).toBe(2);
    expect(rateAnswer({ firstTry: true, hint: false, latencyMs: 2000 }, 1000, rules)).toBe(3);
  });

  it('core_15.AC2 right is good, and right in under half the median is easy', () => {
    expect(rateAnswer({ firstTry: true, hint: false, latencyMs: 1000 }, 1000, rules)).toBe(3);
    expect(rateAnswer({ firstTry: true, hint: false, latencyMs: 500 }, 1000, rules)).toBe(3);
    expect(rateAnswer({ firstTry: true, hint: false, latencyMs: 499 }, 1000, rules)).toBe(4);
  });

  it('core_15.AC2 with no median yet for the kind, a right answer is good, or hard after a hint', () => {
    expect(rateAnswer({ firstTry: true, hint: false, latencyMs: 50 }, null, rules)).toBe(3);
    expect(rateAnswer({ firstTry: true, hint: true, latencyMs: 50 }, null, rules)).toBe(2);
  });

  it('core_15.AC2 the player\'s median is of their right answers to cards of that kind, from the log', () => {
    const reviews: RecallReview[] = [
      { card: 'a', at: day(0), rating: 3, latencyMs: 1000 },
      { card: 'a', at: day(1), rating: 2, latencyMs: 3000 },
      { card: 'a', at: day(2), rating: 1, latencyMs: 9000 },
      { card: 'h', at: day(2), rating: 3, latencyMs: 100 },
      { card: 'b', at: day(3), rating: 4 },
    ];
    const k: Knowledge = { ...withCards(card('a', 'D1', day(0)), card('b', 'D2', day(0)), card('h', 'O1', day(0), 'hear')), reviews };
    expect(kindMedian(k, 'name')).toBe(2000);
    expect(kindMedian(k, 'hear')).toBe(100);
    expect(kindMedian(k, 'play')).toBeNull();
  });

  it('core_15.AC2 a review is rated from the answer against that median, and the card is scheduled by it', () => {
    let k = withCards(card('a', 'D1', day(0)), card('b', 'D2', day(0)));
    for (const [n, ms] of [[0, 1000], [1, 1000], [2, 1000]] as const) k = reviewCard(k, 'a', answer(day(n), ms), config).knowledge;
    expect(reviewCard(k, 'b', answer(day(3), 2500), config).rating).toBe(2);
    expect(reviewCard(k, 'b', answer(day(3), 400), config).rating).toBe(4);
    expect(reviewCard(k, 'b', answer(day(3), 1100), config).rating).toBe(3);
    const { knowledge, rating } = reviewCard(k, 'b', answer(day(3), 1100, false), config);
    expect(rating).toBe(1);
    expect(knowledge.cards!.find((c) => c.id === 'b')!.fsrs).toEqual(nextSchedule(newSchedule(day(0)), 1, day(3), 0.9));
  });
});

describe('core_15 rule 7: the review log, and the evidence it writes for the ladder', () => {
  it('keeps each review with its time, rating and answer time, and writes one recall record with the card\'s topic', () => {
    const { knowledge } = reviewCard(withCards(card('a', 'D1', day(0))), 'a', answer(day(1), 1234), config);
    expect(knowledge.reviews).toEqual([{ card: 'a', at: day(1), rating: 3, latencyMs: 1234 }]);
    expect(knowledge.evidence).toEqual([{ at: day(1), topics: ['D1'], source: 'recall', ref: 'a', items: 1, firstTry: 1, latencyMs: 1234 }]);
    expect(knowledgeSchema.parse(knowledge)).toEqual(knowledge);
  });

  it('a wrong first try, or a right one after a hint, is not a first try in the evidence', () => {
    const k = withCards(card('a', 'D1', day(0)));
    expect(reviewCard(k, 'a', answer(day(1), 900, false), config).knowledge.evidence[0]!.firstTry).toBe(0);
    expect(reviewCard(k, 'a', answer(day(1), 900, true, true), config).knowledge.evidence[0]!.firstTry).toBe(0);
  });

  it('keeps the log under its cap, dropping the oldest reviews; their evidence stays counted', () => {
    expect(REVIEW_LOG_CAP).toBe(2000);
    let k = withCards(card('a', 'D1', day(0)));
    for (let n = 0; n < 5; n++) k = reviewCard(k, 'a', answer(day(n), 1000 + n), config, { reviewCap: 3 }).knowledge;
    expect(k.reviews!.map((r) => r.at)).toEqual([day(2), day(3), day(4)]);
    expect(topicTotals(k, 'D1').recall).toMatchObject({ records: 5, items: 5, firstTry: 5 });
  });

  it('core_14.AC4 three reviews passed on separate days make the card\'s topic proficient, and the rung stays after those reviews fold', () => {
    const options = { raise: raiseKnowledge(knowledgeRules), evidenceCap: { perTopic: 3, total: 100 } };
    let k = withCards(card('a', 'D1', day(0)));
    for (const n of [0, 1, 2]) k = reviewCard(k, 'a', answer(day(n)), config, options).knowledge;
    expect(k.ladder?.D1).toBe('proficient');
    for (const n of [3, 4, 5, 6]) k = reviewCard(k, 'a', answer(day(n), 9000, false), config, options).knowledge;
    expect(k.evidence.filter((e) => e.firstTry > 0)).toEqual([]);
    expect(evidenceRung(k, 'D1', knowledgeRules.ladder)).not.toBe('proficient');
    expect(k.ladder?.D1).toBe('proficient');
  });

  it('refuses a card it does not hold, naming it', () => {
    expect(() => reviewCard(emptyKnowledge(), 'nope#check', answer(day(1)), config)).toThrow(/nope#check/);
  });

  it('adding cards keeps the ones held as they are: a better medal later never resets a schedule', () => {
    const reviewed = reviewCard(withCards(card('a', 'D1', day(0))), 'a', answer(day(1)), config).knowledge;
    const again = addCards(reviewed, [card('a', 'D1', day(9)), card('b', 'D2', day(9))]);
    expect(again.cards!.map((c) => [c.id, c.fsrs.reps])).toEqual([['a', 1], ['b', 0]]);
    expect(addCards(again, [card('a', 'D1', day(9))])).toBe(again);
  });
});

describe('core_15.AC4: the daily queue', () => {
  it('core_15.AC4 holds at most dailyCards due cards, most overdue first, and leaves out cards due on a later day', () => {
    const k = withCards(...Array.from({ length: 9 }, (_, i) => card(`c${i}`, `D${i + 1}`, day(-i))), card('later', 'E1', day(1, 0)), card('tonight', 'E2', day(0, 23)));
    const queue = dailyQueue(k, day(0), config, dayOf);
    expect(queue.map((c) => c.id)).toEqual(['c8', 'c7', 'c6', 'c5', 'c4', 'c3']);
    expect(dailyQueue(withCards(card('tonight', 'E2', day(0, 23)), card('later', 'E1', day(1, 0))), day(0), config, dayOf).map((c) => c.id)).toEqual(['tonight']);
  });

  it('core_15.AC4 never asks the same topic twice in a row while another topic is due', () => {
    const k = withCards(card('x1', 'D1', day(-10)), card('x2', 'D1', day(-9)), card('x3', 'D1', day(-8)), card('y1', 'D2', day(-1)), card('z1', 'E1', day(-2)));
    const queue = dailyQueue(k, day(0), config, dayOf);
    expect(queue.map((c) => c.id)).toEqual(['x1', 'z1', 'x2', 'y1', 'x3']);
    const topics = queue.map((c) => c.topic);
    for (let i = 1; i < topics.length; i++) expect(topics[i]).not.toBe(topics[i - 1]);
  });

  it('core_15.AC4 asks one topic\'s cards one after another when no other topic is due', () => {
    const k = withCards(card('x1', 'D1', day(-3)), card('x2', 'D1', day(-2)), card('y1', 'D2', day(3)));
    expect(dailyQueue(k, day(0), config, dayOf).map((c) => c.id)).toEqual(['x1', 'x2']);
  });

  it('core_15.AC4 counts the cards answered today against the day; a card not asked stays due, with no debt the next day', () => {
    let k = withCards(...Array.from({ length: 10 }, (_, i) => card(`c${i}`, `D${(i % 3) + 1}`, day(-1))));
    for (const c of dailyQueue(k, day(0), config, dayOf).slice(0, 4)) k = reviewCard(k, c.id, answer(day(0, 12)), config).knowledge;
    expect(dailyQueue(k, day(0, 13), config, dayOf)).toHaveLength(2);
    for (const c of dailyQueue(k, day(0, 13), config, dayOf)) k = reviewCard(k, c.id, answer(day(0, 14)), config).knowledge;
    expect(dailyQueue(k, day(0, 15), config, dayOf)).toEqual([]);
    const tomorrow = dailyQueue(k, day(1), config, dayOf);
    expect(tomorrow).toHaveLength(4);
    expect(tomorrow.every((c) => c.fsrs.reps === 0)).toBe(true);
  });

  it('a player with no cards has an empty queue', () => {
    expect(dailyQueue(emptyKnowledge(), day(0), config, dayOf)).toEqual([]);
  });
});

describe('core_15.AC5: a missed card loses nothing earned', () => {
  it('core_15.AC5 a wrong answer lowers no medal, removes no evidence and lowers no topic\'s totals; it only reschedules its card', () => {
    const lesson = { at: day(0), topics: ['D1'], source: 'lesson' as const, ref: 'half-step#check', items: 8, firstTry: 8, latencyMs: 1200 };
    let k = keepMedal(addEvidence(emptyKnowledge(), [lesson]), 'half-step', 'gold');
    k = addCards(k, [card('half-step#check', 'D1', day(1)), card('whole-step#check', 'D2', day(1))]);
    k = reviewCard(k, 'half-step#check', answer(day(1)), config).knowledge;
    const before = k;
    const { knowledge: after, rating } = reviewCard(before, 'half-step#check', answer(day(5), 9000, false), config);
    expect(rating).toBe(1);
    expect(after.medals).toEqual(before.medals);
    expect(after.evidence.slice(0, before.evidence.length)).toEqual(before.evidence);
    for (const source of ['lesson', 'recall'] as const) {
      const [was, now] = [topicTotals(before, 'D1')[source]!, topicTotals(after, 'D1')[source]!];
      expect(now.records).toBeGreaterThanOrEqual(was.records);
      expect(now.items).toBeGreaterThanOrEqual(was.items);
      expect(now.firstTry).toBeGreaterThanOrEqual(was.firstTry);
      expect(now.bestShare).toBeGreaterThanOrEqual(was.bestShare);
    }
    expect(after.cards!.find((c) => c.id === 'whole-step#check')).toEqual(before.cards!.find((c) => c.id === 'whole-step#check'));
    const missed = after.cards!.find((c) => c.id === 'half-step#check')!;
    expect([missed.fsrs.reps, missed.fsrs.lapses]).toEqual([2, 1]);
    // the review sees only the knowledge document: XP stays in the profile, which it never touches
    expect(Object.keys(after).sort()).toEqual(['cards', 'evidence', 'medals', 'reviews', 'summaries']);
  });
});

describe('the topics a player holds cards of, and those due (ft_1_45 rule 4: a review node done)', () => {
  it('names every topic with a card, and those with a card due on or before today, past the daily limit too', () => {
    const k = withCards(card('a', 'D1', day(0)), card('b', 'D2', day(5)), card('c', 'D3', day(-2)));
    const at = cardTopics(k, day(1), dayOf);
    expect([...at.held].sort()).toEqual(['D1', 'D2', 'D3']);
    expect([...at.due].sort()).toEqual(['D1', 'D3']);
    expect([...cardTopics(emptyKnowledge(), day(1), dayOf).held]).toEqual([]);
  });
});
