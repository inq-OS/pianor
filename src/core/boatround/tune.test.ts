import { describe, expect, it } from 'vitest';
import { Random } from '../random';
import { makeTune, OCTAVE, PHRASE_EIGHTHS, PHRASES, rubs, type Phrase, type TuneRequest } from './tune';

const asks: TuneRequest[] = [{ low: 0, high: 5, eighths: false }, { low: 0, high: 7, eighths: false }, { low: 0, high: 7, eighths: true }, { low: 0, high: 9, eighths: true }];
const made = asks.flatMap((ask) => [0, 1].map((seed) => ({ ask, seed, tune: makeTune(ask, Random.derive('round', seed)) })));
const sounds = (p: Phrase) => p.steps.flatMap((s, i) => Array.from({ length: p.lengths[i]! }, () => s));

describe('a tune that is good with itself (ft_1_86.AC1)', () => {
  it('has four phrases of two bars, in its keys, eighths only for who reads them, and ends on C', () => {
    for (const { ask, tune } of made) {
      expect(tune.phrases).toHaveLength(PHRASES);
      for (const p of tune.phrases) {
        expect(p.lengths.reduce((a, b) => a + b, 0)).toBe(PHRASE_EIGHTHS);
        expect(p.steps).toHaveLength(p.lengths.length);
        expect(Math.min(...p.steps)).toBeGreaterThanOrEqual(ask.low);
        expect(Math.max(...p.steps)).toBeLessThanOrEqual(ask.high);
        if (!ask.eighths) expect(p.lengths).not.toContain(1);
      }
      expect(tune.phrases.at(-1)!.steps.at(-1)! % 7).toBe(0);
    }
  });

  it('never rubs on a strong beat with itself one phrase behind and an octave lower, however often it goes round', () => {
    for (const { tune } of made) tune.phrases.forEach((p, i) => {
      const upper = sounds(p), lower = sounds(tune.phrases[(i + PHRASES - 1) % PHRASES]!);
      for (let at = 0; at < PHRASE_EIGHTHS; at += 4) expect(rubs(upper[at]!, lower[at]! - OCTAVE)).toBe(false);
    });
  });

  it('is the same for one seed and another for another', () => {
    expect(makeTune(asks[2]!, Random.derive('round', 0))).toEqual(made[4]!.tune);
    expect(made[4]!.tune).not.toEqual(made[5]!.tune);
  });
});
