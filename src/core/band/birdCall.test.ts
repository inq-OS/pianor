import { describe, expect, it } from 'vitest';
import { birdCallsSchema, callChart, callRound, type BirdCall } from './birdCall';

const call = (tune: string, round: number, notes: BirdCall['notes'] = [[67, 2], [64, 2], [null, 2], [67, 2]]): BirdCall => ({ tune, round, fifths: 0, meter: [3, 4], bpm: 100, notes });

describe('the birdwatcher\'s calls (ft_1_83)', () => {
  it('ft_1_83.AC1 a call is whole bars on the staff, its rests where it breathes', () => {
    const chart = callChart(call('cuckoo', 1));
    expect(chart.notes.map(({ midi, tick, dur, bar }) => [midi, tick, dur, bar])).toEqual([[67, 0, 480, 0], [64, 480, 480, 0], [67, 1440, 480, 1]]);
    expect(chart.rests.map(({ tick, dur, bar }) => [tick, dur, bar])).toEqual([[960, 480, 0], [1920, 960, 1]]);
    expect(chart.bars).toHaveLength(2);
  });

  it('ft_1_83.AC1 the first note is given, the others are to find', () => {
    expect(callRound([call('cuckoo', 1)], 0, 's')).toMatchObject({ piece: 'cuckoo', bars: { from: 0, to: 1 }, missing: [1, 2] });
  });

  it('ft_1_83.AC1 each counted round asks one written for the next, and never the last one again while there is another', () => {
    const calls = [call('a', 1), call('b', 1), call('c', 2), call('d', 3)];
    for (let i = 0; i < 20; i++) expect(callRound(calls, 0, `s${i}`, 'a')?.piece).toBe('b');
    expect(callRound(calls, 1, 's', 'c')?.piece).toBe('c');
    expect(callRound(calls, 5, 's')?.piece).toBe('d');
    expect(callRound(calls.slice(0, 2), 2, 's')).toBeNull();
  });

  it('ft_1_83.AC1 a call with nothing to sound is no content', () => {
    expect(birdCallsSchema.safeParse({ schemaVersion: 1, calls: [call('a', 4)] }).success).toBe(false);
  });
});
