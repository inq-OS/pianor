import { describe, expect, it } from 'vitest';
import type { RoundTune, TuneRequest } from '../boatround';
import { Random } from '../random';
import { emberTuneInSteps } from './tune';

function made(ask: TuneRequest, seed: number): RoundTune {
  const steps = emberTuneInSteps(ask, Random.derive('ember tune', seed));
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}
/** The notes of each bar as pitch and length in eighths. */
function barsOf({ phrases }: RoundTune): { step: number; length: number }[][] {
  return phrases.flatMap(({ steps, lengths }) => {
    const bars: { step: number; length: number }[][] = [[], []];
    let at = 0;
    steps.forEach((step, i) => { bars[Math.floor(at / 8)]!.push({ step, length: lengths[i]! }); at += lengths[i]!; });
    expect(at).toBe(16);
    return bars;
  });
}
const asks: TuneRequest[] = [{ low: 0, high: 5, eighths: false }, { low: 0, high: 7, eighths: true }, { low: 0, high: 9, eighths: true }];
const tunes = asks.flatMap((ask) => Array.from({ length: 12 }, (_, seed) => ({ ask, bars: barsOf(made(ask, seed)) })));
const degree = (step: number) => step % 7;
const text = (bar: unknown) => JSON.stringify(bar);

describe('the tune that goes round the fire (ft_1_87.AC9)', () => {
  it('stays on the keys and the note values the student reads', () => {
    for (const { ask, bars } of tunes) for (const { step, length } of bars.flat()) {
      expect(step).toBeGreaterThanOrEqual(ask.low);
      expect(step).toBeLessThanOrEqual(ask.high);
      if (!ask.eighths) expect(length).toBeGreaterThan(1);
    }
  });

  it('brings its beginning back past the half, in its own rhythm', () => {
    for (const { bars } of tunes) expect([4, 6].some((i) => text(bars[i]) === text(bars[0]))).toBe(true);
  });

  it('asks before it answers: the first half never ends at home, the last bar does, by step', () => {
    for (const { bars } of tunes) {
      const [before, last] = bars[7]!.slice(-2);
      expect(degree(bars[3]!.at(-1)!.step)).not.toBe(0);
      expect(degree(last!.step)).toBe(0);
      expect(Math.abs(last!.step - before!.step)).toBe(1);
    }
  });

  it('goes on from a stop on B to C, or steps back', () => {
    const joins = tunes.flatMap(({ bars }) => [1, 3, 5].map((i) => [bars[i]!.at(-1)!.step, bars[i + 1]![0]!.step] as const)).filter(([stop]) => degree(stop) === 6);
    expect(joins.length).toBeGreaterThan(0);
    for (const [stop, next] of joins) expect(Math.abs(next - stop)).toBeLessThanOrEqual(1);
  });

  it('has a last bar worth playing three times over, no note as long as a bar, and a half note to breathe on in bars 2, 4 and 8', () => {
    for (const { bars } of tunes) {
      expect(bars[7]!.length).toBeGreaterThanOrEqual(3);
      expect(Math.max(...bars.flat().map((n) => n.length))).toBeLessThan(8);
      for (const i of [1, 3, 7]) expect(bars[i]!.at(-1)!.length).toBe(4);
    }
  });

  it('has three rhythms, no one of them in more than half the bars, for who reads no eighths too', () => {
    for (const { bars } of tunes) {
      const rhythms = bars.map((bar) => text(bar.map((n) => n.length)));
      expect(new Set(rhythms).size).toBe(3);
      for (const r of rhythms) expect(rhythms.filter((o) => o === r).length).toBeLessThanOrEqual(4);
    }
  });

  it('is another tune each time', () => {
    expect(new Set(tunes.map(({ bars }) => text(bars))).size).toBe(tunes.length);
  });
});
