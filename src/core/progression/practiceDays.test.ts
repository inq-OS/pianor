import { describe, expect, it } from 'vitest';
import { practiceDays } from './practiceDays';
import { EMPTY_PRACTICE_LOG, type BarPlay, type ColdBar, type PracticeLog } from './practiceLog';

const bar = (pieceId: string, at: string): BarPlay => ({ pieceId, at }) as BarPlay;
const day = (at: string): string => at.slice(0, 10);

describe('the days a piece was practised', () => {
  it('ft_1_62.AC14 counts each day once, of this piece only, also a day whose bars the log has dropped, and none of the auto-player\'s', () => {
    expect(practiceDays(EMPTY_PRACTICE_LOG, 'a', day)).toBe(0);
    const log: PracticeLog = {
      bars: [bar('a', '1998-10-05T10:00:00.000Z'), bar('a', '1998-10-05T18:00:00.000Z'), bar('a', '1998-10-07T10:00:00.000Z'), bar('b', '1998-10-08T10:00:00.000Z'), { ...bar('a', '1998-10-09T10:00:00.000Z'), auto: true }],
      coldBars: [{ pieceId: 'a', at: '1998-10-01T10:00:00.000Z' } as ColdBar, { pieceId: 'a', at: '1998-10-05T10:00:00.000Z' } as ColdBar],
    };
    expect(practiceDays(log, 'a', day)).toBe(3);
    expect(practiceDays(log, 'b', day)).toBe(1);
  });
});
