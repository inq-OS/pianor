// Covers ft_1_67.AC4 (the teacher's allowed slips over the student's), ft_1_67.AC5 (a run with one wrong note goes on, its
// numbers and bracket, counted at silver), ft_1_67 rules 2, 3 and 12.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { tickToMs } from '../../core/chart';
import { unrollRepeats } from '../../core/chart/repeats';
import { buildSteps } from '../../core/judge/steps';
import { TempoMode } from '../../core/judge/tempo';
import type { JudgeEvent, NoteEvent } from '../../core/judge/types';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress, type LearnSettings } from '../../core/learn/progress';
import { Transport } from '../../core/transport';
import { performanceMark } from '../../core/text/marks';
import type { LearnProfile } from './LearnSession';
import { PerformanceSession } from './PerformanceSession';

/** Q:1/4=80: four bars of quarters. */
const piece = chartFromAbc('C D E F | G A B c | c B A G | F E D C |');

function open(saved: LearnProgress = START_PROGRESS, settings: LearnSettings = DEFAULT_LEARN_SETTINGS) {
  const kept = { progress: saved };
  const profile: LearnProfile = {
    learnSettings: settings, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
    saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
  };
  return { kept, session: () => PerformanceSession.open(profile, piece, '2000-01-05')! };
}

/** The whole piece on the strict clock as the screen plays it (repeats unrolled), a wrong key a semitone up at `wrong` steps. */
function play(s: PerformanceSession, wrong: readonly number[] = []): void {
  const chart = unrollRepeats(s.chart).chart;
  const transport = new Transport(chart, { countInBars: 0 });
  transport.start(0);
  const mode = new TempoMode(chart, transport);
  const keys: NoteEvent[] = buildSteps(chart).flatMap((step, i) => step.noteIndices.flatMap((n): NoteEvent[] => {
    const midi = chart.notes[n]!.midi + (wrong.includes(i) ? 1 : 0);
    const at = tickToMs(chart.tempoMap, step.tick, chart.ppq);
    return [{ kind: 'on', midi, velocity: 80, timeMs: at, source: 'test' }, { kind: 'off', midi, velocity: 0, timeMs: at + 500, source: 'test' }];
  })).sort((a, b) => a.timeMs - b.timeMs);
  for (const key of keys) {
    const events: JudgeEvent[] = [...mode.advance(key.timeMs), ...mode.handle(key)];
    s.push(events, chart);
  }
  s.push(mode.advance(60_000), chart);
}

describe('PerformanceSession', () => {
  it('ft_1_67.AC5 plays the whole piece; a run with one wrong note goes on, ends with its numbers and the bar marked, and counts at silver', async () => {
    const { kept, session } = open();
    const s = session();
    expect([s.run.firstBar, s.run.lastBar, s.percent]).toEqual([0, 3, 100]);
    play(s, [5]);
    expect(s.verdict.state).toBe('flawed');
    const { outcome } = s.outcomeOf(unrollRepeats(s.chart).chart, false);
    expect(outcome).toBe('flawed');
    await s.finish(outcome);
    expect(s.unevenBars).toEqual([1]);
    expect(s.shownNumbers).toEqual({ right: 15, judged: 16, recovered: 1, recoverable: 1, bars: [1], medal: 'silver' });
    expect(performanceMark(s.shownNumbers!)).toBe('15/16 ↶1/1');
    expect(kept.progress.performance).toMatchObject({ medal: 'bronze', days: [{ day: '2000-01-05', medal: 'silver' }] });
    expect(kept.progress.performance?.tests?.[0]).toMatchObject({ counts: true, medal: 'silver', slips: 1, bars: [1] });
  });

  it('ft_1_67.AC6 a run\'s wrong key is kept as a Notes spot of the piece, and a later run played right clears it', async () => {
    const { kept, session } = open();
    const first = session();
    play(first, [5]);
    await first.finish(first.outcomeOf(unrollRepeats(first.chart).chart, false).outcome);
    expect(kept.progress.spots).toEqual([{ bar: 1, tick: piece.notes[5]!.tick, stage: 'notes', count: 1 }]);
    const second = session();
    play(second);
    await second.finish(second.outcomeOf(unrollRepeats(second.chart).chart, false).outcome);
    expect(kept.progress.spots).toBeUndefined();
  });

  it('ft_1_67.AC4 the teacher\'s medal holds over the student\'s: counting from gold the same run does not count', async () => {
    const { kept, session } = open(START_PROGRESS, { ...DEFAULT_LEARN_SETTINGS, performanceCounts: 'bronze', teacherCounts: 'gold' });
    const s = session();
    expect(s.counting).toEqual({ medal: 'gold', byTeacher: true });
    play(s, [5]);
    await s.finish(s.outcomeOf(unrollRepeats(s.chart).chart, false).outcome);
    expect(kept.progress.performance).toMatchObject({ days: [] });
    expect(kept.progress.performance?.medal).toBeUndefined();
    expect(s.shownNumbers?.medal).toBeNull();
  });

  it('ft_1_67.AC4 the student\'s own medal counts when the teacher set none, silver by default', () => {
    expect(open(START_PROGRESS).session().counting).toEqual({ medal: 'silver', byTeacher: false });
    const { session } = open(START_PROGRESS, { ...DEFAULT_LEARN_SETTINGS, performanceCounts: 'bronze' });
    expect(session().counting).toEqual({ medal: 'bronze', byTeacher: false });
  });

  it('ft_1_67 rule 2: plays at the tempo Pulse measured, below the written tempo, and shows it', () => {
    const pulse = { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: null, units: [], chunks: [], bpm: 60 };
    const s = open({ ...START_PROGRESS, pulse }).session();
    expect([s.percent, s.startBpm, s.shownBpm]).toEqual([75, 60, 60]);
  });

  it('ft_1_67 rule 12: a run with note names shown keeps nothing', async () => {
    const { kept, session } = open();
    const s = session();
    play(s);
    s.namesShown();
    const { outcome } = s.outcomeOf(unrollRepeats(s.chart).chart, false);
    expect(outcome).toBe('hinted');
    await s.finish(outcome);
    expect(kept.progress.performance).toBeUndefined();
  });

  it('ft_1_67 rule 3: a slip in a repeat is bracketed under its written bar', async () => {
    const repeated = chartFromAbc('C D E F |: G A B c :| c4 |');
    const kept = { progress: START_PROGRESS };
    const profile: LearnProfile = {
      learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
      saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
    };
    const s = PerformanceSession.open(profile, repeated, '2000-01-05')!;
    // the second pass of the repeat: played bar 2, written bar 1
    play(s, [9]);
    await s.finish(s.outcomeOf(unrollRepeats(s.chart).chart, false).outcome);
    expect(s.unevenBars).toEqual([1]);
  });
});

