// Covers core_15.AC3, core_15.AC5.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import knowledgeJson from '../../../content/curriculum/knowledge.json';
import recallJson from '../../../content/curriculum/recall.json';
import skillsJson from '../../../content/curriculum/skills.json';
import { catalogTopicIds, loadCatalog } from '../lessons/catalog.ts';
import type { Evidence } from '../knowledge/evidence.ts';
import { addEvidence, emptyKnowledge, keepMedal, type Knowledge } from '../knowledge/knowledge.ts';
import { loadLadderRules } from '../knowledge/ladder.ts';
import { loadSkillTable, raiseKnowledge, type KnowledgeRules } from '../knowledge/skills.ts';
import type { RecallCard } from './cards.ts';
import { creditLinks, creditSchedule, recallCredit } from './credit.ts';
import { newSchedule, nextSchedule, type CardSchedule } from './fsrs.ts';
import { addCards, dailyQueue, loadRecallConfig, reviewCard } from './recall.ts';

const config = loadRecallConfig(recallJson);
const day = (n: number, hour = 10) => new Date(Date.UTC(1998, 10, 17 + n, hour)).toISOString();
const dayOf = (iso: string) => iso.slice(0, 10);
const ms = (iso: string) => Date.parse(iso);

/** The major scale encompasses the half and the whole step at 0.5 (the lesson's links); a chain to test the walk down. */
const LINKS = [
  { from: 'E1', to: 'D1', weight: 0.5 },
  { from: 'E1', to: 'D2', weight: 0.5 },
  { from: 'G1', to: 'E1', weight: 0.8 },
];
const credit = recallCredit(LINKS, config)!;

/** A card reviewed once, good, on day 0: due on day 3. */
const reviewed = (id: string, topic: string, at = day(0)): RecallCard =>
  ({ id, topic, ask: { kind: 'name', generator: 'step', args: { semitones: 1, direction: 'up' } }, fsrs: nextSchedule(newSchedule(at), 3, at, 0.9) });
const fresh = (id: string, topic: string, due: string): RecallCard =>
  ({ id, topic, ask: { kind: 'name', generator: 'majorScale' }, fsrs: newSchedule(due) });
const round = (at: string, topics: string[], items: number, firstTry: number, source: Evidence['source'] = 'trainer'): Evidence =>
  ({ at, topics, source, ref: `${source}:${topics.join('+')}`, items, firstTry, latencyMs: 900 });
const withCards = (...cards: RecallCard[]): Knowledge => addCards(emptyKnowledge(), cards);
const cardOf = (k: Knowledge, id: string) => k.cards!.find((c) => c.id === id)!.fsrs;
const pushed = (before: CardSchedule, after: CardSchedule) => ms(after.due) - ms(before.due);

describe('the credit content (core_15 rule 4)', () => {
  it('core_15.AC3 loads the AX-3 provisional credit numbers from content/curriculum/recall.json', () => {
    expect(config.credit).toEqual({ sameTopic: 1, earlyPower: 1 });
  });

  it('core_15.AC3 a recall file from before the credit still loads, and then no credit flows', () => {
    const before: Record<string, unknown> = { ...recallJson };
    delete before.credit;
    const old = loadRecallConfig(before);
    expect(old.credit).toBeUndefined();
    expect(recallCredit(LINKS, old)).toBeUndefined();
  });

  it('core_15.AC3 refuses credit numbers that cannot work', () => {
    expect(() => loadRecallConfig({ ...recallJson, credit: { sameTopic: 1.5, earlyPower: 1 } })).toThrow();
    expect(() => loadRecallConfig({ ...recallJson, credit: { sameTopic: 1, earlyPower: 0 } })).toThrow();
  });
});

