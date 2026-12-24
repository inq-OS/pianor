import { describe, expect, it } from 'vitest';
import type { DayString } from '../contracts';
import { practiceDays } from './practiceDays';
import { EMPTY_PRACTICE_LOG, MAX_COLD_BARS_PER_PIECE, practiceLogSchema, type BarPlay, type ColdBar, type PlaySummary, type PracticeLog } from './practiceLog';
import { appendBarPlays } from './recordBars';

const bar = (pieceId: string, at: string, n = 0, extra: Partial<BarPlay> = {}): BarPlay => ({
  at, pieceId, bar: n, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [], ...extra,
});
const day = (at: string) => at.slice(0, 10) as DayString;
const at = (dayNumber: number, minute = 0): string => new Date(Date.UTC(1998, 0, 1 + dayNumber, 10, minute)).toISOString();

describe('the days a piece was practised', () => {
  it('ft_1_62.AC14 counts each day once, of this piece only, and none of the auto-player\'s', () => {
    expect(practiceDays(EMPTY_PRACTICE_LOG, 'a', day)).toBe(0);
    const log: PracticeLog = { bars: [bar('a', at(1)), bar('a', at(1, 30)), bar('a', at(3)), bar('b', at(4)), bar('a', at(5), 0, { auto: true })] };
    expect(practiceDays(log, 'a', day)).toBe(2);
    expect(practiceDays(log, 'b', day)).toBe(1);
  });

  it('ft_1_62.AC14 grows by one a day for a year of twenty bars played twice a day, past every cap of the log', () => {
    let log = EMPTY_PRACTICE_LOG;
    for (let d = 0; d < 365; d++) {
      log = appendBarPlays(log, Array.from({ length: 40 }, (_, i) => bar('a', at(d, i), i % 20)), day);
      expect(practiceDays(log, 'a', day)).toBe(d + 1);
    }
    expect(log.coldBars).toHaveLength(MAX_COLD_BARS_PER_PIECE);
    expect(practiceLogSchema.parse(JSON.parse(JSON.stringify(log)))).toEqual(log);
  });

  it('ft_1_62.AC14 none of the auto-player\'s days counts once its bars are dropped', () => {
    let log = EMPTY_PRACTICE_LOG;
    for (let d = 0; d < 40; d++) log = appendBarPlays(log, Array.from({ length: 40 }, (_, i) => bar('a', at(d, i), i % 20, { auto: true })), day);
    expect(log.wholePlays?.length).toBeGreaterThan(0);
    expect(practiceDays(log, 'a', day)).toBe(0);
  });

  it('ft_1_62.AC14 an older save keeps the days its first plays and whole plays tell, also once more bars are dropped', () => {
    const old: PracticeLog = {
      bars: Array.from({ length: 600 }, (_, i) => bar('a', at(10, i % 60), i % 20)),
      coldBars: [{ at: at(1), pieceId: 'a', bar: 0, notes: 4, firstTry: 4 } satisfies ColdBar],
      wholePlays: [{ at: at(2), pieceId: 'a' } as PlaySummary, { at: at(3), pieceId: 'a', auto: true } as PlaySummary],
    };
    expect(practiceDays(old, 'a', day)).toBe(3);
    expect(practiceDays(appendBarPlays(old, [bar('a', at(11))], day), 'a', day)).toBe(4);
  });
});
