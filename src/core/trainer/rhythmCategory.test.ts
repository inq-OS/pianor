// Covers core_22.AC23.
import { describe, expect, it } from 'vitest';
import { type PlayedGap, RHYTHM_SORT, sortRhythm } from './rhythmCategory';

const QUARTER = 480;
/** A run of gaps from the start of a 4/4 bar, `[written, played]` in beats, at 700 ms a beat; `null` is a gap with a wrong key. */
const run = (gaps: readonly (readonly [number, number | null])[], beat = QUARTER, bar = 4 * QUARTER, swung?: readonly number[]): PlayedGap[] => {
  let at = 0;
  return gaps.map(([written, played], i) => {
    const start = at % bar;
    at += Math.round(written * QUARTER);
    return { ticks: Math.round(written * QUARTER), start, bar, beat, playedMs: played === null ? null : played * 700, writtenMs: swung ? [swung[i]! * 1000, written * 1000] : [written * 1000] };
  });
};
const T = 1 / 3;

describe('a played rhythm sorted among its rivals (core_22.AC23)', () => {
  it('core_22.AC23 a dotted pair squared to 2.4 to 1 is right, played even it is wrong, and half-way between says nothing', () => {
    const pair = (long: number) => sortRhythm(run([[2, 2], [2, 2], [1.5, long], [0.5, 2 - long], [2, 2]])).slice(2, 4);
    expect(pair((2 * 2.4) / 3.4)).toEqual(['right', 'right']);
    expect(pair(1)).toEqual(['wrong', 'wrong']);
    const between = Math.sqrt(3);
    expect(pair((2 * between) / (between + 1))).toEqual(['unsure', 'unsure']);
  });

  it('core_22.AC23 two eighths played long and short are wrong; in a swing piece the swung and the even pair are both right', () => {
    const played = [[1, 1], [1, 1], [0.5, 2 * T], [0.5, T], [1, 1]] as const;
    expect(sortRhythm(run(played)).slice(2, 4)).toEqual(['wrong', 'wrong']);
    const swung = [1, 1, 2 * T, T, 1];
    expect(sortRhythm(run(played, QUARTER, 4 * QUARTER, swung))).not.toContain('wrong');
    expect(sortRhythm(run(played.map(([w]) => [w, w] as const), QUARTER, 4 * QUARTER, swung)).every((v) => v === 'right')).toBe(true);
  });

  it('core_22.AC23 a triplet is read by its three gaps together: an uneven one in its beat is right, three plain eighths are wrong', () => {
    const triplet = (a: number, b: number, c: number) => sortRhythm(run([[2, 2], [2, 2], [T, a], [T, b], [T, c], [1, 1], [2, 2]])).slice(2, 5);
    expect(triplet(0.42, 0.27, 0.31)).toEqual(['right', 'right', 'right']);
    expect(triplet(0.5, 0.5, 0.5)).toEqual(['wrong', 'wrong', 'wrong']);
  });

  it('core_22.AC23 neither the tempo nor a pace that drifts by half counts', () => {
    const written = [1, 1, 2, 1.5, 0.5, 2, 1, 1, 2, 1.5, 0.5, 2];
    expect(sortRhythm(run(written.map((w, i) => [w, w * 3 * (1 + i / (2 * written.length))]))).every((v) => v === 'right')).toBe(true);
  });

  it('core_22.AC23 a run decides a figure over its places: one that wobbles is carried, one that sounds like its rival is not', () => {
    const places = (last: number) => sortRhythm(run([[2, 2], [2, 2], ...[1.5, 1.5, 1.5, last].flatMap((long) => [[1.5, long], [0.5, 2 - long], [2, 2]] as const)]));
    expect(places(1.25)[11]).toBe('right');
    expect(places(1)[11]).toBe('unsure');
    expect(places(1)[2]).toBe('right');
  });

  it('core_22.AC23 a stop is wrong where it is and does not make its neighbours wrong; a half held for a quarter is wrong', () => {
    const stop = sortRhythm(run([[2, 2], [1, 1], [1, 1], [2, 2 * 2 ** RHYTHM_SORT.mistake], [2, 2], [1, 1], [1, 1], [2, 2]]));
    // the first half has only a right pair and the stop to be read against, one word against the other: no answer
    expect(stop).toEqual([null, 'right', 'right', 'wrong', 'right', 'right', 'right', 'right']);
    expect(sortRhythm(run([[1, 1], [1, 1], [2, 1], [1, 1], [1, 1], [2, 1]]))[2]).toBe('wrong');
  });

  it('core_22.AC23 a gap with a wrong key beside it gives no answer and parts its figure; in 6/8 a quarter and an eighth are a pair', () => {
    expect(sortRhythm(run([[2, 2], [1.5, null], [0.5, 0.5], [2, 2]]))).toEqual(['right', null, 'right', 'right']);
    const six = (long: number) => sortRhythm(run([[1.5, 1.5], [1.5, 1.5], [1, long], [0.5, 1.5 - long], [1.5, 1.5]], 720, 1440)).slice(2, 4);
    expect(six(1)).toEqual(['right', 'right']);
    expect(six(0.75)).toEqual(['wrong', 'wrong']);
  });
});
