// Covers core_14.AC4, core_14.AC6.
import { describe, expect, it } from 'vitest';
import knowledgeJson from '../../../content/curriculum/knowledge.json';
import type { Evidence } from './evidence.ts';
import { addEvidence, emptyKnowledge, keepMedal, type Knowledge } from './knowledge.ts';
import { evidenceRung, loadLadderRules, raiseLadder, rungOf, type LadderContext } from './ladder.ts';

const rules = loadLadderRules(knowledgeJson);
const ctx: LadderContext = { rules, lessonTopics: { 'half-step': 'D1', 'whole-step': 'D2' } };
const day = (d: number, minute = 0) => new Date(Date.UTC(1998, 10, 17 + d, 10, minute)).toISOString();
let n = 0;
const rec = (source: Evidence['source'], topics: string[], items: number, firstTry: number, at = day(0), extra: Partial<Evidence> = {}): Evidence =>
  ({ at, topics, source, ref: `${source}-${++n}`, items, firstTry, ...extra });
const raise = (k: Knowledge) => raiseLadder(k, ctx);
const add = (k: Knowledge, records: Evidence[], cap?: { perTopic: number; total: number }) => addEvidence(k, records, cap, raise);
const rung = (records: Evidence[], topic = 'B2') => evidenceRung(addEvidence(emptyKnowledge(), records), topic, ctx);

