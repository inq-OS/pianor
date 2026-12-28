import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { tickToMs, type Chart } from '../chart';
import { buildSteps } from '../judge/steps';
import { TempoMode } from '../judge/tempo';
import type { JudgeEvent, NoteEvent } from '../judge/types';
import { Transport } from '../transport';
import {
  afterPerformanceRun, countsFrom, DEFAULT_COUNTS_FROM, goldDays, performanceRewards, performancePercent, performanceProgressSchema, performanceRun, performanceStatus, PERFORMANCE_RULES,
  runCounts, runCountsFrom, runMedal, stageMedal, START_PERFORMANCE, type PerformanceProgress, type PerformanceRun,
} from './performance';
import { START_PROGRESS, learnProgressSchema, learnSettingsSchema, startOver, DEFAULT_LEARN_SETTINGS, type LearnProgress, type Medal } from './progress';

/** Q:1/4=80: a quarter of 750 ms; 16 steps in four bars. */
const melody = chartFromAbc('C D E F | G A B c | c B A G | F E D C |');

/**
 * What a student plays on the strict clock: for each step its keys at `at(written ms, step)` (null: not played), and a wrong
 * key `wrong` semitones off instead where `wrong(step)` says so. The judge is Tempo mode with no count-in.
 */
function strict(chart: Chart, options: { at?: (ms: number, step: number) => number | null; wrong?: (step: number) => boolean; drop?: (note: number) => boolean; stopAfter?: number } = {}): JudgeEvent[] {
  const transport = new Transport(chart, { countInBars: 0 });
  transport.start(0);
  const mode = new TempoMode(chart, transport);
  const events: JudgeEvent[] = [];
  const keys: NoteEvent[] = [];
  buildSteps(chart).forEach((step, i) => {
    const time = (options.at ?? ((ms) => ms))(tickToMs(chart.tempoMap, step.tick, chart.ppq), i);
    if (time === null) return;
    for (const n of step.noteIndices) {
      if (options.drop?.(n)) continue;
      const midi = chart.notes[n]!.midi + (options.wrong?.(i) ? 1 : 0);
      keys.push({ kind: 'on', midi, velocity: 80, timeMs: time, source: 'test' }, { kind: 'off', midi, velocity: 0, timeMs: time + 600, source: 'test' });
    }
  });
  keys.sort((a, b) => a.timeMs - b.timeMs);
  for (const key of keys) {
    if (options.stopAfter !== undefined && key.timeMs >= options.stopAfter) break;
    events.push(...mode.advance(key.timeMs), ...mode.handle(key));
  }
  const end = options.stopAfter ?? (keys.at(-1)?.timeMs ?? 0) + 10_000;
  events.push(...mode.advance(end));
  return events;
}

const run = (over: Partial<PerformanceRun>): PerformanceRun => ({
  verdicts: [], judged: 16, right: 16, slips: 0, recovered: 0, recoverable: 0, breakdown: false, ended: true, slipBars: [], ...over,
});

