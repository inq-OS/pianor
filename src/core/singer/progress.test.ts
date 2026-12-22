// Covers ft_1_72.AC7: what is kept of a student's rounds.
import { describe, expect, it } from 'vitest';
import { afterSingerRound, singerProgressSchema, START_SINGER } from './progress';

describe('where a student stands with the singer (ft_1_72 rule 6)', () => {
  it('ft_1_72.AC7 three counted rounds in a row clear a step; one not counted starts the row again and takes no step away', () => {
    let now = afterSingerRound(START_SINGER, 'note', true, 'a:0');
    now = afterSingerRound(now, 'note', true, 'b:0');
    expect(now).toEqual({ cleared: [], row: 2, rounds: 2, last: 'b:0' });
    now = afterSingerRound(now, 'note', true, 'c:4');
    expect(now).toMatchObject({ cleared: ['note'], row: 0 });
    expect(afterSingerRound(now, 'bar', false, 'd:0')).toMatchObject({ cleared: ['note'], row: 0, rounds: 4 });
    expect(singerProgressSchema.parse(JSON.parse(JSON.stringify(now)))).toEqual(now);
  });
});