describe('the mastery ladder (core_14 rule 3)', () => {
  it('core_14.AC4 the content table holds rule 3\'s AX-3 provisional numbers', () => {
    expect(rules).toEqual({
      seen: { items: 1 },
      practised: { medal: 'bronze', answers: { sources: ['trainer', 'lesson', 'recall', 'test'], firstTry: 20, share: 0.85, last: 80 } },
      proficient: { recall: { reviews: 3, share: 0.8 }, piece: { retained: '#retained' } },
      mastered: { test: { share: 0.9 }, teacher: { mark: 3 } },
    });
  });

  it('a topic with no evidence is new', () => {
    expect(evidenceRung(emptyKnowledge(), 'B2', ctx)).toBe('new');
    expect(rung([rec('trainer', ['B1'], 10, 10)])).toBe('new');
  });

  it('core_14.AC4 seen: a first item answered, a lesson shown, or a medal', () => {
    expect(rung([rec('trainer', ['B2'], 0, 0)])).toBe('new');
    expect(rung([rec('trainer', ['B2'], 1, 0)])).toBe('seen');
    expect(rung([rec('lesson', ['B2'], 0, 0)])).toBe('seen');
    expect(rung([rec('piece', ['B2'], 3, 0)])).toBe('seen');
  });

  it('core_14.AC4 practised: a lesson medal of the topic\'s lesson', () => {
    expect(evidenceRung(keepMedal(emptyKnowledge(), 'half-step', 'bronze'), 'D1', ctx)).toBe('practised');
    expect(evidenceRung(keepMedal(emptyKnowledge(), 'half-step', 'bronze'), 'D2', ctx)).toBe('new');
    expect(evidenceRung(keepMedal(emptyKnowledge(), 'no-such-lesson', 'gold'), 'D1', ctx)).toBe('new');
  });

  it('core_14.AC4 practised: 20 first-try answers at 85 percent of the newest, summed over the answer sources', () => {
    expect(rung([rec('trainer', ['B2'], 14, 12), rec('lesson', ['B2'], 9, 8)])).toBe('practised');
    expect(rung([rec('trainer', ['B2'], 22, 19)])).toBe('seen'); // 19 first tries
    expect(rung([rec('trainer', ['B2'], 24, 20)])).toBe('seen'); // 83 percent
    expect(rung([rec('trainer', ['B2'], 23, 20)])).toBe('practised');
    expect(rung([rec('recall', ['B2'], 23, 20)])).toBe('practised');
    // a test's answers count too (core_14 slice 4): two tests of 12 below the pass, 21 first tries at 88 percent
    expect(rung([rec('test', ['B2'], 16, 14), rec('test', ['B2'], 8, 7)])).toBe('practised');
    expect(rung([rec('piece', ['B2'], 25, 25)])).toBe('seen'); // a piece's notes are not answers
  });

  it('core_14.AC4 practised: the first clumsy answers do not hold a topic back once the newest 80 are right', () => {
    const clumsy = Array.from({ length: 10 }, (_, i) => rec('trainer', ['B2'], 20, 10, day(i)));
    const better = Array.from({ length: 4 }, (_, i) => rec('trainer', ['B2'], 20, 18, day(20 + i)));
    expect(rung([...clumsy, ...better.slice(1)])).toBe('seen'); // the oldest of the newest 80 are still clumsy
    expect(rung([...clumsy, ...better])).toBe('practised');
    // the other way round the newest answers say it is not there yet
    expect(rung([...better, ...clumsy])).toBe('seen');
    // folded records fill what the kept ones lack
    expect(evidenceRung(addEvidence(emptyKnowledge(), [...clumsy, ...better], { perTopic: 2, total: 100 }), 'B2', ctx)).toBe('seen');
  });

  it('core_14.AC4 proficient: three recall reviews passed on separate days', () => {
    expect(rung([rec('recall', ['B2'], 1, 1, day(0)), rec('recall', ['B2'], 1, 1, day(2)), rec('recall', ['B2'], 5, 4, day(5))])).toBe('proficient');
    expect(rung([rec('recall', ['B2'], 1, 1, day(0)), rec('recall', ['B2'], 1, 1, day(0, 30)), rec('recall', ['B2'], 1, 1, day(1))])).toBe('seen');
    expect(rung([rec('recall', ['B2'], 1, 1, day(0)), rec('recall', ['B2'], 1, 1, day(1)), rec('recall', ['B2'], 1, 0, day(2))])).toBe('seen');
  });

  it('core_14.AC4 proficient: a piece retained that encompasses the topic', () => {
    expect(rung([rec('piece', ['B2', 'C3'], 40, 30, day(0), { ref: 'little-steps#retained' })])).toBe('proficient');
    expect(rung([rec('piece', ['B2', 'C3'], 40, 30, day(0), { ref: 'little-steps' })])).toBe('seen');
  });

  it('core_14.AC4 mastered: a link\'s test passed at 90 percent, or the teacher\'s mark of 3 or 4', () => {
    expect(rung([rec('test', ['B2'], 10, 9)])).toBe('mastered');
    expect(rung([rec('test', ['B2'], 10, 8)])).toBe('seen');
    expect(rung([rec('teacher', ['B2'], 0, 0, day(0), { teacherMark: 3 })])).toBe('mastered');
    // a lower mark is the topic heard played: seen (core_14 slice 4)
    expect(rung([rec('teacher', ['B2'], 0, 0, day(0), { teacherMark: 2 })])).toBe('seen');
  });

  it('core_14.AC4 never falls: a bad run after a mastered topic leaves it mastered', () => {
    let k = add(emptyKnowledge(), [rec('test', ['B2'], 10, 10, day(0))]);
    expect(k.ladder).toEqual({ B2: 'mastered' });
    for (let d = 1; d <= 40; d++) k = add(k, [rec('trainer', ['B2'], 20, 0, day(d))], { perTopic: 5, total: 4 });
    expect(k.evidence.some((e) => e.source === 'test')).toBe(false);
    expect(rungOf(k, 'B2', ctx)).toBe('mastered');
    expect(k.ladder).toEqual({ B2: 'mastered' });
  });

  it('core_14.AC4 a kept rung is raised by evidence and by medals, never lowered, and the evidence may lag it', () => {
    let k = add(emptyKnowledge(), [rec('trainer', ['D1'], 1, 0)]);
    expect(k.ladder).toEqual({ D1: 'seen' });
    k = keepMedal(k, 'half-step', 'bronze', raise);
    expect(k.ladder).toEqual({ D1: 'practised' });
    k = raiseLadder({ ...k, ladder: { D1: 'proficient' } }, ctx);
    expect(k.ladder).toEqual({ D1: 'proficient' });
    expect(evidenceRung(k, 'D1', ctx)).toBe('practised');
    expect(rungOf(k, 'D1', ctx)).toBe('proficient');
  });

  it('core_14.AC4 many trainer rounds between recall reviews never fold the reviews away', () => {
    const cap = { perTopic: 3, total: 100 };
    let k = add(emptyKnowledge(), [rec('recall', ['B2'], 1, 1, day(0))], cap);
    k = add(k, [rec('recall', ['B2'], 1, 1, day(1))], cap);
    for (let i = 0; i < 8; i++) k = add(k, [rec('trainer', ['B2'], 1, 0, day(1, i + 1))], cap);
    k = add(k, [rec('recall', ['B2'], 1, 1, day(2))], cap);
    expect(k.evidence.filter((e) => e.source === 'recall')).toHaveLength(3);
    expect(rungOf(k, 'B2', ctx)).toBe('proficient');
  });

  it('core_14.AC4 what was reached before a fold stays reached after it', () => {
    let k = add(emptyKnowledge(), [rec('recall', ['B2'], 1, 1, day(0)), rec('recall', ['B2'], 1, 1, day(1)), rec('recall', ['B2'], 1, 1, day(2))]);
    for (let i = 0; i < 5; i++) k = add(k, [rec('recall', ['B2'], 1, 0, day(3, i))], { perTopic: 3, total: 100 });
    expect(k.evidence.filter((e) => e.firstTry > 0)).toEqual([]);
    expect(evidenceRung(k, 'B2', ctx)).toBe('seen');
    expect(rungOf(k, 'B2', ctx)).toBe('proficient');
  });

  it('core_14.AC6 folding old records gives the same ladder as keeping them all', () => {
    const topics = ['B2', 'B3', 'D1', 'O1', 'E1'];
    const sources: Evidence['source'][] = ['trainer', 'lesson', 'recall', 'piece', 'test'];
    let kept = emptyKnowledge();
    let folded = emptyKnowledge();
    for (let i = 0; i < 300; i++) {
      const source = sources[i % 5]!;
      const r = rec(source, [topics[i % 5]!, topics[(i * 3 + 1) % 5]!].filter((t, x, a) => a.indexOf(t) === x), 4 + (i % 7), i % 5, day(Math.floor(i / 7), i % 7),
        source === 'piece' && i % 40 === 3 ? { ref: `p${i}#retained` } : {});
      kept = add(kept, [r], { perTopic: 10_000, total: 10_000 });
      folded = add(folded, [r], { perTopic: 20, total: 50 });
    }
    const retained = (e: Evidence) => e.ref.endsWith('#retained');
    expect(folded.evidence.filter((e) => !retained(e)).length).toBeLessThanOrEqual(50);
    expect(folded.evidence.filter(retained)).toEqual(kept.evidence.filter(retained));
    for (const topic of topics) expect([topic, rungOf(folded, topic, ctx)]).toEqual([topic, rungOf(kept, topic, ctx)]);
    expect(folded.ladder).toEqual(kept.ladder);
  });
});
