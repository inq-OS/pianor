import { describe, expect, it } from 'vitest';
import type { BarPlay } from '../progression/practiceLog';
import { lastDays, playedLately } from './weekPlay';

const play = (pieceId: string, day: string, bar: number, firstTry = 4, time = '10:00:00'): BarPlay => ({
  at: `${day}T${time}.000Z`, pieceId, bar, notes: 4, firstTry, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [],
});
const dayOf = (iso: string) => iso.slice(0, 10);
const days = lastDays('1998-11-20', 7);
const bars = (piece: string) => ({ a: 4, b: 2 })[piece];

describe('lastDays', () => {
  it('is the day and those before it, oldest first, over the end of a month', () => {
    expect(lastDays('1998-12-02', 4)).toEqual(['1998-11-29', '1998-11-30', '1998-12-01', '1998-12-02']);
  });
});

describe('playedLately (ft_1_26.AC12)', () => {
  it('lists the pieces played in the days, the one of most days first, then the one played last', () => {
    const log = { bars: [play('b', '1998-11-15', 0), play('a', '1998-11-16', 0), play('a', '1998-11-18', 0), play('c', '1998-11-19', 0), play('old', '1998-11-13', 0)] };
    expect(playedLately(log, days, dayOf, bars).map((p) => [p.piece, p.days])).toEqual([['a', 2], ['c', 1], ['b', 1]]);
  });

  it('marks each bar played in the days as right, missed or missed often, and leaves the others empty', () => {
    const log = { bars: [play('a', '1998-11-10', 3, 0), play('a', '1998-11-18', 0), play('a', '1998-11-18', 1, 3), play('a', '1998-11-18', 2, 1)] };
    expect(playedLately(log, days, dayOf, bars)[0]!.bars).toEqual(['right', 'missed', 'often', null]);
  });

  it('weighs a bar by all its plays, as the Analyze screen does, so the two never disagree', () => {
    const log = { bars: [play('b', '1998-11-10', 0, 0), play('b', '1998-11-18', 0, 4)] };
    expect(playedLately(log, days, dayOf, bars)[0]!.bars[0]).toBe('missed');
  });

  it('names the bars missed most, the worst first, only among those played in the days', () => {
    const log = { bars: [play('a', '1998-11-10', 3, 0), play('a', '1998-11-18', 0, 3), play('a', '1998-11-18', 1, 4), play('a', '1998-11-18', 2, 0)] };
    expect(playedLately(log, days, dayOf, bars)[0]!.missed).toEqual([{ first: 2, last: 2 }, { first: 0, last: 0 }]);
  });

  it('keeps a piece this build does not hold, without its bars', () => {
    expect(playedLately({ bars: [play('gone', '1998-11-18', 0)] }, days, dayOf, bars)).toEqual([{ piece: 'gone', days: 1, bars: [], missed: [] }]);
  });
});
