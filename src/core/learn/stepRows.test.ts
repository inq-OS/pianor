// Covers ft_1_64.AC14.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { learnPlan } from './plan';
import { afterRun, DEFAULT_LEARN_SETTINGS, learnProgressSchema, sitDown, START_PROGRESS, startOver, type LearnProgress, type RunOutcome } from './progress';
import { afterPulseRun, MAX_PULSE_TESTS, pulsePlan, START_PULSE, type PulseProgress, type PulseRun } from './pulse';
import { hardestSteps, learnRows, pulseRows, STUCK_RULES, stuckNow, toldSteps, type StepRow } from './stepRows';

const piece = chartWith(Array.from({ length: 32 }, (_, i) => ({ tick: i * 480, dur: 480, midi: 60 + (i % 4) })));
const plan = learnPlan(piece);
const DAY = '1998-11-22', NEXT = '1998-11-23';
const times = <T>(n: number, value: T) => Array.from({ length: n }, () => value);
const play = (from: LearnProgress, runs: readonly RunOutcome[], day = DAY) => runs.reduce((p, r) => afterRun(plan, p, r, day, 60), from);
const row = (over: Partial<StepRow>): StepRow => ({ kind: 'grow', first: 0, last: 0, most: 1, now: 0, day: DAY, ...over });

describe('the runs in a row that did not count at a step of Notes (ft_1_64 rule 18)', () => {
  it('ft_1_64.AC14 counts them per step, whatever kept a run from counting, and closes the row when one counts', () => {
    const missed = play(START_PROGRESS, ['perfect', 'stopped', 'hinted', 'stopped']);
    expect(missed.rows).toEqual([row({ last: 1, most: 3, now: 3 })]);
    const passed = play(missed, ['perfect', 'stopped']);
    expect(passed.rows).toEqual([row({ last: 1, most: 3 }), row({ last: 2, now: 1 })]);
    expect(learnProgressSchema.parse(passed)).toEqual(passed);
    expect(play(START_PROGRESS, ['perfect', 'perfect'])).not.toHaveProperty('rows');
  });

  it('ft_1_64.AC14 a counted play between two misses of the whole piece ends the row, though both lower its medal', () => {
    const whole = play(START_PROGRESS, times(plan.length - 1, 'perfect'));
    const p = play(whole, ['hinted', 'hinted', 'perfect', 'hinted']);
    expect(p.misses).toBe(3);
    expect(p.rows).toEqual([row({ kind: 'whole', last: 7, most: 2, now: 1 })]);
  });

  it('ft_1_64.AC14 a row goes on the next day, and the missed recall check before it is a row of the bars it plays', () => {
    const left = play(START_PROGRESS, ['perfect', ...times(4, 'stopped' as const)]);
    const recall = play(sitDown(plan, left, NEXT), ['stopped', 'stopped'], NEXT);
    expect(recall.rows).toEqual([row({ last: 1, most: 4, now: 4 }), row({ last: 0, most: 2, now: 2, day: NEXT })]);
    expect(play(recall, ['perfect', 'stopped'], NEXT).rows).toEqual([row({ last: 0, most: 2, day: NEXT }), row({ last: 1, most: 5, now: 5, day: NEXT })]);
  });

  it('ft_1_64.AC14 a piece begun before the rows were kept starts with the misses of its step, when they were in a row', () => {
    const old = { ...START_PROGRESS, step: 1, medals: ['gold' as const], misses: 6, unsteady: 1, lastDay: DAY };
    expect(play(old, ['stopped']).rows).toEqual([row({ last: 1, most: 8, now: 8 })]);
    expect(play({ ...old, step: plan.length - 1, wholeStreak: 1 }, ['stopped']).rows).toEqual([row({ kind: 'whole', last: 7, now: 1 })]);
  });

  it('ft_1_64.AC14 learning started over keeps what was played and is stuck nowhere', () => {
    const stuck = play(START_PROGRESS, times(STUCK_RULES.runs, 'stopped' as const));
    expect(stuckNow(stuck)).toBe(true);
    const over = startOver(stuck, DEFAULT_LEARN_SETTINGS, DAY);
    expect(over.rows).toEqual([row({ most: STUCK_RULES.runs })]);
    expect(stuckNow(over)).toBe(false);
  });
});

