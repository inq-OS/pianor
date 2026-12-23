import { describe, expect, it } from 'vitest';
import numbersJson from '../../../content/dev/learners.json';
import { learnPlan } from '../learn/plan';
import { compilePiece } from '../piece/compile';
import { HABITS, habitsNamed, playsOn, type Habits } from './habits';
import { loadLearnerNumbers } from './learner';
import { learnPiece, playDays, type PieceJourneyOptions } from './pieceTrial';

const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const piece = compilePiece({ abc: 'X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\nC D E F|G F E D|C E D F|E D C2|G F E D|C D E F|E G F D|C4|]\n', meta }).chart!;
const numbers = loadLearnerNumbers(numbersJson);
const learn = (habits: Habits, more: Partial<PieceJourneyOptions> = {}) => learnPiece(piece, { pieceId: 'p', numbers, theory: 'fading', seed: 1, gate: 'long', days: 40, firstSight: 0.6, habits, ...more });
const daysPlayed = (log: ReturnType<typeof learn>['log']) => new Set(log.map((bar) => bar.at.slice(0, 10))).size;

describe('the habits of simulated learners (ft_1_71)', () => {
  it('ft_1_71.AC12 one who skips days plays about their share of them, the same for the same seed, and is later with the piece', () => {
    const days = Array.from({ length: 1000 }, (_, day) => playsOn(HABITS.skipper, 3, day));
    expect(days[0]).toBe(true);
    expect(days.filter(Boolean).length / 1000).toBeCloseTo(HABITS.skipper.playShare, 1);
    const every = learn({ stepsADay: 200 }, { days: 200 }), skips = learn({ stepsADay: 200, playShare: 0.4 }, { days: 200 });
    expect(skips.learnedOn).toBeGreaterThan(every.learnedOn!);
    // the log ends with one play of the whole piece on the day after
    expect(daysPlayed(skips.log) - 1).toBeLessThan(skips.learnedOn!);
    expect(learn({ stepsADay: 200, playShare: 0.4 }, { days: 200 })).toEqual(skips);
  });

  it('ft_1_71.AC12 one who tires needs more runs, and none more before the tired part of a day', () => {
    const runs = (habits: Habits) => [1, 2, 3, 4, 5, 6].reduce((sum, seed) => sum + learn(habits, { seed }).runs, 0);
    expect(runs({ tiredAfter: 1, tiredSlips: 0.1 })).toBeGreaterThan(1.1 * runs({}));
    expect(runs({ tiredAfter: 600, tiredSlips: 0.1 })).toBe(runs({}));
  });

  it('ft_1_71.AC12 one who gives up leaves the day at the step that will not come, and the piece after days of it', () => {
    const never = piece.bars.map((_, bar) => (bar === 2 ? 1 : 0));
    const left = learn({ leavesAfter: 5, givesUpAfter: 3 }, { harder: never, noteLoop: false });
    expect(left.learnedOn).toBeNull();
    // the days it took to get there, three at the step, one play of the whole piece after
    expect(daysPlayed(left.log)).toBeLessThanOrEqual(6);
    const step = learnPlan(piece).findIndex((s) => s.lastBar === 2);
    expect(left.runsAt[step]).toBeGreaterThanOrEqual(3 * 6);
    expect(left.runsAt.slice(step + 1).every((runs) => runs === 0)).toBe(true);
    // a good day in between: nothing is given up by who only leaves
    expect(learn({ leavesAfter: 5 }, { harder: never, noteLoop: false, days: 12 }).runsAt[step]).toBeGreaterThan(left.runsAt[step]!);
  });

  it('ft_1_71.AC12 a day is left only at a step not passed, and its last run counts as played', () => {
    const quits = { seed: 1, habits: { leavesAfter: 2, givesUpAfter: 3 } };
    /** Steps of ten notes, each passed on its `needs`th run. */
    const stage = (steps: number, needs: number) => {
      let step = 0, tries = 0;
      return { sitDown: () => {}, won: () => step === steps, run: () => {
        const at = step, passed = ++tries === needs;
        if (passed) [step, tries] = [step + 1, 0];
        return { reached: 10, step: at, passed };
      } };
    };
    expect(playDays(5, 0, 30, quits, stage(5, 3))).toMatchObject({ wonOn: 1, runs: 15 });
    expect(playDays(1, 0, 30, quits, stage(1, Infinity))).toMatchObject({ wonOn: null, runs: 9, played: 90, lastDay: 2 });
  });

  it('ft_1_71.AC12 habits are read by name or by number, a wrong one is refused', () => {
    expect(habitsNamed('quitter,leavesAfter=6,playShare=0.5')).toEqual({ leavesAfter: 6, givesUpAfter: 3, playShare: 0.5 });
    for (const bad of ['', 'lazy', 'playShare=2', 'playShare=', 'leavesAfter=2.5', 'toString']) expect(() => habitsNamed(bad)).toThrow('a habit is');
  });
});
