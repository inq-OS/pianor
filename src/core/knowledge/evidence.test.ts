// Covers core_14.AC6.
import { describe, expect, it } from 'vitest';
import { asStatement, evidenceSchema, type Evidence } from './evidence.ts';

const round: Evidence = { at: '1998-11-17T10:00:00.000Z', topics: ['B2', 'B5'], source: 'trainer', ref: 'noteNames:t4', items: 12, firstTry: 9, latencyMs: 1450 };

describe('evidence (core_14 rule 2, contract Evidence)', () => {
  it('reads a record in the contract shape and refuses more first tries than items, an unknown source and a bad topic id', () => {
    expect(evidenceSchema.parse(round)).toEqual(round);
    expect(evidenceSchema.parse({ ...round, topics: ['t-my-own-topic'] }).topics).toEqual(['t-my-own-topic']);
    expect(evidenceSchema.safeParse({ ...round, firstTry: 13 }).success).toBe(false);
    expect(evidenceSchema.safeParse({ ...round, source: 'guess' }).success).toBe(false);
    expect(evidenceSchema.safeParse({ ...round, topics: ['g1'] }).success).toBe(false);
    expect(evidenceSchema.safeParse({ ...round, topics: [] }).success).toBe(false);
    expect(evidenceSchema.safeParse({ ...round, teacherMark: 5 }).success).toBe(false);
  });
});

describe('a learning statement (core_14 rule 7)', () => {
  it('maps a record to who, did, what and result, with nothing lost', () => {
    expect(asStatement('p-1', round)).toEqual({
      actor: { player: 'p-1' },
      verb: 'answered',
      object: { ref: 'noteNames:t4', topics: ['B2', 'B5'] },
      result: { items: 12, firstTry: 9, latencyMs: 1450 },
      timestamp: '1998-11-17T10:00:00.000Z',
    });
    expect(asStatement('p-1', { at: round.at, topics: ['E1'], source: 'lesson', ref: 'major-scale#check', items: 4, firstTry: 4 }).verb).toBe('studied');
    expect(asStatement('p-1', { ...round, source: 'teacher', teacherMark: 3 }).result).toEqual({ items: 12, firstTry: 9, latencyMs: 1450, teacherMark: 3 });
  });
});