describe('a step and a run on the strict clock (ft_1_67 rule 4)', () => {
  it('ft_1_67 rule 6: the gold days are counted for the ticks, and with today\'s made the next waits for another day', () => {
    const at = (...days: PerformanceProgress['days']): PerformanceProgress => ({ ...START_PERFORMANCE, days });
    expect(goldDays(undefined, '2000-01-02')).toEqual({ done: 0, of: 3, tomorrow: false });
    const one = at({ day: '2000-01-01', medal: 'gold' });
    expect(goldDays(one, '2000-01-01')).toEqual({ done: 1, of: 3, tomorrow: true });
    expect(goldDays(one, '2000-01-02')).toEqual({ done: 1, of: 3, tomorrow: false });
    expect(goldDays(at({ day: '2000-01-01', medal: 'silver' }), '2000-01-01')).toEqual({ done: 0, of: 3, tomorrow: false });
    const all = at({ day: '2000-01-01', medal: 'gold' }, { day: '2000-01-02', medal: 'gold' }, { day: '2000-01-03', medal: 'gold' });
    expect(goldDays(all, '2000-01-03')).toEqual({ done: 3, of: 3, tomorrow: false });
  });

  it('ft_1_67.AC1 a run played in time has every step right', () => {
    const r = performanceRun(melody, strict(melody));
    expect([r.judged, r.right, r.slips, r.breakdown, r.ended]).toEqual([16, 16, 0, false, true]);
  });

  it('ft_1_67.AC1 a step is right anywhere inside its playing window, so a steady keyboard lag decides nothing', () => {
    const r = performanceRun(melody, strict(melody, { at: (ms) => ms + 120 }));
    expect([r.right, r.slips]).toEqual([16, 0]);
  });

  it('ft_1_67.AC1 a wrong key makes its step a slip, and the run goes on', () => {
    const r = performanceRun(melody, strict(melody, { wrong: (i) => i === 5 }));
    expect([r.right, r.slips, r.slipBars, r.ended]).toEqual([15, 1, [1], true]);
    expect(r.verdicts[5]).toBe('slip');
  });

  it('ft_1_67.AC1 a missed note makes its step a slip', () => {
    const r = performanceRun(melody, strict(melody, { at: (ms, i) => (i === 9 ? null : ms) }));
    expect([r.right, r.slips, r.slipBars]).toEqual([15, 1, [2]]);
  });

  it('ft_1_67.AC1 a chord is right only with every key of it right; one hand missing is a slip', () => {
    const hands = chartFromAbc('V:RH\nC D E F | G A B c |\nV:LH\nC,2 G,2 | C,2 G,2 |');
    const steps = buildSteps(hands);
    const ok = performanceRun(hands, strict(hands));
    expect([ok.judged, ok.slips]).toEqual([steps.length, 0]);
    // the left hand's first note left out: the right hand's C of that step was right, the step slipped
    const lh = steps[0]!.noteIndices.find((n) => hands.tracks.find((t) => t.id === hands.notes[n]!.track)?.hand === 'LH')!;
    const oneHand = performanceRun(hands, strict(hands, { drop: (n) => n === lh }));
    expect([oneHand.verdicts[0], oneHand.slips]).toEqual(['slip', 1]);
  });

  it('ft_1_67.AC1 a fermata step and grace notes are not judged', () => {
    const fermata = chartFromAbc('C D E !fermata!F | G A B c |');
    const r = performanceRun(fermata, strict(fermata, { at: (ms, i) => (i === 3 ? null : ms) }));
    expect(r.verdicts[3]).toBeNull();
    expect([r.judged, r.slips]).toEqual([7, 0]);
    const grace = chartFromAbc('C {D}E F G | c4 |');
    expect(performanceRun(grace, strict(grace)).judged).toBe(buildSteps(grace).length);
  });

  it('ft_1_67.AC1 a breakdown is breakdownSteps slipped steps in a row; three in a row is none', () => {
    const three = performanceRun(melody, strict(melody, { wrong: (i) => i >= 4 && i < 7 }));
    expect([three.slips, three.breakdown]).toEqual([3, false]);
    const four = performanceRun(melody, strict(melody, { at: (ms, i) => (i >= 4 && i < 4 + PERFORMANCE_RULES.breakdownSteps ? null : ms) }));
    expect([four.slips, four.breakdown]).toEqual([4, true]);
  });

  it('ft_1_67 rule 4: a slip is recovered when the next step is right; a slip on the last step has nothing to recover on', () => {
    const r = performanceRun(melody, strict(melody, { wrong: (i) => i === 2 || i === 3 || i === 8 || i === 15 }));
    // 2 slipped then 3 slipped: 2 not recovered, 3 recovered (4 right); 8 recovered; 15 is the last step
    expect([r.slips, r.recovered, r.recoverable]).toEqual([4, 2, 3]);
  });

  it('ft_1_67 rule 4: a run stopped before its end has not ended', () => {
    const r = performanceRun(melody, strict(melody, { stopAfter: 3000 }));
    expect(r.ended).toBe(false);
    expect(r.verdicts.filter((v) => v === 'pending').length).toBeGreaterThan(0);
  });
});

