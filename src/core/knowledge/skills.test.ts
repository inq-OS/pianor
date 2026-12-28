// Covers core_14.AC5.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import knowledgeJson from '../../../content/curriculum/knowledge.json';
import skillsJson from '../../../content/curriculum/skills.json';
import { catalogTopicIds, loadCatalog } from '../lessons/catalog.ts';
import type { Evidence } from './evidence.ts';
import { addEvidence, emptyKnowledge, keepMedal, type Knowledge } from './knowledge.ts';
import { applyTunables } from '../system/tunables.ts';
import { loadLadderRules, PRACTISED_RULES, rungOf } from './ladder.ts';
import { feedsAxis, loadKnowledgeRules, loadSkillTable, RECENT_RULES, raiseKnowledge, skillBest, skillValues, type KnowledgeRules } from './skills.ts';

const topics = catalogTopicIds(loadCatalog(catalogJson));
const table = loadSkillTable(skillsJson, new Set(topics));
const rules: KnowledgeRules = { ladder: { rules: loadLadderRules(knowledgeJson), lessonTopics: { 'half-step': 'D1' } }, skills: table, topics };
const at = (n: number) => new Date(Date.UTC(1998, 10, 17) + n * 3_600_000).toISOString();
let n = 0;
const rec = (source: Evidence['source'], topics: string[], items: number, firstTry: number, extra: Partial<Evidence> = {}): Evidence =>
  ({ at: at(++n), topics, source, ref: `${source}-${n}`, items, firstTry, ...extra });
const values = (records: Evidence[], k: Knowledge = emptyKnowledge()) => skillValues(addEvidence(k, records), rules);

