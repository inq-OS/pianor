// Covers ft_1_64.AC17: the hardest bars of a Pulse step that will not come are played alone.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { sliceChart } from '../chart/section';
import { buildSteps } from '../judge/steps';
import { WaitMode } from '../judge/wait';
import { afterPulseRun, currentPulseRun, pulsePlan, pulseProgressSchema, pulseRewards, pulseRun, pulseRunAsWritten, pulseSitDown, START_PULSE, type PulseProgress, type PulseRun } from './pulse';
import { afterPulseLap, afterUnevenRun, loopedPulseRun, PULSE_LOOP_RULES, withoutPulseLoop } from './pulseLoop';

const DAY = '2000-01-05';
/** `bars` bars of four quarter notes at 120 BPM. */
const quarters = (bars: number, more: Partial<Chart> = {}): Chart => chartWith(Array.from({ length: bars * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })), more);

/** The bars of a run played in time, the keys `late` (by the step as played) 220 ms late, a wrong key before the step `wrong`. */
function runOf(piece: Chart, firstBar: number, lastBar: number, late: readonly number[] = [], wrong?: number): PulseRun {
  const { chart, writtenBar } = unrollRepeats(sliceChart(piece, firstBar, lastBar)), mode = new WaitMode(chart);
  const events = buildSteps(chart).flatMap((step, i) => {
    const timeMs = 1000 + (step.tick / 480) * 500 + (late.includes(i) ? 220 : 0);
    return [...(wrong === i ? [100] : []), ...step.noteIndices.map((n) => chart.notes[n]!.midi)].flatMap((midi) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' }));
  });
  return pulseRunAsWritten(pulseRun(chart, events, 120), writtenBar);
}

/** The run asked now, played with the steps `late`. */
function play(piece: Chart, progress: PulseProgress, late: readonly number[] = [], wrong?: number): PulseProgress {
  const plan = pulsePlan(piece), at = loopedPulseRun(currentPulseRun(plan, progress), progress.loop), run = runOf(piece, at.firstBar, at.lastBar, late, wrong);
  return at.loop ? afterPulseLap(progress, run, DAY) : afterUnevenRun(plan, at, progress, afterPulseRun(plan, progress, run, DAY), run);
}
const often = (piece: Chart, from: PulseProgress, times: number, late: readonly number[], wrong?: number) => Array.from({ length: times }).reduce<PulseProgress>((p) => play(piece, p, late, wrong), from);

describe('the hardest bars of a Pulse step (ft_1_64 rule 19)', () => {
  const piece = quarters(8);

  it('ft_1_64.AC17 after the set runs in a row that did not count, the bar uneven the most comes alone with the bar before it', () => {
    const before = often(piece, START_PULSE, PULSE_LOOP_RULES.after - 1, [10]);
    expect(before.loop).toBeUndefined();
    const looped = play(piece, before, [6]);
    expect(looped.loop).toEqual({ firstBar: 1, lastBar: 2, clean: 0, laps: 0 });
    expect(looped.failed).toBeUndefined();
    // the step's first bar has none before it in the step: the bar after goes with it, and never a bar of another step
    expect(often(piece, START_PULSE, PULSE_LOOP_RULES.after, [2]).loop).toMatchObject({ firstBar: 0, lastBar: 1 });
    const second = often(piece, { ...START_PULSE, step: 1, lastDay: DAY }, PULSE_LOOP_RULES.after, [2]);
    expect(second.loop).toMatchObject({ firstBar: 4, lastBar: 5 });
  });

  it('ft_1_64.AC17 a wrong key counts against its bar as a key off the beat does', () => {
    expect(often(piece, START_PULSE, PULSE_LOOP_RULES.after, [], 13).loop).toMatchObject({ firstBar: 2, lastBar: 3 });
  });

  it('ft_1_64.AC17 one even lap ends the loop and the step is asked again; a lap paints nothing, keeps no run and moves no step', () => {
    const looped = often(piece, START_PULSE, PULSE_LOOP_RULES.after, [10]);
    const uneven = play(piece, looped, [5]);
    expect(uneven.loop).toMatchObject({ clean: 0, laps: 1 });
    const after = play(piece, uneven);
    expect(after).toEqual(withoutPulseLoop(looped));
    expect(currentPulseRun(pulsePlan(piece), after)).toMatchObject({ firstBar: 0, lastBar: 3 });
    // and the runs are counted afresh for the next one
    expect(often(piece, after, PULSE_LOOP_RULES.after - 1, [10]).loop).toBeUndefined();
  });

  it('ft_1_64.AC17 the recall check of a new day that fails again and again brings its hardest bars too, then the recall again, as strict as before', () => {
    const recall = { ...START_PULSE, step: 1, recall: true, lastDay: DAY };
    const looped = often(piece, recall, PULSE_LOOP_RULES.after, [10]);
    expect(looped).toMatchObject({ step: 1, recall: true, uneven: 0, loop: { firstBar: 1, lastBar: 2 } });
    const again = play(piece, looped);
    expect(again.loop).toBeUndefined();
    expect(currentPulseRun(pulsePlan(piece), again)).toMatchObject({ kind: 'recall', firstBar: 0, lastBar: 3 });
    // a recall that counts forgets the failed ones, and the step after it starts from none
    const done = play(piece, often(piece, recall, PULSE_LOOP_RULES.after - 1, [10]));
    expect(done).toMatchObject({ step: 1, recall: false });
    expect(done.failed).toBeUndefined();
  });

  it('ft_1_64.AC17 the loop ends after its most laps, even or not', () => {
    const looped = often(piece, START_PULSE, PULSE_LOOP_RULES.after, [10]);
    expect(often(piece, looped, PULSE_LOOP_RULES.most - 1, [5]).loop).toMatchObject({ laps: PULSE_LOOP_RULES.most - 1 });
    expect(often(piece, looped, PULSE_LOOP_RULES.most, [5]).loop).toBeUndefined();
  });

  it('ft_1_64.AC17 a run that counts, and a new day, forget the runs and the loop', () => {
    const near = often(piece, START_PULSE, PULSE_LOOP_RULES.after - 1, [10]), looped = play(piece, near, [10]);
    expect(play(piece, near).failed).toBeUndefined();
    const plan = pulsePlan(piece);
    expect(pulseSitDown(plan, looped, DAY).loop).toEqual(looped.loop);
    expect(pulseSitDown(plan, looped, '2000-01-06').loop).toBeUndefined();
    expect(pulseSitDown(plan, near, '2000-01-06').failed).toBeUndefined();
  });

  it('ft_1_64.AC17 no loop is the step itself, one of a bar or two notes, or of a layer won', () => {
    const two = quarters(2);
    expect(often(two, START_PULSE, PULSE_LOOP_RULES.after + 1, [5]).loop).toBeUndefined();
    // four bars, the third and fourth a whole note each: the hard fourth has too little of a beat, no other bar is hard
    const thin = chartWith([...Array.from({ length: 8 }, (_, i) => ({ tick: i * 480, dur: 480, midi: 60 + (i % 4) })), { tick: 3840, dur: 1920, midi: 64 }, { tick: 5760, dur: 1920, midi: 60 }, ...Array.from({ length: 16 }, (_, i) => ({ tick: 7680 + i * 480, dur: 480, midi: 60 + (i % 4) }))]);
    const slow = often(thin, START_PULSE, PULSE_LOOP_RULES.after, [], 9);
    expect(slow.failed?.bars).toEqual([{ bar: 3, runs: PULSE_LOOP_RULES.after }]);
    expect(slow.loop).toBeUndefined();
    // a repeat played in the step but not in the loop makes no third note of two
    const twice = chartWith([...Array.from({ length: 4 }, (_, i) => ({ tick: i * 1920, dur: 1920, midi: 60 + i })), ...Array.from({ length: 16 }, (_, i) => ({ tick: 7680 + i * 480, dur: 480, midi: 60 + (i % 4) }))], { repeats: [{ startBar: 0, endBar: 1 }] });
    const repeated = often(twice, START_PULSE, PULSE_LOOP_RULES.after, [], 3);
    expect(repeated.failed?.bars).toEqual([{ bar: 1, runs: PULSE_LOOP_RULES.after }]);
    expect(repeated.loop).toBeUndefined();
    const won = { ...START_PULSE, step: pulsePlan(piece).length, lastDay: DAY };
    expect(often(piece, won, PULSE_LOOP_RULES.after + 1, [10, 11, 12, 13, 20, 21]).loop).toBeUndefined();
  });

  it('ft_1_64.AC17 the loop and the runs counted for it are kept with the piece, and a loop outside the step (the piece was edited) is not played', () => {
    for (const p of [often(piece, START_PULSE, 2, [10]), often(piece, START_PULSE, PULSE_LOOP_RULES.after, [10])]) expect(pulseProgressSchema.parse(JSON.parse(JSON.stringify(p)))).toEqual(p);
    const at = currentPulseRun(pulsePlan(piece), START_PULSE);
    expect(loopedPulseRun(at, { firstBar: 3, lastBar: 4, clean: 0, laps: 0 })).toBe(at);
  });
});

describe('a Pulse run over a repeat sign (ft_1_64 rule 9)', () => {
  // bars 1 and 2 are played twice, so a run of the four bars plays six
  const piece = quarters(4, { repeats: [{ startBar: 0, endBar: 1 }] });

  it('ft_1_64.AC5 paints and marks each bar where it is written, and a bar played twice only when both plays were even', () => {
    expect(unrollRepeats(piece).writtenBar).toEqual([0, 1, 0, 1, 2, 3]);
    // the second play of bar 1, then bar 4 at the end
    const run = runOf(piece, 0, 3, [10, 22]);
    expect(run.bars.map((b) => b?.even)).toEqual([false, true, true, false]);
    const after = afterPulseRun(pulsePlan(piece), START_PULSE, run, DAY);
    expect(pulseRewards(piece, pulsePlan(piece), after).units.map((medal) => medal !== null)).toEqual([false, true, true, false]);
    expect(after.tests![0]!.bars).toHaveLength(4);
    expect(after.tests![0]!.bars[1]).toBeLessThan(20);
  });

  it('ft_1_64.AC5 reads the bars of a first and a second ending each where it is written', () => {
    const ended = quarters(4, { repeats: [{ startBar: 0, endBar: 1, endings: { first: { startBar: 1, endBar: 1 }, second: { startBar: 2, endBar: 2 } } }] });
    expect(unrollRepeats(ended).writtenBar).toEqual([0, 1, 0, 2, 3]);
    // late in the second ending alone
    expect(runOf(ended, 0, 3, [14]).bars.map((b) => b?.even)).toEqual([true, true, false, true]);
  });
});
