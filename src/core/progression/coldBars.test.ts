// Covers core_22.AC24: each bar's first play of a day is kept past the log's cap.
import { describe, expect, it } from 'vitest';
import { coldBarsOf } from './coldBars';
import { EMPTY_PRACTICE_LOG, MAX_BAR_PLAYS_PER_PIECE, MAX_COLD_BARS_PER_PIECE, practiceLogSchema, type BarPlay, type PracticeLog } from './practiceLog';
import { appendBarPlays } from './recordBars';

const dayOf = (iso: string) => iso.slice(0, 10);
const play = (bar: number, day: number, second: number, extra: Partial<BarPlay> = {}): BarPlay => ({
  at: new Date(Date.UTC(1998, 9, day, 10, 0, second)).toISOString(), pieceId: 'a', bar, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [], ...extra,
});
/** Two bars played `times` times on each of `days` days, the first play of each bar with a slip on odd days. */
const practised = (days: number, times: number): BarPlay[][] => Array.from({ length: days }, (_, d) =>
  Array.from({ length: times * 2 }, (_, i) => play(i % 2, d + 1, i, i < 2 && d % 2 === 1 ? { firstTry: 3 } : {})));
const said = (log: PracticeLog) => coldBarsOf(log, 'a', dayOf).map((c) => `${dayOf(c.at).slice(-2)} bar ${c.bar} ${c.firstTry}/${c.notes}`);

describe('each bar\'s first play of a day (core_22.AC24)', () => {
  it('core_22.AC24 is read from the log, later plays of the day left out', () => {
    const log = practised(2, 5).reduce((kept, day) => appendBarPlays(kept, day, dayOf), EMPTY_PRACTICE_LOG);
    expect(said(log)).toEqual(['01 bar 0 4/4', '01 bar 1 4/4', '02 bar 0 3/4', '02 bar 1 3/4']);
    expect(log).not.toHaveProperty('coldBars');
  });

  it('core_22.AC24 stays when the cap drops the bars it was played in, once, and the log still reads', () => {
    let log = EMPTY_PRACTICE_LOG;
    // 200 bar plays a day, a few at a time: the log holds three days of eight
    for (const day of practised(8, 100)) for (let i = 0; i < day.length; i += 7) log = appendBarPlays(log, day.slice(i, i + 7), dayOf);
    expect(log.bars).toHaveLength(MAX_BAR_PLAYS_PER_PIECE);
    expect(said(log)).toEqual(Array.from({ length: 8 }, (_, d) => [0, 1].map((bar) => `0${d + 1} bar ${bar} ${d % 2 === 1 ? 3 : 4}/4`)).flat());
    expect(practiceLogSchema.parse(JSON.parse(JSON.stringify(log)))).toEqual(log);
    // 100 plays of each bar a day, some dropped and some still in the log: none is lost to the count
    expect(coldBarsOf(log, 'a', dayOf).map((c) => c.plays)).toEqual(Array.from({ length: 16 }, () => 100));
  });

  it('core_22.AC24 keeps the speed and the play mode, so a slow first play is told from one at full speed; one kept before them still reads', () => {
    const half = Array.from({ length: MAX_BAR_PLAYS_PER_PIECE + 1 }, (_, i) => play(0, 1 + Math.min(i, 1), i, i === 0 ? { mode: 'tempo', tempoPercent: 50, timing: 80 } : {}));
    const log = appendBarPlays({ bars: [], coldBars: [{ at: '1997-01-01T00:00:00Z', pieceId: 'a', bar: 0, notes: 4, firstTry: 4 }] }, half, dayOf);
    expect(log.coldBars).toHaveLength(2);
    expect(practiceLogSchema.parse(JSON.parse(JSON.stringify(log)))).toEqual(log);
    expect(coldBarsOf(log, 'a', dayOf).map((c) => [c.mode, c.tempoPercent, c.timing, c.plays])).toEqual([[undefined, undefined, undefined, undefined], ['tempo', 50, 80, 1], ['wait', 100, undefined, 600]]);
  });

  it('core_22.AC24 a day kept before its plays were counted stays uncounted, and nothing is changed for it', () => {
    const log: PracticeLog = { bars: [play(0, 1, 5)], coldBars: [{ at: play(0, 1, 0).at, pieceId: 'a', bar: 0, notes: 4, firstTry: 4 }] };
    expect(coldBarsOf(log, 'a', dayOf)).toEqual(log.coldBars);
  });

  it('core_22.AC24 the auto-player\'s first plays are read only when asked for, alone', () => {
    const log: PracticeLog = { bars: [play(0, 1, 0, { auto: true, firstTry: 1 }), play(0, 1, 1), play(0, 1, 2, { auto: true })] };
    expect(coldBarsOf(log, 'a', dayOf, 'auto')).toMatchObject([{ firstTry: 1, plays: 2 }]);
    expect(coldBarsOf(log, 'a', dayOf)).toMatchObject([{ firstTry: 4, plays: 1 }]);
  });

  it('core_22.AC24 a bar played while nothing new is kept reads at most one day of the kept ones', () => {
    const coldBars = Array.from({ length: 30 }, (_, i) => ({ at: '1997-01-01T00:00:00Z', pieceId: `p${i}`, bar: 0, notes: 1, firstTry: 1 }));
    let asked = 0;
    const next = appendBarPlays({ bars: [], coldBars }, [play(0, 1, 0)], (iso) => { asked++; return dayOf(iso); });
    expect(next.coldBars).toEqual(coldBars);
    expect(asked).toBeLessThanOrEqual(1);
  });

  it('core_22.AC24 the auto-player\'s plays are none, a hand alone is told, and each piece keeps its newest', () => {
    const log: PracticeLog = { bars: [play(0, 1, 0, { auto: true }), play(0, 1, 1, { firstTry: 2, hands: { RH: { notes: 4, firstTry: 2 } } })] };
    expect(coldBarsOf(log, 'a', dayOf)).toMatchObject([{ firstTry: 2, hand: 'RH' }]);
    const old = Array.from({ length: MAX_COLD_BARS_PER_PIECE }, (_, i) => ({ at: `1997-01-01T00:00:${i}`, pieceId: 'a', bar: i, notes: 1, firstTry: 1 }));
    const full = appendBarPlays({ bars: practised(3, 100).flat(), coldBars: [{ ...old[0]!, pieceId: 'b' }, ...old] }, [play(0, 9, 0)], dayOf);
    expect(full.coldBars).toHaveLength(MAX_COLD_BARS_PER_PIECE + 1);
    expect(full.coldBars![0]!.pieceId).toBe('b');
    expect(full.coldBars![1]!.bar).toBe(1);
  });
});