describe('the skill axes (core_14 rule 5)', () => {
  it('core_14.AC5 the content table ft_1_49.AC9 holds the AX-3 provisional axes, sight-reading among them', () => {
    expect(table.axes.map((a) => a.id)).toEqual(['reading', 'sight', 'rhythm', 'technique', 'ear', 'theory', 'repertoire']);
  });

  it('core_14.AC5 refuses a table with an unknown topic, an unknown area or a repeated axis, naming it', () => {
    const known = new Set(topics);
    expect(() => loadSkillTable({ schemaVersion: 1, axes: [{ id: 'x', feeds: [{ measure: 'ladder', topics: ['Z9'] }] }] }, known)).toThrow(/Z9/);
    expect(() => loadSkillTable({ schemaVersion: 1, axes: [{ id: 'x', feeds: [{ measure: 'ladder', areas: ['Z'] }] }] }, known)).toThrow();
    expect(() => loadSkillTable({ schemaVersion: 1, axes: [{ id: 'x', feeds: [{ measure: 'ladder', areas: ['B'] }] }, { id: 'x', feeds: [{ measure: 'ladder', areas: ['C'] }] }] }, known)).toThrow(/x/);
  });

  it('core_14.AC5 every axis is 0 with no evidence', () => {
    expect(skillValues(emptyKnowledge(), rules)).toEqual({ reading: 0, sight: 0, rhythm: 0, technique: 0, ear: 0, theory: 0, repertoire: 0 });
  });

  it('core_14.AC5 a share axis is the first-try share, grown by the items answered up to its full count', () => {
    expect(values([rec('trainer', ['O1'], 50, 40)]).ear).toBe(20); // 80 percent of a quarter of 200 items
    expect(values([rec('trainer', ['O1'], 200, 150), rec('recall', ['O2'], 100, 90)]).ear).toBe(80); // 240 of 300
    expect(values([rec('lesson', ['O1'], 200, 200)]).ear).toBe(0); // a lesson does not feed the ear
  });

  it('core_14.AC5 a share axis reads each topic\'s newest answers, so it notices when the student gets better', () => {
    const early = Array.from({ length: 20 }, () => rec('trainer', ['O1'], 20, 10));
    const late = Array.from({ length: 10 }, () => rec('trainer', ['O1'], 20, 19));
    expect(values([...early, ...late]).ear).toBe(95);
    // a new topic weighs as much as it was asked: it does not wipe out what is known of the others
    expect(values([...early, ...late, rec('trainer', ['O2'], 100, 50)]).ear).toBe(88.6);
    // a piece's notes are read whole: a new piece's first plays are no slip back
    const pieces = [rec('piece', ['C1'], 200, 200), ...Array.from({ length: 10 }, () => rec('piece', ['C1'], 20, 10))];
    expect(values(pieces).rhythm).toBe(75);
  });

  it('ft_1_49.AC9 First sight\'s passages and the first plays of pieces feed the sight-reading axis alone', () => {
    const v = values([rec('trainer', ['Q3'], 200, 180), rec('piece', ['Q3'], 100, 60)]);
    expect(v).toEqual({ reading: 0, sight: 80, rhythm: 0, technique: 0, ear: 0, theory: 0, repertoire: 0 });
  });

  it('core_14.AC5 a test on the road counts for the reading and the ear axis as the trainers\' answers do', () => {
    expect(values([rec('test', ['B1'], 100, 90)]).reading).toBe(45);
    expect(values([rec('trainer', ['O1'], 100, 80), rec('test', ['O2'], 100, 100)]).ear).toBe(90);
  });

  it('core_14.AC5 an axis is the weighted mean of the feeds that have evidence', () => {
    // reading: the answers feed alone while no piece has written evidence
    expect(values([rec('trainer', ['A2', 'B1', 'B2'], 200, 180)]).reading).toBe(90);
    expect(values([rec('trainer', ['B1'], 200, 180), rec('piece', ['B1', 'C1'], 200, 100)]).reading).toBe(70);
  });

  it('core_14.AC5 rhythm reads only piece records on rhythm topics: a trainer gives it nothing', () => {
    expect(values([rec('trainer', ['C1'], 200, 200)]).rhythm).toBe(0);
    expect(values([rec('piece', ['C1'], 400, 300)]).rhythm).toBe(75);
  });

  it('core_14.AC5 theory is the mean rung over areas D to N', () => {
    const areaTopics = topics.filter((t) => /^[D-N]\d/.test(t));
    const k = keepMedal(emptyKnowledge(), 'half-step', 'gold', raiseKnowledge(rules));
    expect(skillValues(k, rules).theory).toBe(Math.round(500 / areaTopics.length) / 10);
    const two = loadSkillTable({ schemaVersion: 1, axes: [{ id: 'theory', feeds: [{ measure: 'ladder', topics: ['D1', 'D2'] }] }] }, new Set(topics));
    expect(skillValues(k, { ...rules, skills: two })).toEqual({ theory: 25 });
    expect(skillValues(addEvidence(k, [rec('test', ['D2'], 10, 10)]), { ...rules, skills: two })).toEqual({ theory: 75 });
  });

  it('core_14.AC5 repertoire counts the pieces retained, nine for 100', () => {
    const v = values([rec('piece', ['B2'], 30, 30, { ref: 'little-steps#retained' }), rec('piece', ['B3'], 30, 30, { ref: 'fern-path#retained' }), rec('piece', ['B2'], 30, 30, { ref: 'little-steps' })]);
    expect(v.repertoire).toBe(22.2);
  });

  it('core_14.AC5 the current value is weighted by recall strength, full when none is given', () => {
    const k = addEvidence(emptyKnowledge(), [rec('trainer', ['O1'], 200, 200), rec('trainer', ['O2'], 200, 200)]);
    expect(skillValues(k, rules).ear).toBe(100);
    expect(skillValues(k, rules, (t) => (t === 'O1' ? 0.5 : 1)).ear).toBe(75);
  });

  it('core_14.AC5 each axis is a pure function: the same document and table give the same values', () => {
    const k = addEvidence(emptyKnowledge(), [rec('trainer', ['O1'], 30, 20), rec('piece', ['C1'], 30, 20)]);
    expect(skillValues(k, rules)).toEqual(skillValues(structuredClone(k), rules));
    for (const v of Object.values(skillValues(k, rules))) expect(v).toBeGreaterThanOrEqual(0);
  });

  it('core_14.AC5 the best value never falls: a bad run after a good one keeps the best', () => {
    const raise = raiseKnowledge(rules);
    let k = addEvidence(emptyKnowledge(), [rec('trainer', ['O1'], 200, 190)], undefined, raise);
    expect(k.skillBest).toMatchObject({ ear: 95 });
    for (let i = 0; i < 20; i++) k = addEvidence(k, [rec('trainer', ['O1'], 50, 5)], undefined, raise);
    expect(skillValues(k, rules).ear).toBeLessThan(50);
    expect(k.skillBest).toMatchObject({ ear: 95 });
    expect(skillBest(k, rules).ear).toBe(95);
  });

  it('core_14.AC5 an axis added to the table is read without code, and a document without best values reads its current ones', () => {
    const more = loadSkillTable({ ...skillsJson, axes: [...skillsJson.axes, { id: 'two-hands', feeds: [{ measure: 'share', sources: ['trainer'], topics: ['E2'], full: 100 }] }] }, new Set(topics));
    const k = addEvidence(emptyKnowledge(), [rec('trainer', ['E2'], 100, 100)]);
    expect(k.skillBest).toBeUndefined();
    expect(skillBest(k, { ...rules, skills: more })['two-hands']).toBe(100);
  });

  it('ft_1_47.AC3 a topic feeds the axes whose feeds pick it by area: the half step (D1) feeds theory, not reading', () => {
    expect(feedsAxis(table, 'theory', 'D1')).toBe(true);
    expect(feedsAxis(table, 'technique', 'E1')).toBe(true);
    expect(feedsAxis(table, 'reading', 'D1')).toBe(false);
    expect(feedsAxis(table, 'repertoire', 'D1')).toBe(false);
    expect(feedsAxis(table, 'none', 'D1')).toBe(false);
  });
});

describe('the numbers of the System config page (ft_1_63)', () => {
  const game = loadKnowledgeRules(knowledgeJson, skillsJson, topics, []);

  it('ft_1_63.AC4 the code holds the content tables\' numbers, so the game reads the same', () => {
    expect(knowledgeJson.ladder.practised.answers).toMatchObject(PRACTISED_RULES);
    expect(RECENT_RULES).toEqual(skillsJson.recent);
    expect(game.ladder.rules).toEqual(loadLadderRules(knowledgeJson));
    expect(game.skills).toEqual(table);
  });

  it('ft_1_63.AC4 a changed value counts at once for a topic practised and for a skill', () => {
    const k = addEvidence(emptyKnowledge(), [rec('trainer', ['O1'], 100, 0), ...Array.from({ length: 10 }, () => rec('trainer', ['O1'], 10, 8))]);
    const before = skillValues(k, game)['ear'];
    expect(rungOf(k, 'O1', game.ladder)).toBe('seen');
    applyTunables({ 'levels.practised.share': 0.75, 'levels.recent.items': 200 });
    expect(rungOf(k, 'O1', game.ladder)).toBe('practised');
    expect(skillValues(k, game)['ear']).toBeLessThan(before!);
    applyTunables({});
    expect(rungOf(k, 'O1', game.ladder)).toBe('seen');
  });
});
