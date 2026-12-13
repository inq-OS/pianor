// Covers ft_Y_04.AC68. The places and lengths are Audiveris's own readings of Gurlitt Op. 82 where a number is named, else synthetic.
import { describe, expect, it } from 'vitest';
import { placeBar, type BarSign, type BarStaff } from './barPlacer';

const Q = 480;
const sign = (x: number, quarters: number, more: Partial<BarSign> = {}): BarSign => ({ x, base: quarters * Q, dotted: false, rest: false, timed: false, ...more });
const eighths = (xs: number[]): BarSign[] => xs.map((x, i) => sign(x, 0.5, { beam: Math.floor(i / 3) }));
const starts = (staves: BarStaff[], full: number, width?: number) => placeBar(staves, full * Q, Q, width)?.spans.map((s) => s.map((x) => x.start / Q));
const fixed = (signs: BarSign[]): BarStaff => {
  let at = 0;
  return { signs, fixed: signs.map((s) => ({ start: at, end: (at += s.base) })) };
};

describe('a bar timed again from where its signs stand (ft_Y_04.AC68)', () => {
  it('a run the reader split in two voices laid over each other is laid end to end (No. 27 bar 3)', () => {
    expect(starts([{ signs: [sign(17, 1), sign(40, 1), sign(68, 1), sign(92, 1)] }, fixed([sign(16, 4)])], 4, 126)).toEqual([[0, 1, 2, 3], [0]]);
  });

  it('a lost dot is put back where the next note stands over the other staff, and named as a guess (No. 43 bar 3)', () => {
    const placed = placeBar([{ signs: [sign(16, 1), ...eighths([102, 131, 157])] }, { signs: eighths([18, 46, 74, 103, 130, 158]) }], 3 * Q, Q, 195)!;
    expect(placed.spans[0]!.map((s) => [s.start / Q, s.end / Q])).toEqual([[0, 1.5], [1.5, 2], [2, 2.5], [2.5, 3]]);
    expect(placed.guessed).toBe(true);
  });

  it('figures of three that overfill the bar beside the other hand are triplets (Czerny Op. 599 No. 62 bar 14)', () => {
    const run = [16, 32, 48, 64, 80, 97, 113, 129, 145].map((x, i) => sign(x, 0.25, { beam: Math.floor(i / 3) }));
    const placed = placeBar([fixed([sign(16, 0.5), sign(64, 0.5), sign(113, 0.5)]), { signs: run }], 1.5 * Q, Q, 170)!;
    expect(placed.spans[1]!.map((s) => s.start)).toEqual([0, 80, 160, 240, 320, 400, 480, 560, 640]);
    expect(placed.guessed).toBe(false);
  });

  it('a lost rest leaves a hole, so the number is still held', () => {
    // a half note's head is not a quarter's, so the quarter keeps its length and the hole is a rest's
    const placed = placeBar([{ signs: [sign(21, 1), sign(88, 1)] }, fixed([sign(21, 1), sign(56, 1, { rest: true }), sign(88, 1)])], 3 * Q, Q, 128)!;
    expect(placed.spans[0]!.map((s) => [s.start / Q, s.end / Q])).toEqual([[0, 1], [2, 3]]);
    expect(placed.guessed).toBe(false);
  });

  it('a dense bar that does not fit is given up at once, not searched for minutes', () => {
    const run = (n: number, step: number, from: number): BarSign[] => Array.from({ length: n }, (_, i) => sign(from + i * step, 0.125, { beam: Math.floor(i / 8) }));
    const begun = performance.now();
    // 31 thirty-seconds in each hand, one lost; and 32 that overfill the bar beside them
    expect(starts([{ signs: run(31, 10, 16) }, { signs: run(31, 10, 20) }], 4, 340)).toBeUndefined();
    expect(starts([{ signs: run(32, 10, 16) }, { signs: run(31, 10, 16) }], 3, 340)).toBeUndefined();
    expect(performance.now() - begun).toBeLessThan(2000);
  });

  it('no answer, or two as good with other starts, leaves the bar as read', () => {
    expect(starts([{ signs: [sign(16, 4), sign(80, 4)] }], 4)).toBeUndefined();
    // two quarters in 3/4 with nothing beside them: the lost rest may stand anywhere
    expect(starts([{ signs: [sign(16, 1), sign(50, 1)] }], 3)).toBeUndefined();
    // notes above each other cannot sound apart
    expect(starts([fixed([sign(16, 1), sign(60, 1)]), fixed([sign(16, 0.5), sign(60, 1.5)])], 2)).toBeUndefined();
  });
});
