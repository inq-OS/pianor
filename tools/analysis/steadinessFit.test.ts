// The fit of steady hands to a player's Pulse runs (ft_1_71.AC11): hands planted in a simulated learner who goes through Learn's
// own Notes and Pulse stages are found again from what a backup keeps. All play here is made up (`synthetic`).
import { describe, expect, it } from 'vitest';
import numbersJson from '../../content/dev/learners.json';
import { Learner, loadLearnerNumbers, withLearnerNumbers, type LearnerTheory } from '../../src/core/autoplay/learner';
import { PieceStudent } from '../../src/core/autoplay/pieceStudent';
import { playNotes } from '../../src/core/autoplay/pieceTrial';
import { playPulse } from '../../src/core/autoplay/stageTrial';
import { pieceChart } from './labelledSet';
import { barsOf } from './learnerFit';
import { fitSteadiness, fitSteady, steadyReport, steadyRuns, withSteadiness, wrongShare, type SteadyResult } from './steadinessFit';

const numbers = loadLearnerNumbers(numbersJson);
const PIECE = 'burgmuller-op100-02-arabesque';

/** The Pulse runs a backup would keep of a learner with these hands. */
function runsOf(theory: LearnerTheory, hands: readonly string[], seed = 1) {
  const chart = pieceChart(PIECE)!, student = new PieceStudent(chart, { pieceId: PIECE, numbers: withLearnerNumbers(numbers, hands), theory, seed, firstSight: 0.8 });
  const notes = playNotes(chart, student, 'every', 40), { progress } = playPulse(chart, student, notes.progress, 'whole', notes.lastDay + 1, 20);
  // as if a student had played them
  const bars = student.log.map((bar) => {
    const own = { ...bar };
    delete own.auto;
    return own;
  });
  return { tests: progress.tests!, things: barsOf({ log: { bars }, dayOf: (iso) => iso.slice(0, 10) }), wrong: wrongShare(bars) };
}

describe('steady hands fitted to play (ft_1_71.AC11)', () => {
  it.each(['fading', 'two-store'] as const)('ft_1_71.AC11 %s: tells a shaky hand, and one that stops to think, from the notes a run keeps', (theory) => {
    const [steady, shaky, thinks] = [[25, 0.005], [120, 0.03], [25, 0.1]].map(([spread, think]) => {
      // one piece says it roughly: the mean of three learners
      const fits = [1, 2, 3].map((seed) => {
        const { tests, things, wrong } = runsOf(theory, [`spreadMsKnown=${spread}`, `thinkShareKnown=${think}`], seed);
        return fitSteadiness(theory, numbers, steadyRuns({ [PIECE]: tests }, things, pieceChart), wrong);
      });
      return { spreadMs: fits.reduce((all, f) => all + f.spreadMs, 0) / 3, think: fits.reduce((all, f) => all + f.think, 0) / 3 };
    });
    expect(steady!.spreadMs).toBeLessThan(45);
    expect(shaky!.spreadMs).toBeGreaterThan(90);
    expect(shaky!.spreadMs).toBeLessThan(170);
    expect(thinks!.spreadMs).toBeLessThan(45);
    // one in ten steps against one in two hundred: how often is rough from one piece, that they do is not
    expect(thinks!.think).toBeGreaterThan(0.03);
    expect(steady!.think).toBeLessThan(0.02);
  });

  it('ft_1_71.AC11 hands unlike the file take its place in the numbers, and a learner plays by them', () => {
    const { tests, things, wrong } = runsOf('fading', ['spreadMsKnown=25', 'thinkShareKnown=0.005'], 3);
    const fits = fitSteady(numbers, steadyRuns({ [PIECE]: tests }, things, pieceChart), wrong), own = withSteadiness(numbers, fits);
    expect(loadLearnerNumbers(JSON.parse(JSON.stringify(own)))).toEqual(own);
    expect(own.numbers).toEqual(numbers.numbers);
    expect(own.memories.fingers.fading.spreadMsKnown).toMatchObject({ value: fits!.fading.fit.spreadMs, from: 'fitted' });
    const hands = (n: typeof numbers) => {
      const learner = new Learner(n, { theory: 'fading', seed: 1, skill: 'fingers' });
      for (let i = 0; i < 3000; i++) learner.practise(['bar'], 0);
      return learner.player(['bar'], 0);
    };
    expect(hands(own).spreadMs).toBeCloseTo(fits!.fading.fit.spreadMs, 0);
    expect(hands(numbers).spreadMs).toBeCloseTo(60, 0);
  });

  it('ft_1_71.AC11 too few runs, a fit no better than the file, and runs of a piece or step that is no more change nothing', () => {
    const { tests, things } = runsOf('fading', [], 1), runs = steadyRuns({ [PIECE]: tests }, things, pieceChart);
    expect(fitSteady(numbers, runs.slice(0, 20), 0.03)).toBeNull();
    expect(steadyReport(null)[0]).toMatch(/too little play/);
    expect(withSteadiness(numbers, null)).toBe(numbers);
    const result: SteadyResult = { fit: { spreadMs: 25, think: 0.01, rate: 1 }, runs: 60, ahead: 1 };
    expect(withSteadiness(numbers, { fading: result, 'two-store': result, 'known-or-not': result })).toBe(numbers);
    expect(steadyRuns({ gone: tests }, things, () => null)).toEqual([]);
    expect(steadyRuns({ [PIECE]: tests.map((test) => ({ ...test, bars: [...test.bars, 5] })) }, things, pieceChart)).toEqual([]);
  });
});