describe('core_15.AC3: credit down the encompassing links', () => {
  it('core_15.AC3 the links are walked down the chain, the weights multiplied, the strongest path kept', () => {
    const links = creditLinks([...LINKS, { from: 'G1', to: 'D1', weight: 0.2 }]);
    expect(Object.fromEntries(links.get('E1')!)).toEqual({ D1: 0.5, D2: 0.5 });
    expect(Object.fromEntries(links.get('G1')!)).toEqual({ E1: 0.8, D1: 0.4, D2: 0.4 });
    expect(links.get('D1')).toBeUndefined();
  });

  it('core_15.AC3 a round all right at the due day gives the encompassed card its weight of a good review', () => {
    const k = withCards(reviewed('half-step#check', 'D1'));
    const before = cardOf(k, 'half-step#check');
    const full = nextSchedule(before, 3, day(3), 0.9);
    const after = cardOf(credit(k, [round(day(3), ['E1'], 10, 10)]), 'half-step#check');
    expect(ms(after.due)).toBe(Math.round(ms(before.due) + 0.5 * (ms(full.due) - ms(before.due))));
    expect(after.stability).toBeCloseTo(before.stability + 0.5 * (full.stability - before.stability), 10);
    expect([after.difficulty, after.reps, after.lapses, after.last]).toEqual([before.difficulty, before.reps, before.lapses, before.last]);
  });

  it('core_15.AC3 the credit is the weight times the share right: half right gives half, none right gives none', () => {
    const k = withCards(reviewed('half-step#check', 'D1'));
    const before = cardOf(k, 'half-step#check');
    const all = pushed(before, cardOf(credit(k, [round(day(3), ['E1'], 10, 10)]), 'half-step#check'));
    const half = pushed(before, cardOf(credit(k, [round(day(3), ['E1'], 10, 5)]), 'half-step#check'));
    expect(all).toBeGreaterThan(0);
    expect(half).toBeCloseTo(all / 2, -1);
    expect(credit(k, [round(day(3), ['E1'], 10, 0)])).toBe(k);
    expect(credit(k, [round(day(3), ['E1'], 0, 0)])).toBe(k);
  });

  it('core_15.AC3 down the chain: a chord round credits the scale\'s card and, more weakly, the step\'s card under it', () => {
    const k = withCards(reviewed('major-scale#check', 'E1'), reviewed('half-step#check', 'D1'));
    const after = credit(k, [round(day(3), ['G1'], 10, 10)]);
    const scale = pushed(cardOf(k, 'major-scale#check'), cardOf(after, 'major-scale#check'));
    const step = pushed(cardOf(k, 'half-step#check'), cardOf(after, 'half-step#check'));
    expect(scale).toBeGreaterThan(step);
    expect(step).toBeGreaterThan(0);
  });

  it('core_15.AC3 a card credited long before it was due gets little credit (fractional implicit repetition)', () => {
    const k = withCards(reviewed('half-step#check', 'D1'));
    const before = cardOf(k, 'half-step#check');
    const by = (at: string) => pushed(before, cardOf(credit(k, [round(at, ['E1'], 10, 10)]), 'half-step#check'));
    expect(by(day(0, 10))).toBe(0); // the hour of its review: nothing
    expect(by(day(1))).toBeGreaterThan(0);
    expect(by(day(1))).toBeLessThan(by(day(2)));
    expect(by(day(2))).toBeLessThan(by(day(3)));
  });

  it('core_15.AC3 never brings a due day forward nor lowers a stability, whatever the time, weight or share', () => {
    const k = withCards(reviewed('half-step#check', 'D1'), reviewed('whole-step#check', 'D2', day(2)));
    for (const at of [day(-3), day(0), day(1, 3), day(2), day(4), day(9), day(40)]) {
      for (const firstTry of [0, 3, 7, 10]) {
        const after = credit(k, [round(at, ['E1'], 10, firstTry)]);
        for (const id of ['half-step#check', 'whole-step#check']) {
          expect(ms(cardOf(after, id).due)).toBeGreaterThanOrEqual(ms(cardOf(k, id).due));
          expect(cardOf(after, id).stability).toBeGreaterThanOrEqual(cardOf(k, id).stability);
        }
      }
    }
    for (const amount of [0, 0.01, 0.3, 1]) {
      for (const at of [day(-1), day(1), day(3), day(30)]) {
        const before = cardOf(k, 'half-step#check');
        expect(ms(creditSchedule(before, amount, at, 0.9, 1).due)).toBeGreaterThanOrEqual(ms(before.due));
      }
    }
  });

  it('core_15.AC3 credits pile up with less and less: a second round the same day pushes back by less than the first', () => {
    const k = withCards(reviewed('half-step#check', 'D1'));
    const once = credit(k, [round(day(3), ['E1'], 10, 10)]);
    const twice = credit(once, [round(day(3, 11), ['E1'], 10, 10)]);
    const first = pushed(cardOf(k, 'half-step#check'), cardOf(once, 'half-step#check'));
    const second = pushed(cardOf(once, 'half-step#check'), cardOf(twice, 'half-step#check'));
    expect(second).toBeGreaterThanOrEqual(0);
    expect(second).toBeLessThan(first);
  });

  it('core_15.AC3 AX-3 provisional: evidence on the card\'s own topic gives it the content\'s sameTopic weight; an unlinked topic gives nothing', () => {
    const k = withCards(reviewed('half-step#check', 'D1'));
    const own = pushed(cardOf(k, 'half-step#check'), cardOf(credit(k, [round(day(3), ['D1'], 10, 10)]), 'half-step#check'));
    const linked = pushed(cardOf(k, 'half-step#check'), cardOf(credit(k, [round(day(3), ['E1'], 10, 10)]), 'half-step#check'));
    expect(own).toBeGreaterThan(linked);
    expect(credit(k, [round(day(3), ['O1'], 10, 10)])).toBe(k);
    expect(credit(k, [round(day(3), ['D2'], 10, 10)])).toBe(k);
  });

  it('core_15.AC3 AX-3 provisional: a record on several topics credits a card once, by its strongest link', () => {
    const k = withCards(reviewed('half-step#check', 'D1'));
    const one = credit(k, [round(day(3), ['E1'], 10, 10)]);
    expect(credit(k, [round(day(3), ['E1', 'G1'], 10, 10)])).toEqual(one);
  });

  it('core_15.AC3 AX-3 provisional: a card never reviewed takes no credit; its first review is asked', () => {
    const k = withCards(fresh('half-step#check', 'D1', day(1)));
    expect(credit(k, [round(day(1), ['E1'], 10, 10)])).toBe(k);
    expect(dailyQueue(k, day(1), config, dayOf).map((c) => c.id)).toEqual(['half-step#check']);
  });

  it('core_15.AC3 AX-3 provisional: a credit is not a review: the log is untouched and the day\'s room for cards stays', () => {
    const k = withCards(reviewed('half-step#check', 'D1'), reviewed('ear#check', 'O1', day(0, 11)));
    const after = credit(k, [round(day(3), ['E1'], 10, 10)]);
    expect(after.reviews).toBe(k.reviews);
    // one card a day: the credited card is no longer due, and the other is still asked
    const oneADay = { ...config, dailyCards: 1 };
    expect(dailyQueue(k, day(3), oneADay, dayOf).map((c) => c.id)).toEqual(['half-step#check']);
    expect(dailyQueue(after, day(3), oneADay, dayOf).map((c) => c.id)).toEqual(['ear#check']);
  });

  it('core_15.AC3 the credit runs in the write that adds the evidence', () => {
    const k = withCards(reviewed('half-step#check', 'D1'));
    const records = [round(day(3), ['E1'], 10, 10)];
    const added = addEvidence(k, records, undefined, undefined, credit);
    expect(added.evidence).toEqual(records);
    expect(added.cards).toEqual(credit(k, records).cards);
    expect(addEvidence(k, records).cards).toBe(k.cards);
  });

  it('core_15.AC3 a recall review credits the cards its topic encompasses, never the card it reviewed a second time', () => {
    const k = withCards(reviewed('major-scale#check', 'E1'), reviewed('half-step#check', 'D1'));
    const answer = { at: day(3), firstTry: true, hint: false, latencyMs: 1000 };
    const plain = reviewCard(k, 'major-scale#check', answer, config).knowledge;
    const credited = reviewCard(k, 'major-scale#check', answer, config, { credit }).knowledge;
    expect(cardOf(credited, 'major-scale#check')).toEqual(cardOf(plain, 'major-scale#check'));
    expect(ms(cardOf(credited, 'half-step#check').due)).toBeGreaterThan(ms(cardOf(plain, 'half-step#check').due));
    expect(credited.reviews).toEqual(plain.reviews);
  });
});

