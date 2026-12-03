// Covers core_14.AC2.
import { describe, expect, it } from 'vitest';
import { AnswerTally } from './tally.ts';

const meta = { at: '1998-11-17T10:00:00.000Z', topics: ['O1'], source: 'trainer' as const, ref: 'ear:single' };

describe('the answers of one round (core_14.AC2)', () => {
  it('core_14.AC2 counts items, first tries and the median answer time from each ask to its answer', () => {
    const tally = new AnswerTally(0);
    tally.right(1000); // asked at 0
    tally.miss();
    tally.right(4000); // asked at 1000, a miss: not a first try
    tally.ask(5000);
    tally.right(7000);
    expect(tally.evidence(meta)).toEqual({ ...meta, items: 3, firstTry: 2, latencyMs: 2000 });
  });

  it('core_14.AC2 counts the item a round ended on after a miss as asked, not right', () => {
    const tally = new AnswerTally(0);
    tally.right(800);
    tally.miss();
    tally.miss();
    expect(tally.evidence(meta)).toEqual({ ...meta, items: 2, firstTry: 1, latencyMs: 800 });
  });

  it('takes the rule\'s word for a first try when it takes a miss back', () => {
    const tally = new AnswerTally(0);
    tally.miss();
    tally.right(500, true);
    expect(tally.evidence(meta)).toMatchObject({ items: 1, firstTry: 1 });
  });

  it('writes nothing for a round with no answer at all', () => {
    expect(new AnswerTally(0).evidence(meta)).toBeNull();
  });

  it('a round with misses and no right answer still counts its item, with no answer time', () => {
    const tally = new AnswerTally(0);
    tally.miss();
    expect(tally.evidence(meta)).toEqual({ ...meta, items: 1, firstTry: 0 });
  });
});