describe('a run counts and its medal (ft_1_67 rules 5 and 6)', () => {
  it('ft_1_67.AC2 a run counts only when it ended, with no breakdown, at the chosen medal or better', () => {
    expect(runCounts(run({ slips: 1 }), 'silver')).toBe(true);
    expect(runCounts(run({ slips: 2 }), 'silver')).toBe(false);
    expect(runCounts(run({ slips: 0, ended: false }), 'bronze')).toBe(false);
    expect(runCounts(run({ slips: 3, breakdown: true }), 'bronze')).toBe(false);
  });

  it('ft_1_67.AC2 the run medal is its accuracy line: 16 steps gold with no slip, silver with one, bronze with two or three', () => {
    expect([0, 1, 2, 3, 4].map((slips) => runMedal(run({ slips }), 'bronze'))).toEqual(['gold', 'silver', 'bronze', 'bronze', null]);
    expect(runMedal(run({ slips: 2 }), 'silver')).toBeNull();
  });

  it('ft_1_67.AC2 the lines grow with the steps judged: 200 steps are gold with two slips', () => {
    expect([2, 3, 5, 6].map((slips) => runMedal(run({ judged: 200, right: 200 - slips, slips }), 'bronze'))).toEqual(['gold', 'silver', 'bronze', null]);
  });

  it('ft_1_67.AC2 counting from gold only a gold run counts', () => {
    expect([runMedal(run({ slips: 0 }), 'gold'), runMedal(run({ slips: 1 }), 'gold')]).toEqual(['gold', null]);
  });

  it('ft_1_67.AC2 one wrong note on the strict clock counts at silver by default', () => {
    const r = performanceRun(melody, strict(melody, { wrong: (i) => i === 6 }));
    expect([runCounts(r, DEFAULT_COUNTS_FROM), runMedal(r, DEFAULT_COUNTS_FROM)]).toEqual([true, 'silver']);
  });

  it('ft_1_67 rule 5: the lowest medal that counts is the student\'s choice, the teacher\'s over it, silver by default', () => {
    expect(countsFrom(undefined, undefined)).toEqual({ medal: 'silver', byTeacher: false });
    expect(countsFrom('bronze', undefined)).toEqual({ medal: 'bronze', byTeacher: false });
    expect(countsFrom('bronze', 'gold')).toEqual({ medal: 'gold', byTeacher: true });
    expect(runCountsFrom({ performanceCounts: 'gold' })).toEqual({ medal: 'gold', byTeacher: false });
  });

  it('ft_1_67 rule 5: a save with the old slip counts still loads, at the default', () => {
    const old = learnSettingsSchema.parse({ ...DEFAULT_LEARN_SETTINGS, performanceSlips: 2, teacherSlips: 0 });
    expect(old).not.toHaveProperty('performanceSlips');
    expect(old).not.toHaveProperty('teacherSlips');
    expect(runCountsFrom(old)).toEqual({ medal: 'silver', byTeacher: false });
  });
});

describe('the stage medal over days (ft_1_67 rule 6)', () => {
  const play = (progress: PerformanceProgress, slips: number, day: string, from: Medal = 'bronze') => afterPerformanceRun(progress, run({ slips, right: 16 - slips }), { countsFrom: from, percent: 100, today: day });

  it('ft_1_67.AC3 bronze after the first counted run, silver after silver runs on two days, gold after gold runs on three', () => {
    let p = play(START_PERFORMANCE, 2, '2000-01-01');
    expect(p.medal).toBe('bronze');
    p = play(p, 1, '2000-01-01');
    expect(p.medal).toBe('bronze');
    p = play(p, 0, '2000-01-02');
    expect(p.medal).toBe('silver');
    p = play(p, 0, '2000-01-03');
    expect(p.medal).toBe('silver');
    p = play(p, 0, '2000-01-04');
    expect(p.medal).toBe('gold');
  });

  it('ft_1_67.AC3 many runs in one day are one day', () => {
    let p = START_PERFORMANCE;
    for (let i = 0; i < 5; i++) p = play(p, 0, '2000-01-01');
    expect(p.medal).toBe('bronze');
    expect(p.days).toEqual([{ day: '2000-01-01', medal: 'gold' }]);
  });

  it('ft_1_67.AC3 a medal never drops, and a run that does not count changes no medal', () => {
    let p = START_PERFORMANCE;
    for (const day of ['2000-01-01', '2000-01-02', '2000-01-03']) p = play(p, 0, day);
    expect(p.medal).toBe('gold');
    p = play(p, 3, '2000-01-04', 'silver');
    expect(p.medal).toBe('gold');
    expect(p.tests!.at(-1)).toMatchObject({ counts: false, slips: 3 });
    expect(stageMedal(p.days)).toBe('gold');
  });

  it('ft_1_67 rule 6: the stage medal from counted days alone', () => {
    expect(stageMedal([])).toBeNull();
    expect(stageMedal([{ day: '2000-01-01', medal: 'gold' }, { day: '2000-01-02', medal: 'silver' }])).toBe('silver');
  });

  it('ft_1_67 rule 12: a run is kept with whole numbers, the oldest out past the most kept', () => {
    const p = afterPerformanceRun(START_PERFORMANCE, run({ slips: 1, right: 15, recovered: 1, recoverable: 1, slipBars: [2] }), { countsFrom: 'silver', percent: 90, today: '2000-01-01' });
    expect(p.tests).toEqual([{ day: '2000-01-01', percent: 90, steps: 16, right: 15, slips: 1, recovered: 1, recoverable: 1, counts: true, medal: 'silver', bars: [2] }]);
    expect(performanceProgressSchema.parse(p)).toEqual(p);
  });
});