describe('core_15.AC5: credit lowers nothing earned', () => {
  const topics = catalogTopicIds(loadCatalog(catalogJson));
  const rules: KnowledgeRules = {
    ladder: { rules: loadLadderRules(knowledgeJson), lessonTopics: { 'half-step': 'D1', 'major-scale': 'E1' } },
    skills: loadSkillTable(skillsJson, new Set(topics)),
    topics,
  };
  const raise = raiseKnowledge(rules);

  it('core_15.AC5 the medals, the ladder, the axes\' best values and the evidence are the same with credit as without', () => {
    let k = keepMedal(keepMedal(withCards(reviewed('half-step#check', 'D1'), reviewed('major-scale#check', 'E1')), 'half-step', 'gold', raise), 'major-scale', 'silver', raise);
    k = addEvidence(k, [round(day(1), ['D1'], 30, 29)], undefined, raise);
    for (const records of [[round(day(3), ['E1'], 20, 20)], [round(day(4), ['G1'], 20, 2)], [round(day(5), ['E1'], 10, 0)]]) {
      const without = addEvidence(k, records, undefined, raise);
      const withCredit = addEvidence(k, records, undefined, raise, credit);
      expect({ ...withCredit, cards: without.cards }).toEqual(without);
      for (const c of k.cards!) {
        const after = cardOf(withCredit, c.id);
        expect(ms(after.due)).toBeGreaterThanOrEqual(ms(c.fsrs.due));
        expect([after.reps, after.lapses, after.difficulty, after.last]).toEqual([c.fsrs.reps, c.fsrs.lapses, c.fsrs.difficulty, c.fsrs.last]);
      }
      k = withCredit;
    }
    expect(k.medals).toEqual({ 'half-step': 'gold', 'major-scale': 'silver' });
  });
});
