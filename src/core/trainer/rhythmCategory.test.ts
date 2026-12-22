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

  it('core_22.AC23 a run decides a figure over its places: one that wobbles is carried, one that says the opposite gives no answer, one at its rival is wrong', () => {
    const places = (last: number) => sortRhythm(run([[2, 2], [2, 2], ...[1.5, 1.5, 1.5, last].flatMap((long) => [[1.5, long], [0.5, 2 - long], [2, 2]] as const)]));
    expect(places(1.25)[11]).toBe('right');
    expect(places(1.1)[11]).toBe('unsure');
    expect(places(1)[11]).toBe('wrong');
    expect(places(1)[2]).toBe('right');
  });

  it('core_22.AC23 a stop is wrong where it is and does not make its neighbours wrong; a half held for a quarter is wrong', () => {
    const stop = sortRhythm(run([[2, 2], [1, 1], [1, 1], [2, 2 * 2 ** RHYTHM_SORT.mistake], [2, 2], [1, 1], [1, 1], [2, 2]]));
    expect(stop).toEqual(['right', 'right', 'right', 'wrong', 'right', 'right', 'right', 'right']);
    expect(sortRhythm(run([[1, 1], [1, 1], [2, 1], [1, 1], [1, 1], [2, 1]]))[2]).toBe('wrong');
  });

  it('core_22.AC23 a gap with a wrong key beside it gives no answer and parts its figure; in 6/8 a quarter and an eighth are a pair', () => {
    expect(sortRhythm(run([[2, 2], [1.5, null], [0.5, 0.5], [2, 2]]))).toEqual(['right', null, 'right', 'right']);
    const six = (long: number) => sortRhythm(run([[1.5, 1.5], [1.5, 1.5], [1, long], [0.5, 1.5 - long], [1.5, 1.5]], 720, 1440)).slice(2, 4);
    expect(six(1)).toEqual(['right', 'right']);
    expect(six(0.75)).toEqual(['wrong', 'wrong']);
  });

  it('core_22.AC23 after a stop only the figure it stands in is wrong, wherever it falls and however few gaps there are', () => {
    const ones = (n: number) => Array.from({ length: n }, () => [1, 1] as const);
    expect(sortRhythm(run([[1, 1], [1, 4], ...ones(6)]))).toEqual(['wrong', 'wrong', ...Array(6).fill('right')]);
    expect(sortRhythm(run([...ones(4), [2, 8], [1, 1]]))).toEqual([...Array(4).fill('right'), 'wrong', 'right']);
    expect(sortRhythm(run([[1, 1], [1, 4], [2, 2]]))[2]).not.toBe('wrong');
  });

  it('core_22.AC23 three quarters are no figure of three: played long and short in 3/4 and in 4/4 they are not right', () => {
    const waltz = [2, 0.5, 0.5, 2, 0.5, 0.5].map((p) => [1, p] as const);
    expect(sortRhythm(run([...waltz, [3, 3]], QUARTER, 3 * QUARTER)).filter((_, i) => i % 3 < 2 && i < 6)).toEqual(Array(4).fill('wrong'));
    expect(sortRhythm(run([[1, 0.4], [1, 2.2], [1, 0.4], [1, 1]])).slice(0, 3)).not.toContain('right');
  });

  it('core_22.AC23 the three eighths of a 6/8 beat are read against each other: one twice as long as the others is wrong', () => {
    const beat = (a: number, b: number, c: number) => sortRhythm(run([[1.5, 1.5], [0.5, a], [0.5, b], [0.5, c], [1.5, 1.5], [1.5, 1.5]], 720, 1440)).slice(1, 4);
    expect(beat(0.55, 0.46, 0.49)).toEqual(['right', 'right', 'right']);
    expect(beat(0.8, 0.35, 0.35)).toEqual(['wrong', 'wrong', 'wrong']);
  });

  it('core_22.AC23 two pairs uneven in opposite ways do not make each other right; a dotted half held for a half is wrong', () => {
    const played = [0.65, 0.35, 1, 1, 1, 0.35, 0.65, 1, 1, 1];
    const verdicts = sortRhythm(run(played.map((p, i) => [[0, 1, 5, 6].includes(i) ? 0.5 : 1, p] as const)));
    for (const i of [0, 1, 5, 6]) expect(verdicts[i]).not.toBe('right');
    expect(sortRhythm(run([[3, 3], [2, 2], [1, 1], [3, 2], [2, 2], [1, 1]], QUARTER, 3 * QUARTER))[3]).not.toBe('right');
    expect(sortRhythm(run([[2, 2], [1, 1], [3, 2], [2, 2], [1, 1], [3, 2]], QUARTER, 3 * QUARTER))[2]).toBe('wrong');
  });

  it('core_22.AC23 a dotted quarter and its eighth played as a quarter and an eighth are wrong, at one place and at all', () => {
    const bars = (longs: readonly number[]) => sortRhythm(run([[2, 2], [2, 2], ...longs.flatMap((long) => [[1.5, long], [0.5, 0.5], [2, 2]] as const)]));
    const dotted = (verdicts: readonly unknown[]) => verdicts.filter((_, i) => i >= 2 && (i - 2) % 3 < 2);
    expect(dotted(bars([1]))).toEqual(['wrong', 'wrong']);
    expect(dotted(bars([1, 1, 1]))).toEqual(Array(6).fill('wrong'));
    expect(dotted(bars([1.5, 1.4, 1.5]))).toEqual(Array(6).fill('right'));
    expect(sortRhythm(run([[2, 2], [2, 2], [3, 2], [1, 1], [2, 2], [2, 2]])).slice(2, 4)).toEqual(['wrong', 'wrong']);
  });

  it('core_22.AC23 a triplet is read against the plain notes: played as plain quarters it is not right, even where most notes are triplets', () => {
    const plain = (written: readonly number[]) => sortRhythm(run(written.map((w) => [w, 1] as const))).filter((_, i) => written[i] !== 1);
    const Q = 2 * T;
    expect(plain([1, 1, Q, Q, Q, 1, 1, Q, Q, Q])).not.toContain('right');
    expect(plain([Q, Q, Q, Q, Q, Q, 1, 1, Q, Q, Q])).not.toContain('right');
  });

  it('core_22.AC23 a lone quarter among triplets, held too long or hurried, makes none of them wrong', () => {
    const three = [[T, T], [T, T], [T, T]] as const;
    const threes = (n: number) => Array.from({ length: n }, () => three).flat();
    for (const held of [0.5, 0.75, 1.5, 2, 3, 4]) {
      const sorted = sortRhythm(run([...threes(6), [1, held], ...threes(6)]));
      const triplets = sorted.filter((_, i) => i !== 18);
      expect(triplets, `held ${held}`).not.toContain('wrong');
      // the groups the quarter is too far from to be asked about stay right; the four on each side of it may give no answer
      const far = [...sorted.slice(0, 6), ...sorted.slice(-6)];
      expect(far, `held ${held}`).toEqual(Array(12).fill('right'));
      if (held >= 2 || held <= 0.5) expect(sorted[18]).toBe('wrong');
    }
  });
});
