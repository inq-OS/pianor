// Covers ft_1_35.AC11 (a Tempo run writes its wrong keys, uneven steps and plateaued bars into the shared mistake record, and a
// step played right clears its spot) and ft_1_35.AC5 (the plateau's sore bars, read from that record).
import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent } from '../judge/types';
import { WaitMode } from '../judge/wait';
import { pulseRun } from '../learn/pulse';
import { afterStageRun, type Spot } from '../learn/spots';
import type { TempoRun } from './director';
import { startTempoProgress, type TempoProgress } from './progress';
import { AUTOTRAIN_RULES } from './rules';
import { soreBars, stoppedBarsRead, tempoRunChart, tempoRunOutcomes } from './spots';
import { playedBars } from './verdict';

/** Four bars of quarter notes at 120 BPM as written. */
const piece = chartWith(Array.from({ length: 16 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })));

const PASS: TempoRun = { kind: 'pass', firstBar: 0, lastBar: 3, landing: false, percent: 100, click: true, countIn: true, timed: true, clock: 'fixed', lane: false, lap: 0 };
const PROGRESS = startTempoProgress(4, 100);

/**
 * The run played at the written tempo: `late` moves a step's key, `wrongBefore` adds a wrong key first. The first step has no
 * gap before it, so it is not judged for time: played right in a bar at tempo it only clears its spot.
 */
function played(source: Chart, run: TempoRun, o: { late?: Record<number, number>; wrongBefore?: number[] } = {}) {
  const chart = unrollRepeats(tempoRunChart(source, run)).chart;
  const bpm = chart.tempoMap[0]!.bpm;
  const mode = new WaitMode(chart);
  const events: JudgeEvent[] = [];
  buildSteps(chart).forEach((step, i) => {
    const time = 1000 + (step.tick / 480) * (60000 / bpm) + (o.late?.[i] ?? 0);
    if (o.wrongBefore?.includes(i)) events.push(...mode.handle({ kind: 'on', midi: 100, velocity: 80, timeMs: time - 20, source: 'test' }));
    for (const n of step.noteIndices) events.push(...mode.handle({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs: time, source: 'test' }));
  });
  const pulse = pulseRun(chart, events, bpm, { fixedBpm: bpm });
  const written = unrollRepeats(tempoRunChart(source, run)).writtenBar.map((b) => b + run.firstBar);
  return { pulse, bars: playedBars(chart, pulse, run.percent, written, AUTOTRAIN_RULES, null) };
}

function outcomesOf(source: Chart, run: TempoRun, o: Parameters<typeof played>[2] = {}, before: TempoProgress = PROGRESS, after: TempoProgress = PROGRESS) {
  const { pulse, bars } = played(source, run, o);
  return tempoRunOutcomes(source, run, pulse, bars, before, after);
}

