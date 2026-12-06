// Covers core_14.AC6, ft_1_39.AC5.
import { describe, expect, it } from 'vitest';
import type { Evidence } from './evidence.ts';
import { addEvidence, emptyKnowledge, keepMedal, KNOWLEDGE_CAP, knowledgeSchema, topicTotals } from './knowledge.ts';

const at = (n: number) => new Date(Date.UTC(1998, 10, 17) + n * 60_000).toISOString();
const record = (n: number, topics: string[], items = 10, firstTry = 8, source: Evidence['source'] = 'trainer'): Evidence =>
  ({ at: at(n), topics, source, ref: `r${n}`, items, firstTry, latencyMs: 1000 + n });

describe('the knowledge document (core_14 rule 6)', () => {
  it('starts empty and keeps records in the order they came', () => {
    const k = addEvidence(emptyKnowledge(), [record(1, ['B2']), record(2, ['O1'])]);
    expect(k.evidence.map((e) => e.ref)).toEqual(['r1', 'r2']);
    expect(k.summaries).toEqual({});
    expect(knowledgeSchema.parse(k)).toEqual(k);
  });

  it('core_14.AC6 stays under its cap per topic: the oldest records of a full topic fold into its summary', () => {
    const cap = { perTopic: 3, total: 100 };
    let k = emptyKnowledge();
    for (let n = 0; n < 5; n++) k = addEvidence(k, [record(n, ['B2'], 10, n)], cap);
    expect(k.evidence.map((e) => e.ref)).toEqual(['r2', 'r3', 'r4']);
    expect(k.summaries).toEqual({ B2: { trainer: { records: 2, items: 20, firstTry: 1, from: at(0), to: at(1), bestShare: 0.1 } } });
  });

  it('core_14.AC6 the cap per topic counts each source apart, so many trainer rounds keep a topic\'s lesson records', () => {
    const cap = { perTopic: 2, total: 100 };
    let k = addEvidence(emptyKnowledge(), [record(0, ['B2'], 5, 5, 'lesson')], cap);
    for (let n = 1; n < 6; n++) k = addEvidence(k, [record(n, ['B2'])], cap);
    expect(k.evidence.map((e) => e.ref)).toEqual(['r0', 'r4', 'r5']);
    expect(Object.keys(k.summaries.B2!)).toEqual(['trainer']);
  });

  it('core_14.AC6 stays under its total cap, folding the oldest records whatever their topic', () => {
    let k = emptyKnowledge();
    for (let n = 0; n < 6; n++) k = addEvidence(k, [record(n, [n % 2 ? 'O1' : 'B2'])], { perTopic: 100, total: 4 });
    expect(k.evidence.map((e) => e.ref)).toEqual(['r2', 'r3', 'r4', 'r5']);
    expect(Object.keys(k.summaries).sort()).toEqual(['B2', 'O1']);
  });

  it('core_14.AC6 a piece\'s retained record is never folded, so the piece stays retained and its rung and axis stay', () => {
    const retained: Evidence = { ...record(0, ['P1'], 10, 9, 'piece'), ref: 'twinkle#retained' };
    let k = addEvidence(emptyKnowledge(), [retained], { perTopic: 2, total: 3 });
    for (let n = 1; n < 8; n++) k = addEvidence(k, [record(n, ['P1'], 10, 5, 'piece')], { perTopic: 2, total: 3 });
    expect(k.evidence.map((e) => e.ref)).toContain('twinkle#retained');
    expect(k.evidence.filter((e) => e.ref !== 'twinkle#retained')).toHaveLength(2);
  });

  it('core_14.AC6 folding gives the same totals per topic and source as keeping every record, the inputs of the ladder', () => {
    const topics = ['B2', 'B3', 'B5', 'O1', 'E1'];
    const sources: Evidence['source'][] = ['trainer', 'lesson', 'piece'];
    const records = Array.from({ length: 300 }, (_, n) => record(n, [topics[n % 5]!, topics[(n * 3 + 1) % 5]!].filter((t, i, a) => a.indexOf(t) === i), 4 + (n % 7), n % 5, sources[n % 3]));
    let kept = emptyKnowledge();
    let folded = emptyKnowledge();
    for (const r of records) {
      kept = addEvidence(kept, [r], { perTopic: 10_000, total: 10_000 });
      folded = addEvidence(folded, [r], { perTopic: 20, total: 50 });
    }
    expect(kept.evidence).toHaveLength(300);
    expect(folded.evidence.length).toBeLessThanOrEqual(50);
    for (const topic of topics) expect(topicTotals(folded, topic)).toEqual(topicTotals(kept, topic));
  });

  it('keeps a teacher\'s best mark through a fold', () => {
    let k = emptyKnowledge();
    k = addEvidence(k, [{ ...record(1, ['A5'], 1, 1, 'teacher'), teacherMark: 3 }, { ...record(2, ['A5'], 1, 0, 'teacher'), teacherMark: 2 }], { perTopic: 1, total: 10 });
    expect(topicTotals(k, 'A5').teacher).toMatchObject({ records: 2, bestMark: 3 });
  });

  it('has an AX-3 provisional cap of 100 records a topic from one source and 2000 in all', () => {
    expect(KNOWLEDGE_CAP).toEqual({ perTopic: 100, total: 2000 });
  });

  it('a topic with no evidence has no totals', () => {
    expect(topicTotals(emptyKnowledge(), 'B2')).toEqual({});
  });
});

describe('lesson medals in the knowledge document (ft_1_39 slice 2)', () => {
  it('ft_1_39.AC5 keeps a lesson\'s medal, raised and never lowered', () => {
    let k = keepMedal(emptyKnowledge(), 'half-step', 'silver');
    expect(k.medals).toEqual({ 'half-step': 'silver' });
    k = keepMedal(k, 'half-step', 'bronze');
    expect(k.medals['half-step']).toBe('silver');
    k = keepMedal(k, 'half-step', 'gold');
    expect(k.medals['half-step']).toBe('gold');
    expect(keepMedal(k, 'whole-step', 'bronze').medals).toEqual({ 'half-step': 'gold', 'whole-step': 'bronze' });
  });
});
