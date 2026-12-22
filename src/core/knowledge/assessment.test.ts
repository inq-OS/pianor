// Covers core_14.AC7, core_16.AC5.
import { describe, expect, it } from 'vitest';
import knowledgeJson from '../../../content/curriculum/knowledge.json';
import { loadTestSpec } from '../plans/plan.ts';
import { keepTestResult, passShare, teacherMarkEvidence, testEvidence, testShare, testsPassed, topicsMarked } from './assessment.ts';
import { addEvidence, emptyKnowledge, type Knowledge } from './knowledge.ts';
import { loadLadderRules, raiseLadder, rungOf, type LadderContext } from './ladder.ts';

const ctx: LadderContext = { rules: loadLadderRules(knowledgeJson), lessonTopics: {} };
const add = (k: Knowledge, records: Parameters<typeof addEvidence>[1]) => addEvidence(k, records, undefined, (x) => raiseLadder(x, ctx));
const steps = loadTestSpec({ id: 'steps-test', topics: ['D1', 'D2'], items: 10, generated: true });
const lenient = loadTestSpec({ id: 'easy-test', topics: ['B2'], items: 4, pass: 0.75 });
const at = (d: number) => new Date(Date.UTC(1998, 10, 17 + d, 10)).toISOString();

describe('a test as evidence (core_14 slice 4, core_16 slice 3)', () => {
  it('core_14.AC7 a test answered whole writes one record of its topics, items and first tries', () => {
    expect(testEvidence(steps, { at: at(0), items: 10, firstTry: 9, latencyMs: 1500 })).toEqual({
      at: at(0), topics: ['D1', 'D2'], source: 'test', ref: 'steps-test', items: 10, firstTry: 9, latencyMs: 1500,
    });
    // left halfway: nothing, so a few clean answers never pass it
    expect(testEvidence(steps, { at: at(0), items: 4, firstTry: 4 })).toBeNull();
    expect(testShare(steps, { at: at(0), items: 4, firstTry: 4 })).toBeNull();
    // a count that cannot be (below zero, not whole) keeps nothing
    expect(testShare(steps, { at: at(0), items: 10, firstTry: -1 })).toBeNull();
    expect(testShare(steps, { at: at(0), items: 10, firstTry: 8.5 })).toBeNull();
    expect(keepTestResult(emptyKnowledge(), steps, { at: at(0), items: 10, firstTry: -1 })).toEqual(emptyKnowledge());
    // a written test that draws from no topic keeps its share but writes no record
    const written = loadTestSpec({ id: 'touch-test', topics: [], items: 2, written: [{}, {}] });
    expect(testEvidence(written, { at: at(0), items: 2, firstTry: 2 })).toBeNull();
    expect(keepTestResult(emptyKnowledge(), written, { at: at(0), items: 2, firstTry: 2 })).toEqual({ ...emptyKnowledge(), tests: { 'touch-test': 1 } });
  });

  it('core_16.AC5 a test passes at its spec\'s first-try share, 90 percent unless it names its own', () => {
    expect(passShare(steps)).toBe(0.9);
    expect(passShare(lenient)).toBe(0.75);
    let k = keepTestResult(emptyKnowledge(), steps, { at: at(0), items: 10, firstTry: 8 }, add);
    k = keepTestResult(k, lenient, { at: at(0), items: 4, firstTry: 3 }, add);
    expect(testsPassed(k, [steps, lenient])).toEqual(new Set(['easy-test']));
    k = keepTestResult(k, steps, { at: at(1), items: 10, firstTry: 9 }, add);
    expect(testsPassed(k, [steps, lenient])).toEqual(new Set(['steps-test', 'easy-test']));
    expect(k.evidence.filter((e) => e.source === 'test')).toHaveLength(3);
  });

  it('core_16.AC5 a test may be taken again at any time, and a failed one takes nothing away', () => {
    const passed = keepTestResult(emptyKnowledge(), steps, { at: at(0), items: 10, firstTry: 10 }, add);
    expect(rungOf(passed, 'D1', ctx)).toBe('mastered');
    const again = keepTestResult(passed, steps, { at: at(1), items: 10, firstTry: 2 }, add);
    expect(again.tests).toEqual({ 'steps-test': 1 });
    expect(testsPassed(again, [steps])).toEqual(new Set(['steps-test']));
    expect(again.ladder).toEqual(passed.ladder);
    expect(again.evidence).toHaveLength(2);
    // halfway changes nothing at all
    expect(keepTestResult(again, steps, { at: at(2), items: 3, firstTry: 0 }, add)).toBe(again);
  });

  it('core_16.AC5 a test passed stays passed when its records are folded away', () => {
    let k = keepTestResult(emptyKnowledge(), steps, { at: at(0), items: 10, firstTry: 10 }, (x, r) => addEvidence(x, r, { perTopic: 1, total: 1 }));
    k = addEvidence(k, [{ at: at(1), topics: ['B2'], source: 'trainer', ref: 'noteNames:t1', items: 5, firstTry: 5 }], { perTopic: 1, total: 1 });
    expect(k.evidence.some((e) => e.source === 'test')).toBe(false);
    expect(testsPassed(k, [steps])).toEqual(new Set(['steps-test']));
  });
});

describe('a teacher\'s mark as evidence (core_14 slice 4)', () => {
  it('core_14.AC7 a mark writes one teacher record with its mark and no items', () => {
    expect(teacherMarkEvidence({ at: at(0), topics: ['P1'], ref: 'touch', mark: 3 })).toEqual({
      at: at(0), topics: ['P1'], source: 'teacher', ref: 'touch', items: 0, firstTry: 0, teacherMark: 3,
    });
    expect(() => teacherMarkEvidence({ at: at(0), topics: ['not a topic'], ref: 'touch', mark: 3 })).toThrow();
    expect(() => teacherMarkEvidence({ at: at(0), topics: [], ref: 'touch', mark: 3 })).toThrow();
  });

  it('core_14.AC7 a mark of 3 or 4 masters the topic, a lower one has it seen, and a later lower mark lowers nothing', () => {
    const low = add(emptyKnowledge(), [teacherMarkEvidence({ at: at(0), topics: ['P1'], ref: 'touch', mark: 2 })]);
    expect(rungOf(low, 'P1', ctx)).toBe('seen');
    const high = add(low, [teacherMarkEvidence({ at: at(1), topics: ['P1'], ref: 'touch', mark: 4 })]);
    expect(rungOf(high, 'P1', ctx)).toBe('mastered');
    const later = add(high, [teacherMarkEvidence({ at: at(2), topics: ['P1'], ref: 'touch', mark: 1 })]);
    expect(rungOf(later, 'P1', ctx)).toBe('mastered');
  });

  it('core_14.AC7 the topics marked are those whose best mark reaches the one asked, a folded record counted too', () => {
    let k = add(emptyKnowledge(), [teacherMarkEvidence({ at: at(0), topics: ['P1'], ref: 'touch', mark: 3 }), teacherMarkEvidence({ at: at(1), topics: ['D1'], ref: 'touch', mark: 2 })]);
    expect([...topicsMarked(k, 3)]).toEqual(['P1']);
    k = addEvidence(k, [teacherMarkEvidence({ at: at(2), topics: ['P1'], ref: 'touch', mark: 1 })], { perTopic: 1, total: 1 });
    expect(k.summaries['P1']?.teacher?.bestMark).toBe(3);
    expect([...topicsMarked(k, 3)]).toEqual(['P1']);
  });
});