describe('the gate (ft_1_67 rule 8)', () => {
  it('ft_1_67 rule 8: the gate shows the days with a gold run of goldDays, and the medal', () => {
    expect(performanceStatus(undefined)).toEqual({ medal: null, started: false, numbers: [{ kind: 'days', done: 0, of: PERFORMANCE_RULES.goldDays }] });
    const p: PerformanceProgress = { ...START_PERFORMANCE, medal: 'silver', lastDay: '2000-01-02', days: [{ day: '2000-01-01', medal: 'gold' }, { day: '2000-01-02', medal: 'gold' }] };
    expect(performanceStatus(p)).toEqual({ medal: 'silver', started: true, numbers: [{ kind: 'days', done: 2, of: 3 }] });
  });
});

describe('the tempo of a run (ft_1_67 rule 2)', () => {
  const base: LearnProgress = START_PROGRESS;
  it('ft_1_67 rule 2: the tempo Tempo won first', () => {
    const p = { ...base, bpm: [60], pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: null, units: [], chunks: [], bpm: 70 } };
    const tempo = { held: [90, 95], streak: [0, 0], pass: 90, start: 70, sore: [], state: 'pass' as const, current: { from: 0, bars: [null, null], fixed: [], walked: [], rushed: [] }, passes: 0, bestHeld: 0, flat: 0, lastDay: null };
    expect(performancePercent(melody, { ...p, tempo: { ...tempo, medal: 'silver', wonAt: 90 } })).toEqual({ percent: 90, from: 'tempo' });
    expect(performancePercent(melody, { ...p, tempo })).toEqual({ percent: 90, from: 'held' });
    expect(performancePercent(melody, { ...p, tempo: { ...tempo, held: [90, 0] } })).toEqual({ percent: 88, from: 'pulse' });
    expect(performancePercent(melody, p).from).toBe('pulse');
    expect(performancePercent(melody, { ...base, bpm: [60, 62, 64] })).toEqual({ percent: 75, from: 'notes' });
    expect(performancePercent(melody, base)).toEqual({ percent: 100, from: 'written' });
  });

  it('ft_1_67 rule 2: never above the written tempo', () => {
    expect(performancePercent(melody, { ...base, bpm: [120] })).toEqual({ percent: 100, from: 'notes' });
  });
});

describe('where Performance is kept (ft_1_67 rule 12)', () => {
  it('ft_1_67 rule 12: an optional field of the learning progress, kept when Notes starts over', () => {
    const performance: PerformanceProgress = { ...START_PERFORMANCE, medal: 'bronze', lastDay: '2000-01-01', days: [{ day: '2000-01-01', medal: 'bronze' }] };
    const progress = { ...START_PROGRESS, lastDay: '2000-01-01', performance };
    expect(learnProgressSchema.parse(progress)).toEqual(progress);
    expect(learnProgressSchema.parse(START_PROGRESS).performance).toBeUndefined();
    expect(startOver(progress, DEFAULT_LEARN_SETTINGS, '2000-01-02').performance).toEqual(performance);
  });
});

describe('the prize (ft_1_67 rule 8)', () => {
  it('ft_1_67 rule 8: the final double barline in the stage\'s medal, an outline before it is won', () => {
    expect(performanceRewards(undefined)).toEqual({ barline: { medal: null } });
    expect(performanceRewards(START_PERFORMANCE)).toEqual({ barline: { medal: null } });
    expect(performanceRewards({ ...START_PERFORMANCE, medal: 'gold' })).toEqual({ barline: { medal: 'gold' } });
  });
});
