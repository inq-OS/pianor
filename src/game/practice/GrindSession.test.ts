// Covers ft_1_67.AC7: the grind of the counted mistakes on the practice screen's session.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { buildSteps } from '../../core/judge/steps';
import { WaitMode } from '../../core/judge/wait';
import type { GrindState } from '../../core/learn/grind';
import { START_PULSE } from '../../core/learn/pulse';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress } from '../../core/learn/progress';
import type { Spot, SpotStage } from '../../core/learn/spots';
import { GrindSession } from './GrindSession';
import type { LearnProfile } from './LearnSession';

/** Four bars of quarter notes at 120 BPM as written. */
const piece = chartWith(Array.from({ length: 16 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })));
const spot = (bar: number, beat: number, stage: SpotStage, count = 1): Spot => ({ bar, tick: (4 * bar + beat) * 480, stage, count });

function open(spots: Spot[]) {
  const kept: { progress: LearnProgress } = { progress: { ...START_PROGRESS, spots } };
  const profile: LearnProfile = {
    learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
    saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
  };
  return { kept, session: (state?: GrindState, from?: SpotStage) => GrindSession.open(profile, piece, { state, from }) };
}

/** Play the lap to its end in time, with a wrong key before step `wrongBefore`, and finish it. */
async function playLap(s: GrindSession, wrongBefore?: number): Promise<void> {
  const mode = new WaitMode(s.chart);
  const quarterMs = 60000 / s.clickBpm;
  buildSteps(s.chart).forEach((step, i) => {
    const time = 1000 + (step.tick / 480) * quarterMs;
    if (i === wrongBefore) s.push(mode.handle({ kind: 'on', midi: 100, velocity: 80, timeMs: time - 20, source: 'test' }), s.chart);
    for (const n of step.noteIndices) s.push(mode.handle({ kind: 'on', midi: s.chart.notes[n]!.midi, velocity: 80, timeMs: time, source: 'test' }), s.chart);
  });
  await s.finish(s.outcomeOf(s.chart, false).outcome);
}

describe('GrindSession', () => {
  it('ft_1_67.AC7 a piece with no mistake counted has nothing to grind', () => {
    expect(open([]).session()).toBeNull();
  });

  it('ft_1_67.AC7 a Notes mistake held twice in a row is saved as cleared and the next one comes up; a wrong key starts the count again', async () => {
    const { kept, session } = open([spot(1, 1, 'notes', 2), spot(2, 1, 'pulse')]);
    let s = session()!;
    expect(s.tempoRun).toMatchObject({ firstBar: 1, lastBar: 1, landing: true, click: false });
    expect(s.waits).toBe(false);
    await playLap(s);
    expect(s.rings).toEqual({ held: 1, of: 2 });
    s = session(s.next)!;
    await playLap(s, 1);
    expect(s.wrongKeyBars).toEqual([1]);
    expect(s.rings).toEqual({ held: 0, of: 2 });
    expect(kept.progress.spots).toHaveLength(2);
    for (let lap = 0; lap < 2; lap++) {
      s = session(s.next)!;
      await playLap(s);
    }
    expect(s.rings).toEqual({ held: 2, of: 2 });
    expect(s.chips.map((c) => c.cleared)).toEqual([true, false]);
    expect(kept.progress.spots).toEqual([spot(2, 1, 'pulse')]);
    expect(s.learned).toBe(false);
    expect(session(s.next)!.stage).toBe('pulse');
  });

  it('ft_1_67.AC7 a Tempo mistake waits for its start, rises to Performance\'s tempo as laps hold, and the last one cleared ends the visit', async () => {
    const { kept, session } = open([spot(1, 1, 'notes'), spot(2, 2, 'tempo', 4)]);
    let s = session(undefined, 'tempo')!;
    expect(s.stage).toBe('tempo');
    expect(s.waits).toBe(true);
    const from = s.percent;
    await playLap(s);
    expect(s.rampsUp).toBe(true);
    s = session(s.next)!;
    expect(s.waits).toBe(false);
    expect(s.percent).toBeGreaterThan(from);
    expect(s.percent).toBe(s.context.target);
    await playLap(s);
    expect(kept.progress.spots).toEqual([spot(1, 1, 'notes')]);
    for (let lap = 0; lap < 2; lap++) {
      s = session(s.next)!;
      await playLap(s);
    }
    expect(s.learned).toBe(true);
    // opened again from there, as after Settings, there is nothing to work on
    expect(session(s.next)).toBeNull();
    expect(kept.progress.spots ?? []).toEqual([]);
  });

  it('ft_1_64.AC6 a Pulse mistake is cleared by even laps also when the last Pulse run was at an odd pace', async () => {
    const { kept, session } = open([spot(2, 1, 'pulse')]);
    const odd = { day: '2000-01-03', step: 0, kind: 'whole' as const, firstBar: 0, bpm: 300, spread: 30, drift: 0, stops: 0, counts: false, bars: [] };
    kept.progress = { ...kept.progress, pulse: { ...START_PULSE, bpm: 100, tests: [odd] } };
    let s = session()!;
    await playLap(s);
    s = session(s.next)!;
    await playLap(s);
    expect(s.learned).toBe(true);
  });

  it('a lap with note names shown or a key lit counts for nothing', async () => {
    const { kept, session } = open([spot(1, 1, 'notes')]);
    const s = session()!;
    s.lit = true;
    await playLap(s);
    expect(s.next).toEqual(s.state);
    expect(kept.progress.spots).toHaveLength(1);
  });
});