describe('the same in Pulse, from the runs it keeps (ft_1_64 rule 18)', () => {
  const steps = pulsePlan(piece);
  const run = (counts: boolean, bars: number): PulseRun => ({
    complete: true, counts, medal: counts ? 'gold' : null, spread: 0, drift: 0, bpm: 80, stops: 1, searches: 0, wrongSteps: [], notes: [], lock: null,
    bars: times(bars, null),
  }) as unknown as PulseRun;
  const pulse = (from: PulseProgress, runs: readonly boolean[]) => runs.reduce((p, counts) => {
    const at = steps[p.step]!;
    return afterPulseRun(steps, p, run(counts, at.lastBar - at.firstBar + 1), DAY);
  }, from);

  it('ft_1_64.AC14 counts them per step, a counted run ends the row, and a row longer than the runs kept is still whole', () => {
    expect(pulseRows(undefined)).toEqual([]);
    const second = pulse(START_PULSE, [false, false, true, false]);
    expect(pulseRows(second)).toEqual([row({ kind: 'confirm', last: 3, most: 2 }), row({ kind: 'confirm', first: 4, last: 7, now: 1 })]);
    const long = pulse(START_PULSE, times(MAX_PULSE_TESTS + 5, false));
    expect(pulseRows(long)).toEqual([row({ kind: 'confirm', last: 3, most: MAX_PULSE_TESTS + 5, now: MAX_PULSE_TESTS + 5 })]);
  });

  it('ft_1_64.AC14 a won layer played again for a better medal is stuck nowhere', () => {
    const won = pulse(START_PULSE, times(steps.length + 1, true));
    expect(won.signature).toBe('gold');
    const again = times(STUCK_RULES.runs, false).reduce((p) => afterPulseRun(steps, p, run(false, 8), DAY), won);
    expect(stuckNow({ pulse: again })).toBe(false);
  });
});

describe('where the student is stuck (ft_1_64 rule 18)', () => {
  it('ft_1_64.AC14 names the step with the most runs in a row, and beside it the one the student is stuck at now', () => {
    const most = row({ last: 2, most: STUCK_RULES.runs + 5 }), here = row({ last: 3, most: STUCK_RULES.runs, now: STUCK_RULES.runs });
    expect(hardestSteps([])).toEqual([]);
    expect(hardestSteps([most, row({ most: 2, now: 2 })])).toEqual([most]);
    expect(hardestSteps([most, here])).toEqual([most, here]);
    expect(hardestSteps([here])).toEqual([here]);
    expect(hardestSteps([row({ most: 2 }), row({ last: 1, most: 2 })])).toEqual([row({ last: 1, most: 2 })]);
  });

  it('ft_1_64.AC14 tells the step the student is at now first with its open row, also after a longer row there, and one left behind with its longest', () => {
    const { runs } = STUCK_RULES;
    const left = row({ last: 1, most: runs + 9 }), again = row({ last: 2, most: runs + 5, now: runs + 2 });
    expect(toldSteps([again])).toEqual([{ step: again, now: true, runs: runs + 2 }]);
    expect(toldSteps([left, again])).toEqual([{ step: again, now: true, runs: runs + 2 }, { step: left, now: false, runs: runs + 9 }]);
    const few = row({ most: 4, now: 4 }), one = row({ most: 4, now: 1 });
    expect(toldSteps([few])).toEqual([{ step: few, now: true, runs: 4 }]);
    expect(toldSteps([one])).toEqual([{ step: one, now: false, runs: 4 }]);
  });

  it('ft_1_64.AC14 a piece is marked only while the student is stuck, in either layer', () => {
    const rows = (now: number) => ({ rows: [row({ most: STUCK_RULES.runs, now })] });
    expect(stuckNow(rows(STUCK_RULES.runs))).toBe(true);
    expect(stuckNow(rows(STUCK_RULES.runs - 1))).toBe(false);
    expect(stuckNow(START_PROGRESS)).toBe(false);
    expect(learnRows(rows(0)).pulse).toEqual([]);
    expect(stuckNow({ pulse: pulseStuck(STUCK_RULES.runs) })).toBe(true);
  });
});

/** Pulse's first chunk missed `runs` times in a row. */
function pulseStuck(runs: number): PulseProgress {
  const test = { day: DAY, step: 0, kind: 'confirm' as const, firstBar: 0, bpm: 80, spread: 8, drift: 0, stops: 0, counts: false, bars: [30, 0, 0, 0] };
  return { ...START_PULSE, uneven: runs, lastDay: DAY, tests: times(runs, test) };
}