describe('the student\'s own steady offset (ft_1_67 rule 14)', () => {
  /** Two bars of thirty-seconds, 94 ms apart. */
  const fast = chartFromAbc('C/8D/8E/8F/8G/8A/8B/8c/8d/8e/8f/8g/8a/8b/8c\'/8d\'/8 '.repeat(2).concat('| ').repeat(2));

  it('ft_1_67.AC10 a steady run 50 ms behind the clock ends clean once it is over: its numbers, its medal and no spots; the next run starts afresh', async () => {
    const kept = { progress: START_PROGRESS };
    const profile: LearnProfile = {
      learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
      saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
    };
    const s = PerformanceSession.open(profile, fast, '2000-01-05')!;
    const chart = unrollRepeats(fast).chart;
    const transport = new Transport(chart, { countInBars: 0 });
    transport.start(1000);
    const mode = new TempoMode(chart, transport);
    const keys = buildSteps(chart).flatMap((step): NoteEvent[] => {
      const midi = chart.notes[step.noteIndices[0]!]!.midi;
      const at = 1050 + tickToMs(chart.tempoMap, step.tick, chart.ppq);
      return [{ kind: 'on', midi, velocity: 80, timeMs: at, source: 'test' }, { kind: 'off', midi, velocity: 0, timeMs: at + 80, source: 'test' }];
    });
    const heard = [...keys.flatMap((key) => [...mode.advance(key.timeMs), ...mode.handle(key)]), ...mode.advance(60_000)];
    s.push(heard, chart);
    expect(s.performance!.slips).toBeGreaterThan(20);
    s.presses = keys.filter((k) => k.kind === 'on').map((k) => ({ midi: k.midi, timeMs: k.timeMs, ms: k.timeMs - 1000 }));
    s.keys = { keys: keys.map((k) => ({ ...k, timeMs: k.timeMs - 1000 })) };
    const { outcome } = s.outcomeOf(chart, false);
    expect(outcome).toBe('perfect');
    // ft_1_67.AC11: the pass of the piece is that run's too
    const live = heard.find((e) => e.type === 'PieceCompleted')!.result;
    expect(live.firstTryCorrect).toBeLessThan(44);
    expect(s.resultOf(live)).toMatchObject({ chartId: live.chartId, notes: 64, firstTryCorrect: 64, accuracy: 1 });
    await s.finish(outcome);
    expect(s.shownNumbers).toMatchObject({ right: 64, judged: 64, bars: [], medal: 'gold' });
    expect(kept.progress.spots).toBeUndefined();
    // nothing of the offset is saved
    expect(kept.progress.performance?.tests?.[0]).toEqual({ day: '2000-01-05', percent: 100, steps: 64, right: 64, slips: 0, recovered: 0, recoverable: 0, counts: true, medal: 'gold', bars: [] });
  });
});

describe('the barline flies only when the stage medal is won or raised (ft_1_67 rule 8, AC9)', () => {
  const performance = (medal: 'bronze' | 'silver', days: { day: string; medal: 'gold' | 'silver' | 'bronze' }[]): LearnProgress => ({
    ...START_PROGRESS, lastDay: days.at(-1)!.day, performance: { medal, days, lastDay: days.at(-1)!.day },
  });
  const ended = async (s: PerformanceSession, wrong: readonly number[] = [], hinted = false) => {
    play(s, wrong);
    const { outcome } = s.outcomeOf(unrollRepeats(s.chart).chart, hinted);
    await s.finish(outcome);
    return s;
  };

  it('ft_1_67.AC9 the first counted run wins the stage: the barline flies from nothing', async () => {
    const s = await ended(open().session());
    expect([s.learned, s.barlineBefore]).toEqual([true, null]);
  });

  it('ft_1_67.AC9 a run that raises bronze to silver flies the barline from bronze', async () => {
    const s = await ended(open(performance('bronze', [{ day: '2000-01-04', medal: 'silver' }])).session());
    expect([s.learned, s.barlineBefore]).toEqual([true, 'bronze']);
  });

  it('ft_1_67.AC9 a counted run that keeps the medal does not fly it', async () => {
    const s = await ended(open(performance('bronze', [{ day: '2000-01-05', medal: 'bronze' }])).session(), [5]);
    expect(s.learned).toBe(false);
  });

  it('ft_1_67.AC9 a run that does not count, or one with note names shown, flies nothing', async () => {
    const uncounted = await ended(open().session(), [2, 6, 10]);
    expect(uncounted.learned).toBe(false);
    const hinted = await ended(open().session(), [], true);
    expect(hinted.learned).toBe(false);
  });
});