describe('a Tempo run into the shared mistake record (ft_1_35 rules 10 and 17)', () => {
  it('ft_1_35.AC11 a wrong key is a Notes slip, a key off the beat a Pulse slip, a right even step clears its spot', () => {
    const { stage, outcomes } = outcomesOf(piece, PASS, { wrongBefore: [5], late: { 9: 300 } });
    expect(stage).toBe('tempo');
    expect(outcomes).toHaveLength(16);
    // the late key, and the key after it on time but a gap short, both off by Pulse's reading
    expect(outcomes.filter((o) => o.slip !== null)).toEqual([{ bar: 1, tick: 2400, slip: 'notes' }, { bar: 2, tick: 4320, slip: 'pulse' }, { bar: 2, tick: 4800, slip: 'pulse' }]);
    const spots = afterStageRun([], stage, outcomes);
    expect(spots).toEqual([{ bar: 1, tick: 2400, stage: 'notes', count: 1 }, { bar: 2, tick: 4320, stage: 'pulse', count: 1 }, { bar: 2, tick: 4800, stage: 'pulse', count: 1 }]);
    // a later run with every step right and on the beat clears them, and a Tempo spot of an earlier plateau with them
    const sore: Spot = { bar: 3, tick: 5760, stage: 'tempo', count: 1 };
    const clean = outcomesOf(piece, PASS);
    expect(afterStageRun([...spots, sore], clean.stage, clean.outcomes)).toEqual([]);
  });

  it('ft_1_35.AC11 a run stopped by the director reads only the bars up to its stop', () => {
    const { pulse, bars } = played(piece, PASS, { wrongBefore: [5] });
    const { outcomes } = tempoRunOutcomes(piece, PASS, pulse, bars.slice(0, 2), PROGRESS, PROGRESS);
    expect(outcomes.map((o) => o.bar)).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
  });

  it('ft_1_35.AC11 a fix lap reads its written bar, its landing note after it; a Wait lap counts only keys and clears as Notes', () => {
    const lap: TempoRun = { ...PASS, kind: 'fix', firstBar: 1, lastBar: 1, landing: true, lap: 1 };
    const { outcomes } = outcomesOf(piece, lap, { wrongBefore: [1] });
    expect(outcomes.map((o) => [o.bar, o.tick, o.slip])).toEqual([[1, 1920, null], [1, 2400, 'notes'], [1, 2880, null], [1, 3360, null], [2, 3840, null]]);
    const wait = outcomesOf(piece, { ...lap, timed: false, click: false }, { late: { 2: 300 } });
    expect(wait.stage).toBe('notes');
    expect(wait.outcomes.every((o) => o.slip === null)).toBe(true);
    // a Wait lap played right clears a Notes spot there, never a Pulse one
    const spots: Spot[] = [{ bar: 1, tick: 2400, stage: 'notes', count: 2 }, { bar: 1, tick: 2880, stage: 'pulse', count: 1 }];
    expect(afterStageRun(spots, wait.stage, wait.outcomes)).toEqual([spots[1]]);
  });

  it('ft_1_35.AC11 the second time through a repeat is counted at its written bar', () => {
    const repeated = chartFromAbc('|: C D E F :| G A B c |');
    const whole: TempoRun = { ...PASS, lastBar: 1 };
    // the steps played: bar 1, bar 1 again, bar 2; the wrong key before the sixth step is in the repeat's second time
    const { outcomes } = outcomesOf(repeated, whole, { wrongBefore: [5] });
    const step = buildSteps(repeated)[1]!;
    expect(outcomes.filter((o) => o.slip !== null)).toEqual([{ bar: 0, tick: step.tick, slip: 'notes' }]);
    expect(outcomes).toHaveLength(12);
  });

  it('ft_1_35.AC5 ft_1_35.AC11 a plateau writes each bar missed since the last counted pass as a Tempo slip, the sore bars read from them', () => {
    const before: TempoProgress = { ...PROGRESS, missed: [1], flat: 2 };
    const after: TempoProgress = { ...PROGRESS, missed: [1, 3], flat: 3, state: 'plateau', sore: [1, 3] };
    const { stage, outcomes } = outcomesOf(piece, PASS, { late: { 12: 300, 14: 300 } }, before, after);
    expect(outcomes.filter((o) => o.slip === 'tempo')).toEqual([{ bar: 1, tick: 1920, slip: 'tempo' }, { bar: 3, tick: 5760, slip: 'tempo' }]);
    const spots = afterStageRun([], stage, outcomes);
    expect(soreBars(spots)).toEqual([1, 3]);
    // a won piece adds none (rule 10), and a run after the plateau adds none again
    expect(outcomesOf(piece, PASS, {}, before, { ...after, wonAt: 100 }).outcomes.some((o) => o.slip === 'tempo')).toBe(false);
    expect(outcomesOf(piece, PASS, {}, after, after).outcomes.some((o) => o.slip === 'tempo')).toBe(false);
  });

  it('ft_1_35.AC11 a Tempo spot on the piece\'s first step clears when a later run plays it right with its bar at tempo', () => {
    const sore: Spot = { bar: 0, tick: 0, stage: 'tempo', count: 1 };
    const clean = outcomesOf(piece, PASS);
    expect(clean.outcomes[0]).toEqual({ bar: 0, tick: 0, slip: null });
    expect(afterStageRun([sore], clean.stage, clean.outcomes)).toEqual([]);
  });

  it('ft_1_35.AC11 the run\'s first step in a bar not at tempo gives no Pulse mistake and clears nothing', () => {
    const { pulse, bars } = played(piece, PASS);
    const slow = bars.map((b, i) => (i === 0 ? { ...b, offNotes: b.notes, verdict: 'slow' as const } : b));
    const { outcomes } = tempoRunOutcomes(piece, PASS, pulse, slow, PROGRESS, PROGRESS);
    expect(outcomes.some((o) => o.bar === 0 && o.tick === 0)).toBe(false);
    expect(outcomes.filter((o) => o.bar === 0).every((o) => o.slip === 'pulse')).toBe(true);
  });

  it('ft_1_35.AC11 a rush stop leaves the rushed bar out of the record; other stops read up to and with their bar', () => {
    const { bars } = played(piece, PASS);
    expect(stoppedBarsRead(bars, { kind: 'rush', bar: 2, at: 2 }).map((b) => b.bar)).toEqual([0, 1]);
    expect(stoppedBarsRead(bars, { kind: 'fix', bar: 2, at: 2 }).map((b) => b.bar)).toEqual([0, 1, 2]);
  });

  it('ft_1_35 rule 10 the sore bars are the bars with a Tempo spot, each once, in order', () => {
    expect(soreBars(undefined)).toEqual([]);
    expect(soreBars([{ bar: 3, tick: 0, stage: 'tempo', count: 1 }, { bar: 0, tick: 0, stage: 'notes', count: 1 }, { bar: 1, tick: 0, stage: 'tempo', count: 2 }, { bar: 3, tick: 9, stage: 'tempo', count: 1 }])).toEqual([1, 3]);
  });
});
