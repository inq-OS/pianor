// Covers ft_1_51.AC12.
import { describe, expect, it } from 'vitest';
import { barsReadIn, barsStillRead, TIMES_READ } from './barsRead';
import type { BarPlay, ColdBar, PracticeLog } from './practiceLog';

const play = (bar: number, more: Partial<BarPlay> = {}): BarPlay => ({
  at: '2000-01-01T10:00:00.000Z', pieceId: 'p', bar, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [], ...more,
});
const hand = { notes: 4, firstTry: 4 };
const cold = (bar: number, plays?: number): ColdBar => ({ at: '2000-01-01T10:00:00.000Z', pieceId: 'p', bar, notes: 4, firstTry: 4, ...(plays === undefined ? {} : { plays }) });
const reads = (log: PracticeLog, bar: number, hands: readonly ('LH' | 'RH')[] = ['RH']) => barsStillRead(log, 'p')(bar, hands);

describe('which bars are still read (ft_1_51.AC12)', () => {
  it('ft_1_51.AC12 a bar is read the first two times it is played, each bar and each piece by its own count', () => {
    expect(TIMES_READ).toBe(2);
    expect(reads({ bars: [] }, 0)).toBe(true);
    expect(reads({ bars: [play(0)] }, 0)).toBe(true);
    const twice = { bars: [play(0), play(1), play(0), play(2, { pieceId: 'q' }), play(2, { pieceId: 'q' })] };
    expect([0, 1, 2].map((bar) => reads(twice, bar))).toEqual([false, true, true]);
  });

  it('ft_1_51.AC12 a hand that has not played the bar still reads it; both together read it while either is new to it', () => {
    const right = { bars: [play(0, { hands: { RH: hand } }), play(0, { hands: { RH: hand } })] };
    expect(reads(right, 0, ['RH'])).toBe(false);
    expect(reads(right, 0, ['LH'])).toBe(true);
    expect(reads(right, 0, ['LH', 'RH'])).toBe(true);
    // a play kept without its hands counts for both
    expect(reads({ bars: [play(0), play(0)] }, 0, ['LH', 'RH'])).toBe(false);
  });

  it('core_15.AC3 of a play already in the log, the bars it still read when it began: not those played twice before, and one repeated in it counts once', () => {
    const at = (day: number, bar: number, more: Partial<BarPlay> = {}) => play(bar, { at: `2000-01-0${day}T10:00:0${bar}.000Z`, ...more });
    const last = [at(3, 0), at(3, 1), at(3, 2), { ...at(3, 2), at: '2000-01-03T10:00:05.000Z' }];
    const log = { bars: [at(1, 0), at(1, 1), at(2, 0), ...last] };
    expect(barsReadIn(log, last).map((b) => b.bar)).toEqual([1, 2, 2]);
    expect(barsReadIn(log, [at(1, 0), at(1, 1)]).map((b) => b.bar)).toEqual([0, 1]);
    expect(barsReadIn(log, [])).toEqual([]);
    // the auto-player reads nothing, a bar whose plays the log dropped is known, and a hand new to a bar still reads it
    expect(barsReadIn(log, last.map((b) => ({ ...b, auto: true as const })))).toEqual([]);
    expect(barsReadIn({ bars: last, coldBars: [{ ...cold(1, 2), at: '2000-01-01T10:00:00.000Z' }] }, last).map((b) => b.bar)).toEqual([0, 2, 2]);
    const right = { hands: { RH: hand } }, left = [at(3, 0, { hands: { LH: hand } })];
    expect(barsReadIn({ bars: [at(1, 0, right), at(2, 0, right), ...left] }, left).map((b) => b.bar)).toEqual([0]);
  });

  it('ft_1_51.AC12 a run stopped in the bar counts by the notes it got to, so the notes after a hard one are still read', () => {
    const miss = { tick: 0, track: 'rh', midi: 60 };
    const stopped = (firstTry: number) => play(0, { firstTry, misses: [miss] });
    expect(reads({ bars: Array.from({ length: 7 }, () => stopped(0)) }, 0)).toBe(true);
    expect(reads({ bars: Array.from({ length: 8 }, () => stopped(0)) }, 0)).toBe(false);
    expect(reads({ bars: [play(0), stopped(2)] }, 0)).toBe(true);
    // played through with a late note is a whole play
    expect(reads({ bars: [stopped(3), stopped(3)] }, 0)).toBe(false);
  });

  it('ft_1_51.AC12 plays the log has dropped still count, the auto-player\'s and a bar with nothing to play never do', () => {
    expect(reads({ bars: [], coldBars: [cold(0, 2), cold(1, 1), cold(2)] }, 0)).toBe(false);
    expect(reads({ bars: [play(1)], coldBars: [cold(1, 1)] }, 1)).toBe(false);
    expect(reads({ bars: [], coldBars: [cold(1, 1)] }, 1)).toBe(true);
    expect(reads({ bars: [play(0, { auto: true }), play(0, { auto: true }), play(0, { notes: 0 }), play(0)] }, 0)).toBe(true);
  });
});
