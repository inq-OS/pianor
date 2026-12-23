// Covers ft_1_72.AC7: what is kept of a student's rounds.
import { describe, expect, it } from 'vitest';
import { afterStepMiss, afterStepRound, rowToward } from '../learn/rowQuest';
import { TRANSPOSE_RULES } from './judge';
import { START_TRANSPOSE, transposeProgressSchema, type TransposeProgress } from './progress';
import type { TransposeStepId } from './steps';

const round = (progress: TransposeProgress, step: TransposeStepId, counted: boolean, asked: string) => afterStepRound(progress, step, counted, asked, TRANSPOSE_RULES.row);

describe('where a student stands in transposing (ft_1_72 rule 6)', () => {
  it('ft_1_72.AC7 three counted rounds in a row clear a step; one not counted starts the row again and takes no step away', () => {
    let now = round(START_TRANSPOSE, 'note', true, 'a:0');
    now = round(now, 'note', true, 'b:0');
    expect(now).toEqual({ cleared: [], row: 2, rounds: 2, last: 'b:0', rowOf: 'note' });
    now = round(now, 'note', true, 'c:4');
    expect(now).toMatchObject({ cleared: ['note'], row: 0 });
    expect(round(now, 'bar', false, 'd:0')).toMatchObject({ cleared: ['note'], row: 0, rounds: 4 });
    expect(transposeProgressSchema.parse(JSON.parse(JSON.stringify(now)))).toEqual(now);
  });

  it('ft_1_72.AC7 a row belongs to its step: rounds of a step picked by hand never count toward another one', () => {
    let now = round(round(START_TRANSPOSE, 'line', true, 'a:0'), 'line', true, 'b:0');
    expect([rowToward(now, 'line'), rowToward(now, 'note')]).toEqual([2, 0]);
    now = round(now, 'note', true, 'c:0');
    expect(now).toMatchObject({ cleared: [], row: 1, rowOf: 'note' });
    // nor does a miss of one step's round leave the row of another standing
    expect(rowToward(afterStepMiss(now), 'note')).toBe(0);
  });
});
