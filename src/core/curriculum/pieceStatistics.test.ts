import { describe, expect, it } from 'vitest';
import { dayNumber, DEFAULT_EVALUATION_RULES as RULES } from './evaluate';
import { firstChoice, pieceStatistics, type StatsChoice } from './pieceStatistics';
import type { PlayResult } from './play';

const cp = { piece: 'p', deadline: '2000-01-31', priority: 5 };
const play = (day: string, n: number, score: number, more: Partial<PlayResult> = {}): PlayResult => ({
  piece: 'p', day, at: Date.parse(`${day}T10:00:00Z`) + n, mode: 'wait', tempoPercent: 100, hands: {}, score, ...more,
});
const ALL: StatsChoice = { window: 'all', mode: 'both', minTempo: 0 };
const look = (plays: PlayResult[], choice: StatsChoice, today = '2000-01-20') => pieceStatistics(cp, plays, today, { base: 85 }, RULES, choice);

describe('the statistics of a curriculum piece (ft_1_26.AC5)', () => {
  const plays = Array.from({ length: 12 }, (_, i) => play(`2000-01-${String(i + 1).padStart(2, '0')}`, 0, 50 + 2 * i));

  it('ft_1_26.AC5 counts the last ten plays, the last days or all, and still shows the others', () => {
    const ten = look(plays, { ...ALL, window: 'plays10' });
    expect(ten.stats.count).toBe(10);
    expect(ten.plays).toHaveLength(12);
    expect(ten.plays.map((p) => p.counted).indexOf(true)).toBe(2);
    expect(look(plays, { ...ALL, window: 'days14' }).stats.count).toBe(6);
    expect(look(plays, ALL).stats.count).toBe(12);
  });

  it('ft_1_26.AC5 keeps the plays of one mode and of a least tempo', () => {
    const mixed = [play('2000-01-01', 0, 40), play('2000-01-02', 0, 60, { mode: 'tempo', tempoPercent: 50 }), play('2000-01-03', 0, 80, { mode: 'tempo' })];
    expect(look(mixed, { ...ALL, mode: 'tempo' }).stats.mean).toBe(70);
    expect(look(mixed, { ...ALL, mode: 'tempo', minTempo: 75 }).plays).toEqual([{ day: dayNumber('2000-01-03'), score: 80, counted: true }]);
  });

  it('ft_1_26.AC5 the trend is the one of the list, whatever the window, and ends at the predicted level', () => {
    for (const window of ['plays10', 'days14', 'all'] as const) {
      const { trend, status } = look(plays, { ...ALL, window });
      expect(trend).toMatchObject({ from: dayNumber('2000-01-01'), to: dayNumber('2000-01-31'), bandFrom: dayNumber('2000-01-12') });
      expect(trend!.start).toBeCloseTo(50);
      expect(Math.min(100, trend!.end)).toBeCloseTo(status.predicted!);
    }
  });

  it('ft_1_26.AC5 has no trend under three days of play, and runs to today when the deadline is past', () => {
    expect(look(plays.slice(0, 2), ALL).trend).toBeNull();
    expect(look(plays, ALL, '2000-02-10').trend!.to).toBe(dayNumber('2000-02-10'));
  });

  it('ft_1_26.AC5 says how each hand does in the plays counted, its timing only from Tempo mode', () => {
    const hands = [
      play('2000-01-01', 0, 40, { hands: { right: { notes: 10, firstTry: 9 }, left: { notes: 10, firstTry: 5 } } }),
      play('2000-01-02', 0, 60, { mode: 'tempo', hands: { right: { notes: 10, firstTry: 10, onTime: 8 } } }),
    ];
    expect(look(hands, ALL).hands).toEqual({ right: { right: 95, onTime: 80 }, left: { right: 50, onTime: null } });
    expect(look([], ALL).hands).toEqual({});
  });

  it('opens on the last ten plays in the mode the level is measured in', () => {
    expect(firstChoice([play('2000-01-01', 0, 1), play('2000-01-02', 0, 1, { mode: 'tempo' })], 'p')).toEqual({ window: 'plays10', mode: 'tempo', minTempo: 0 });
    expect(firstChoice([], 'p').mode).toBe('both');
  });
});
