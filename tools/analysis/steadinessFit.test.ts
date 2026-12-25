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
import { fitSteadiness, fitSteady, readerOf, steadyReport, steadyRuns, steadyWorth, withSteadiness, wrongShare, type SteadyResult } from './steadinessFit';

const numbers = loadLearnerNumbers(numbersJson);
const PIECE = 'burgmuller-op100-02-arabesque';

/** The Pulse runs a backup would keep of a learner with these hands. */
function runsOf(theory: LearnerTheory, hands: readonly string[], seed = 1, pieceId = PIECE) {
  const chart = pieceChart(pieceId)!, student = new PieceStudent(chart, { pieceId, numbers: withLearnerNumbers(numbers, hands), theory, seed, firstSight: 0.8 });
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
  /**
   * One piece says it roughly: the mean of the fits that settled, of the learners `seeds` with these hands. From one piece about
   * three fits in four settle, so which seeds do moves with every change to what Learn asks for.
   */
  const read = (theory: LearnerTheory, spread: number, think: number, { piece = PIECE, seeds = [1, 2, 3] } = {}) => {
    const fits = seeds.flatMap((seed) => {
      const { tests, things, wrong } = runsOf(theory, [`spreadMsKnown=${spread}`, `thinkShareKnown=${think}`], seed, piece);
      const { fit, settled } = fitSteadiness(readerOf(theory, numbers, wrong), steadyRuns({ [piece]: tests }, things, pieceChart));
      return settled ? [fit] : [];
    });
    expect(fits.length).toBeGreaterThan(0);
    return { spreadMs: fits.reduce((all, f) => all + f.spreadMs, 0) / fits.length, think: fits.reduce((all, f) => all + f.think, 0) / fits.length };
  };

  // one in ten steps against one in two hundred: how often is rough from one piece, that they do is not
  it.each([
    { hand: 'a steady hand', share: 0.005, least: 0, most: 0.02 },
    { hand: 'one that stops to think', share: 0.1, least: 0.03, most: 1 },
  ])('ft_1_71.AC11 tells $hand from the other', ({ share, least, most }) => {
    const { spreadMs, think } = read('fading', 25, share);
    expect(spreadMs).toBeLessThan(45);
    expect(think).toBeGreaterThanOrEqual(least);
    expect(think).toBeLessThan(most);
  });

  it.each(['fading', 'two-store'] as const)('ft_1_71.AC11 %s: finds a shaky hand', (theory) => {
    // a long piece, whose many bars tell a wide scatter best
    expect(read(theory, 120, 0.03, { piece: 'burgmuller-op100-01-la-candeur' }).spreadMs).toBeGreaterThan(90);
  });

  it('ft_1_71.AC11 hands unlike the file take its place in the numbers, and a learner plays by them', () => {
    // the first learner whose fit is worth using: from one piece not every one is
    const fits = [4, 3, 8, 9].reduce<ReturnType<typeof fitSteady>>((found, seed) => {
      if (found && steadyWorth(found.fading)) return found;
      const { tests, things, wrong } = runsOf('fading', ['spreadMsKnown=25', 'thinkShareKnown=0.005'], seed);
      return fitSteady(numbers, steadyRuns({ [PIECE]: tests }, things, pieceChart), wrong);
    }, null);
    const own = withSteadiness(numbers, fits);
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

  it('ft_1_71.AC11 a fit that runs off to a senseless scatter does not settle', () => {
    const bach = 'bach-prelude-in-c-bwv846';
    const fitOf = (spread: number) => {
      const { tests, things, wrong } = runsOf('fading', [`spreadMsKnown=${spread}`], 6, bach);
      return fitSteadiness(readerOf('fading', numbers, wrong), steadyRuns({ [bach]: tests }, things, pieceChart));
    };
    // on even sixteenths a scatter of 200 ms is read like any wider one, so it stops at the most it can be; one of 120 ms is found
    // (one learner typically reads some 13 ms off; the mean of twelve was 125)
    const wide = fitOf(200), shaky = fitOf(120);
    expect([Math.round(wide.fit.spreadMs), wide.settled]).toEqual([150, false]);
    expect(Math.abs(shaky.fit.spreadMs - 120)).toBeLessThan(15);
    expect(shaky.settled).toBe(true);
  });

  it('ft_1_71.AC11 nor does one whose hands would grow steady at a run', () => {
    // a wide scatter was read as one that shrinks at many times the planted rate, and a trial with it took far too few days
    const { tests, things, wrong } = runsOf('fading', ['spreadMsKnown=150'], 7);
    const { fit, settled } = fitSteadiness(readerOf('fading', numbers, wrong), steadyRuns({ [PIECE]: tests }, things, pieceChart));
    // the rate ran to its end; the scatter did not, so it is the rate that is refused
    expect(fit.rate).toBeCloseTo(5);
    expect(fit.spreadMs).toBeLessThan(145);
    expect(settled).toBe(false);
  });

  it('ft_1_71.AC11 too few runs, a fit no better than the file, and runs of a piece or step that is no more change nothing', () => {
    const { tests, things } = runsOf('fading', [], 1), runs = steadyRuns({ [PIECE]: tests }, things, pieceChart);
    expect(fitSteady(numbers, runs.slice(0, 20), 0.03)).toBeNull();
    expect(steadyReport(numbers, null)[0]).toMatch(/too little play/);
    expect(withSteadiness(numbers, null)).toBe(numbers);
    const result: SteadyResult = { fit: { spreadMs: 25, think: 0.01, rate: 1 }, settled: true, runs: 60, ahead: 1 };
    const all = (r: SteadyResult) => ({ fading: r, 'two-store': r, 'known-or-not': r });
    expect(withSteadiness(numbers, all(result))).toBe(numbers);
    expect(withSteadiness(numbers, all({ ...result, ahead: 2, settled: false }))).toBe(numbers);
    // fewer stops than the file's are not told from none, more are
    const thinks = (think: number) => withSteadiness(numbers, all({ ...result, fit: { ...result.fit, think }, ahead: 2 })).memories.fingers.fading;
    expect(thinks(0.01).spreadMsKnown?.value).toBe(25);
    expect(thinks(0.01).thinkShareKnown).toBeUndefined();
    expect(thinks(0.09).thinkShareKnown?.value).toBe(0.09);
    expect(steadyRuns({ gone: tests }, things, () => null)).toEqual([]);
    expect(steadyRuns({ [PIECE]: tests.map((test) => ({ ...test, bars: [...test.bars, 5] })) }, things, pieceChart)).toEqual([]);
  });
});
