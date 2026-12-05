// Covers core_14.AC7 (a teacher's mark read back) and ft_1_43 rule 6's reading back per topic (the teacher's report).
import { describe, expect, it } from 'vitest';
import type { Evidence } from './evidence';
import { emptyKnowledge, type Knowledge } from './knowledge';
import { TEACHER_QUALITIES, topicReport } from './report';

const at = (n: number) => new Date(Date.UTC(1998, 10, 1 + n)).toISOString();
const rec = (n: number, items: number, firstTry: number, over: Partial<Evidence> = {}): Evidence => ({ at: at(n), topics: ['D1'], source: 'trainer', ref: 'r', items, firstTry, ...over });
const k = (evidence: Evidence[], over: Partial<Knowledge> = {}): Knowledge => ({ ...emptyKnowledge(), evidence, ...over });

describe('the teacher\'s report per topic', () => {
  it('core_14.AC7 gives the rung, the last three results newest first, and a trend sign from the oldest of them to the newest', () => {
    const r = topicReport(k([rec(0, 10, 5), rec(1, 10, 6), rec(2, 10, 7), rec(3, 10, 9), rec(4, 4, 1, { topics: ['D2'] })], { ladder: { D1: 'practised' } }), 'D1');
    expect(r.rung).toBe('practised');
    expect(r.last.map((x) => x.share)).toEqual([0.9, 0.7, 0.6]);
    expect(r.trend).toBe('up');
    expect(topicReport(k([rec(0, 10, 9), rec(1, 10, 6)]), 'D1').trend).toBe('down');
    expect(topicReport(k([rec(0, 10, 7), rec(1, 10, 7)]), 'D1').trend).toBe('flat');
    expect(topicReport(k([rec(0, 10, 7)]), 'D1').trend).toBeNull();
  });

  it('the answer time is the middle of the last three records that have one; a topic never met is new with nothing', () => {
    const r = topicReport(k([rec(0, 1, 1, { latencyMs: 900 }), rec(1, 1, 1, { latencyMs: 1500 }), rec(2, 1, 1, { latencyMs: 1200 }), rec(3, 1, 1)]), 'D1');
    expect(r.latencyMs).toBe(1200);
    expect(topicReport(emptyKnowledge(), 'D9')).toEqual({ topic: 'D9', rung: 'new', last: [], trend: null, latencyMs: null, marks: {} });
  });

  it('core_14.AC7 a teacher\'s mark is read back per quality, the latest one; a mark asks no items and is not a result', () => {
    const marks = [rec(0, 0, 0, { source: 'teacher', ref: 'touch', teacherMark: 2 }), rec(1, 0, 0, { source: 'teacher', ref: 'touch', teacherMark: 3 }), rec(2, 0, 0, { source: 'teacher', ref: 'expression', teacherMark: 4 })];
    const r = topicReport(k(marks), 'D1');
    expect(r.marks).toEqual({ touch: 3, expression: 4 });
    expect(r.last).toEqual([]);
    expect(TEACHER_QUALITIES).toEqual(['touch', 'posture', 'expression']);
  });
});
