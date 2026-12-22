import { describe, expect, it } from 'vitest';
import { EMPTY_PRACTICE_LOG, MAX_BAR_PLAYS_PER_PIECE, practiceLogSchema, type BarPlay, type PracticeLog } from './practiceLog';
import { appendBarPlays } from './recordBars';
import { practiceMinutes, practiceMinutesOn, weekOf } from './practiceTime';

const bar = (at: string): BarPlay => ({ at, pieceId: 'p', bar: 0, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] });
const dayOf = (iso: string) => iso.slice(0, 10);

describe('practice minutes from the practice log (ft_1_25.AC2)', () => {
  it('counts the time between bars of a session, never a long pause, and today apart', () => {
    const log = { bars: [
      bar('1998-11-17T16:00:00.000Z'), bar('1998-11-17T16:01:00.000Z'), bar('1998-11-17T16:02:30.000Z'),
      bar('1998-11-17T18:00:00.000Z'), // a new session: counts nothing
      bar('1998-11-18T09:00:00.000Z'), bar('1998-11-18T09:02:00.000Z'), bar('1998-11-18T09:04:01.000Z'),
    ] };
    expect(practiceMinutes(log, '1998-11-18', dayOf)).toEqual({ total: 4.5, today: 2 });
  });

  it('is 0 for an empty log or one bar, and sorts the bars by time', () => {
    expect(practiceMinutes({ bars: [] }, '1998-11-18', dayOf)).toEqual({ total: 0, today: 0 });
    expect(practiceMinutes({ bars: [bar('1998-11-18T09:00:00.000Z')] }, '1998-11-18', dayOf)).toEqual({ total: 0, today: 0 });
    expect(practiceMinutes({ bars: [bar('1998-11-18T09:01:00.000Z'), bar('1998-11-18T09:00:00.000Z')] }, '1998-11-18', dayOf).total).toBe(1);
  });
});

describe('practice minutes of each day of a week (ft_Y_17 step 6)', () => {
  it('ft_Y_17.AC12 the week from Monday: each day its own minutes, a day with none 0', () => {
    const log = { bars: [
      bar('1998-11-16T16:00:00.000Z'), bar('1998-11-16T16:01:30.000Z'), bar('1998-11-16T16:03:00.000Z'), // Monday: 3
      bar('1998-11-18T09:00:00.000Z'), bar('1998-11-18T09:01:30.000Z'), // Wednesday: 1.5
      bar('1998-11-23T09:00:00.000Z'), bar('1998-11-23T09:01:00.000Z'), // next Monday: not this week
    ] };
    expect(weekOf('1998-11-19')).toEqual(['1998-11-16', '1998-11-17', '1998-11-18', '1998-11-19', '1998-11-20', '1998-11-21', '1998-11-22']);
    expect(weekOf('1998-11-16')[0]).toBe('1998-11-16');
    expect(weekOf('1998-11-22')[0]).toBe('1998-11-16');
    expect(practiceMinutesOn(log, weekOf('1998-11-19'), dayOf)).toEqual([3, 0, 1.5, 0, 0, 0, 0]);
  });
});

describe('practice minutes past the log\'s cap of bars', () => {
  const week = ['1998-11-16', '1998-11-17', '1998-11-18', '1998-11-19', '1998-11-20'];
  /** `minutes` of one eight-bar piece from `hour`, a bar every `s` seconds. */
  const sitting = (day: string, minutes: number, s: number, pieceId = 'p', hour = 16): BarPlay[] =>
    Array.from({ length: Math.round((minutes * 60) / s) + 1 }, (_, i) => ({ ...bar(new Date(Date.parse(`${day}T${hour}:00:00Z`) + i * s * 1000).toISOString()), pieceId, bar: i % 8 }));
  const played = (plays: readonly BarPlay[], chunk: number): PracticeLog => {
    let log: PracticeLog = EMPTY_PRACTICE_LOG;
    for (let i = 0; i < plays.length; i += chunk) log = appendBarPlays(log, plays.slice(i, i + chunk), dayOf);
    return log;
  };

  it('ft_Y_18.AC6 a week of twenty minutes a day on one short piece keeps every day\'s minutes, and the total never falls', () => {
    const log = played(week.flatMap((day) => sitting(day, 20, 3)), 8);
    expect(log.bars.length).toBe(MAX_BAR_PLAYS_PER_PIECE);
    expect(practiceMinutesOn(log, week, dayOf).map((m) => Math.round(m * 10) / 10)).toEqual([20, 20, 20, 20, 20]);
    expect(practiceMinutes(log, '1998-11-20', dayOf)).toEqual({ total: 100, today: 20 });
    expect(practiceLogSchema.parse(JSON.parse(JSON.stringify(log)))).toEqual(log);
  });

  it('ft_Y_18.AC6 the minutes are the same however the bars came in, with two pieces in turns and a pause (against the whole log)', () => {
    const plays = [...sitting('1998-11-16', 25, 2, 'a', 15), ...sitting('1998-11-16', 10, 5, 'b'), ...sitting('1998-11-17', 25, 2, 'a', 23).map((b, i) => (i % 20 < 10 ? b : { ...b, pieceId: 'b' })), ...sitting('1998-11-18', 30, 2, 'b')];
    const truth = practiceMinutesOn({ bars: plays }, week, dayOf);
    for (const chunk of [1, 7, 500]) practiceMinutesOn(played(plays, chunk), week, dayOf).forEach((m, i) => expect(m).toBeCloseTo(truth[i]!, 6));
  });
});
