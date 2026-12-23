// Covers ft_0_10.AC16: each part of a piece secured in Learn pays once.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { afterRun, DEFAULT_LEARN_SETTINGS, learnProgressSchema, relearn, START_PROGRESS, startOver, type LearnProgress } from '../learn/progress';
import { learnPlan, type LearnHands } from '../learn/plan';
import { LEARN_REWARD, learnedPart } from './learnPay';
import { payPoints } from './payRuler';

const DAY = '1998-11-22';
/** Eight bars of quarters: two parts of four, the second with half as many notes. */
const piece = chartWith(Array.from({ length: 8 }, (_, bar) => Array.from({ length: bar < 4 ? 4 : 2 }, (_, i) => ({ tick: bar * 1920 + i * 480, dur: 480, midi: 60 + ((bar + i) % 5) }))).flat());
const plan = learnPlan(piece);

/** Every run to the end of the plan perfect, at `bpm`: what each paid, by the kind of its step. */
function learn(from: LearnProgress, bpm?: number): { paid: { kind: string; firstBar: number; xp: number }[]; progress: LearnProgress } {
  let progress = from;
  const paid = [];
  while (progress.step < plan.length) {
    const step = plan[progress.step]!, out = learnedPart(piece, plan, progress, afterRun(plan, progress, 'perfect', DAY, bpm), bpm);
    if (out.xp > 0) paid.push({ kind: step.kind, firstBar: step.firstBar, xp: out.xp });
    progress = out.progress;
  }
  return { paid, progress };
}
const sum = (paid: readonly { xp: number }[]) => paid.reduce((total, { xp }) => total + xp, 0);

describe('learning a piece pays on the way (ft_0_10.AC16)', () => {
  it('ft_0_10.AC16 each part pays when its confirmation play counts, by its share of the notes, together ten clean plays of the piece', () => {
    const { paid } = learn(START_PROGRESS);
    expect(paid.map(({ kind, firstBar }) => [kind, firstBar])).toEqual([['confirm', 0], ['confirm', 4]]);
    expect(paid[0]!.xp).toBeCloseTo(2 * paid[1]!.xp);
    expect(sum(paid)).toBeCloseTo(LEARN_REWARD.plays * payPoints(piece));
  });

  it('ft_0_10.AC16 a part pays once: started over or learned again, the piece pays nothing more, and the save keeps it', () => {
    const { progress } = learn(START_PROGRESS);
    expect(progress.paid).toEqual([0, 4]);
    expect(learnProgressSchema.parse(progress).paid).toEqual([0, 4]);
    expect(learn(startOver(progress, DEFAULT_LEARN_SETTINGS, DAY)).paid).toEqual([]);
    expect(learn(relearn(progress, 'gold', DEFAULT_LEARN_SETTINGS, DAY)).paid).toEqual([]);
  });

  it('ft_0_10.AC16 learned hands apart, a part pays when both hands play it, not for one hand alone', () => {
    const notes = Array.from({ length: 8 }, (_, bar) => [{ tick: bar * 1920, dur: 1920, midi: 64, track: 'rh' }, { tick: bar * 1920, dur: 1920, midi: 48, track: 'lh' }]).flat();
    const twoHands = chartWith(notes);
    const paidIn = (hands: LearnHands) => {
      const steps = learnPlan(twoHands, 1, hands), paid: [number, string | undefined][] = [];
      // one hand alone begins again after its last step, so the runs are bounded
      for (let progress = START_PROGRESS, run = 0; progress.step < steps.length && run < 100; run++) {
        const step = steps[progress.step]!, out = learnedPart(twoHands, steps, progress, afterRun(steps, progress, 'perfect', DAY));
        if (out.xp > 0) paid.push([step.firstBar, step.hand]);
        progress = out.progress;
      }
      return paid;
    };
    for (const hands of ['together', 'bar', 'line', 'piece'] as const) expect(paidIn(hands)).toEqual([[0, undefined], [4, undefined]]);
    expect(paidIn('RH')).toEqual([]);
  });

  it('ft_0_10.AC16 a piece learned before parts were paid pays nothing when learned again', () => {
    const { progress } = learn(START_PROGRESS);
    const old = { ...progress };
    delete old.paid;
    expect(learn(relearn(old, 'gold', DEFAULT_LEARN_SETTINGS, DAY)).paid).toEqual([]);
  });

  it('ft_0_10.AC16 a part learned slower pays by that pace, never more for playing faster than written', () => {
    const written = piece.tempoMap[0]!.bpm;
    const at = (share: number) => sum(learn(START_PROGRESS, written * share).paid);
    expect(at(0.4)).toBeLessThanOrEqual(at(1));
    expect(at(0.4)).toBeGreaterThan(0);
    expect(at(2)).toBeCloseTo(at(1));
  });

  it('a run that does not count, and a check of the day before, pay nothing', () => {
    const at = plan.findIndex((step) => step.kind === 'confirm'), before = { ...START_PROGRESS, step: at, medals: plan.slice(0, at).map(() => 'gold' as const) };
    expect(learnedPart(piece, plan, before, afterRun(plan, before, 'unsteady', DAY)).xp).toBe(0);
    const recall = { ...before, recall: true };
    expect(learnedPart(piece, plan, recall, afterRun(plan, recall, 'perfect', DAY)).xp).toBe(0);
    expect(learnedPart(piece, plan, before, afterRun(plan, before, 'perfect', DAY)).xp).toBeGreaterThan(0);
  });
});
