// Covers ft_1_67.AC6 (a Pulse run writes the piece's mistakes), ft_1_64.AC6 (the lane runs on the clock that judges), ft_1_64.AC7 (a run kept with the piece's progress), ft_1_64.AC9 (the help click), ft_1_64.AC12 (back to Notes), ft_1_64 rule 12.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { buildSteps } from '../../core/judge/steps';
import { WaitMode } from '../../core/judge/wait';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress, type LearnSettings } from '../../core/learn/progress';
import { PULSE_RULES } from '../../core/learn/pulse';
import { PULSE_LOOP_RULES } from '../../core/learn/pulseLoop';
import type { LearnProfile } from './LearnSession';
import { PulseSession } from './PulseSession';

/** Eight bars of quarter notes at 120 BPM as written: two chunks, then the whole piece. */
const piece = chartWith(Array.from({ length: 32 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })));

function open(saved: LearnProgress = { ...START_PROGRESS, bpm: [120] }, settings: LearnSettings = DEFAULT_LEARN_SETTINGS) {
  const kept = { progress: saved }, rounds: object[] = [];
  const profile: LearnProfile = {
    learnSettings: settings, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined, logRound: (round) => { rounds.push(round); return Promise.resolve(true); },
    saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
  };
  return { kept, rounds, session: () => PulseSession.open(profile, piece, '2000-01-05')! };
}

/** The run's steps played at `quarterMs` a quarter, `late` steps moved, an optional wrong key before a step. */
function playRun(session: PulseSession, quarterMs: number, late: Record<number, number> = {}, wrongBefore?: number) {
  const chart = session.chart;
  const mode = new WaitMode(chart);
  buildSteps(chart).forEach((step, i) => {
    const at = 1000 + (step.tick / 480) * quarterMs + (late[i] ?? 0);
    if (i === wrongBefore) session.push(mode.handle({ kind: 'on', midi: 100, velocity: 80, timeMs: at - 20, source: 'test' }), chart);
    for (const n of step.noteIndices) session.push(mode.handle({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs: at, source: 'test' }), chart);
  });
  return session.outcomeOf(chart, false);
}

describe('PulseSession', () => {
  it('ft_1_64.AC7 plays the first chunk, both hands, and keeps an even run with the piece\'s learning progress', async () => {
    const { kept, session } = open();
    const s = session();
    expect([s.run.firstBar, s.run.lastBar, s.run.step.kind]).toEqual([0, 3, 'confirm']);
    const { outcome } = playRun(s, 500);
    expect(outcome).toBe('perfect');
    await s.finish(outcome);
    expect(kept.progress.pulse).toMatchObject({ step: 1, units: ['gold', 'gold', 'gold', 'gold'], chunks: ['gold'] });
    expect(kept.progress.bpm).toEqual([120]); // Notes' own progress stays as it was
    expect(session().run.firstBar).toBe(4);
  });

  it('ft_1_64.AC12 a chunk due inside Notes goes back to Notes once it counted, or after its tries of the day; opened ahead of Notes it stays', async () => {
    // Notes has confirmed the first chunk: four growing steps and the confirmation play
    const due = { ...START_PROGRESS, bpm: [120], step: 5, lastDay: '2000-01-05' };
    const even = open(due).session();
    await even.finish(playRun(even, 500).outcome);
    expect([even.nextLayer, even.gaveWay]).toEqual(['notes', false]);
    // its rests stay in view, and nothing of Pulse is lit while the screen goes back to Notes
    expect(even.pulseFocus(even.pulseRewards())).toEqual({ chunk: 0, units: [], chunks: [], signature: false });
    const { session } = open(due);
    const layers: string[] = [], gave: boolean[] = [];
    for (let i = 0; i < PULSE_RULES.chunkTries; i++) {
      let s = session();
      // a lap of the hardest bars comes between the tries and is none (rule 19)
      while (s.run.loop) {
        await s.finish(playRun(s, 500).outcome);
        expect([s.nextLayer, s.gaveWay]).toEqual(['pulse', false]);
        s = session();
      }
      await s.finish(playRun(s, 500, { 5: 200 }).outcome);
      layers.push(s.nextLayer);
      gave.push(s.gaveWay);
    }
    expect(layers).toEqual([...Array<string>(PULSE_RULES.chunkTries - 1).fill('pulse'), 'notes']);
    expect(gave).toEqual(layers.map((layer) => layer === 'notes'));
    // names shown in every run they can be: each such run hides them in the next, which is a try, so the student is never held
    const named = open(due);
    let hidden = false, runs = 0, last = 'pulse';
    while (last === 'pulse' && runs < 50) {
      const s = named.session();
      if (s.run.loop) {
        await s.finish(playRun(s, 500).outcome);
        continue;
      }
      s.namesHidden = hidden;
      if (!s.namesHidden) s.namesShown();
      await s.finish(playRun(s, 500, { 5: 200 }).outcome);
      hidden = s.hidesNamesNext;
      last = s.nextLayer;
      runs++;
    }
    expect(runs).toBe(2 * PULSE_RULES.chunkTries);
    const ahead = open().session();
    await ahead.finish(playRun(ahead, 500).outcome);
    expect(ahead.nextLayer).toBe('pulse');
  });

  it('ft_1_64.AC7 waits for a wrong key, plays on, and the run does not count', async () => {
    const { kept, session } = open();
    const s = session();
    const { outcome } = playRun(s, 500, {}, 6);
    expect(s.verdict.state).toBe('flawed');
    await s.finish(outcome);
    expect(kept.progress.pulse).toMatchObject({ step: 0, uneven: 1 });
    expect(s.unevenBars).toEqual([1]);
  });

  it('ft_1_64.AC7 marks the uneven bar after the run, by the piece\'s bar', async () => {
    const { session } = open({ ...START_PROGRESS, bpm: [120], pulse: { step: 1, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: '2000-01-05', units: [], chunks: [] } });
    const s = session();
    expect(s.run.firstBar).toBe(4);
    await s.finish(playRun(s, 500, { 9: 200 }).outcome);
    expect(s.unevenBars).toEqual([6]);
  });

  it('ft_1_67.AC6 counts a wrong key under Notes at the piece\'s bar, and a later run played right clears it', async () => {
    const at4 = { step: 1, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: '2000-01-05', units: [], chunks: [] };
    const { kept, session } = open({ ...START_PROGRESS, bpm: [120], pulse: at4 });
    const flawed = session();
    await flawed.finish(playRun(flawed, 500, {}, 6).outcome);
    expect(kept.progress.spots).toEqual([{ bar: 5, tick: 22 * 480, stage: 'notes', count: 1 }]);
    const right = session();
    await right.finish(playRun(right, 500).outcome);
    expect(kept.progress.spots).toBeUndefined();
  });

  it('ft_1_67.AC6 a run with note names shown counts and clears no mistake', async () => {
    const spots = [{ bar: 0, tick: 0, stage: 'notes' as const, count: 2 }];
    const { kept, session } = open({ ...START_PROGRESS, bpm: [120], spots });
    const s = session();
    s.namesShown();
    await s.finish(playRun(s, 500, {}, 6).outcome);
    expect(kept.progress.spots).toEqual(spots);
  });

  it('ft_1_64 rule 12 colours each key on the clock that judges it, with an arrow, and runs the wave at that clock', () => {
    const { session } = open();
    const s = session();
    playRun(s, 500, { 6: 150 });
    const marks = new Map(s.marks().map((m) => [m.tick, m.mark]));
    expect(marks.get(480)).toEqual({ side: 'even', far: false, arrow: true });
    expect(marks.get(6 * 480)).toEqual({ side: 'late', far: false, arrow: true });
    expect(marks.get(0)).toBeUndefined(); // the first note is not judged
    expect(s.pace?.beatMs).toBeCloseTo(s.pulse!.quarterMs!, 6);
  });

  it('ft_1_64.AC6 locks onto a student 30% faster than the Notes baseline: every key green', () => {
    const { session } = open({ ...START_PROGRESS, bpm: [92] });
    const s = session();
    playRun(s, (60000 / 92) / 1.3);
    expect(s.marks().every((m) => m.mark.side === 'even')).toBe(true);
    expect(s.pulse?.counts).toBe(true);
  });

  it('counts nothing for a run with note names shown', async () => {
    const { kept, session } = open();
    const s = session();
    s.namesShown();
    await s.finish(playRun(s, 500).outcome);
    expect(kept.progress.pulse).toBeUndefined();
  });

  it('goes back once the run that wins the layer ends', async () => {
    const pulse = { step: 2, streak: 1, streakMedals: ['gold' as const], recall: false, uneven: 0, lastDay: '2000-01-05', units: [], chunks: [] };
    const { kept, session } = open({ ...START_PROGRESS, bpm: [120], pulse });
    const s = session();
    expect(s.wholePiece).toBe(true);
    await s.finish(playRun(s, 500).outcome);
    expect(s.learned).toBe(true);
    expect(kept.progress.pulse?.signature).toBe('gold');
    const again = session();
    await again.finish(playRun(again, 500).outcome);
    expect(again.learned).toBe(false);
  });

  it('ft_1_64.AC3 the last run of the whole piece wins the layer with one wrong key, in silver', async () => {
    const pulse = { step: 2, streak: 1, streakMedals: ['gold' as const], recall: false, uneven: 0, lastDay: '2000-01-05', units: [], chunks: [] };
    const { kept, session } = open({ ...START_PROGRESS, bpm: [120], pulse });
    const s = session();
    await s.finish(playRun(s, 500, {}, 6).outcome);
    expect(s.learned).toBe(true);
    expect(kept.progress.pulse).toMatchObject({ step: 3, signature: 'silver' });
    expect(s.wrongKeyBars).toEqual([1]);
  });

  it('ft_1_64.AC9 brings the click after the set number of uneven runs, at the pace they were played, and counts that run at bronze at most', async () => {
    const { kept, session } = open();
    for (let i = 0; i < PULSE_RULES.helpAfter; i++) {
      const s = session();
      expect(s.helped).toBe(false);
      await s.finish(playRun(s, 500, { 5: 200 }).outcome);
    }
    expect(kept.progress.pulse?.uneven).toBe(PULSE_RULES.helpAfter);
    const helped = session();
    expect(helped.helped).toBe(true);
    expect(helped.helpBpm).toBeCloseTo(120, 0);
    await helped.finish(playRun(helped, 500).outcome);
    expect(kept.progress.pulse).toMatchObject({ step: 1, uneven: 0, chunks: ['bronze'] });
    expect(kept.progress.pulse?.tests?.at(-1)).toMatchObject({ helped: true, medal: 'bronze' });
    // the next step begins without the click
    expect(session().helped).toBe(false);
  });

  it('ft_1_64.AC9 takes no help pace from runs whose every gap was the wait for a right key', () => {
    const test = (bpm: number) => ({ day: '2000-01-05', step: 0, kind: 'confirm' as const, firstBar: 0, bpm, spread: 0, drift: 0, stops: 0, counts: false, bars: [] });
    const at = (tests: ReturnType<typeof test>[]) => open({ ...START_PROGRESS, bpm: [120], pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 5, lastDay: '2000-01-05', units: [], chunks: [], bpm: 110, tests } }).session().helpBpm;
    expect(at([test(1), test(1), test(1)])).toBe(110);
    expect(at([test(1), test(96), test(1)])).toBe(96);
  });

  it('ft_1_64.AC17 a step that failed again and again brings its hardest bars alone, which paint and count nothing, and then the step again', async () => {
    const { kept, rounds, session } = open();
    for (let i = 0; i < PULSE_LOOP_RULES.after; i++) {
      const s = session();
      expect(s.run.kind).toBe('step');
      await s.finish(playRun(s, 500, { 10: 200 }).outcome);
    }
    const before = kept.progress.pulse!, lap = session();
    expect(lap.run).toMatchObject({ kind: 'loop', firstBar: 1, lastBar: 2, loop: { clean: 0, laps: 0 } });
    expect(lap.chart.bars).toHaveLength(2);
    // the whole piece stays on the staff, the lap's bars alone in ink
    expect(lap.shown.faint).toEqual([{ from: 0, to: 0 }, { from: 3, to: 7 }]);
    expect(lap.pulseFocus(lap.pulseRewards())).toMatchObject({ units: [], chunks: [], signature: false });
    // note names shown: no lap at all
    lap.namesShown();
    await lap.finish(playRun(lap, 500).outcome);
    expect(kept.progress.pulse).toEqual(before);
    const uneven = session();
    await uneven.finish(playRun(uneven, 500, { 5: 200 }).outcome);
    expect(uneven.unevenBars).toEqual([2]);
    const even = session();
    expect(even.run.loop).toMatchObject({ clean: 0, laps: 1 });
    await even.finish(playRun(even, 500).outcome);
    expect(kept.progress.pulse).toMatchObject({ step: 0, uneven: PULSE_LOOP_RULES.after, units: before.units });
    expect(kept.progress.pulse!.tests).toHaveLength(PULSE_LOOP_RULES.after);
    expect(rounds).toEqual([{ kind: 'pulse-loop', step: 'confirm', piece: piece.id, asked: '1', of: 2, right: 1, wrong: 1, counted: true }]);
    expect(session().run).toMatchObject({ kind: 'step', firstBar: 0, lastBar: 3 });
  });

  it('ft_1_64.AC17 a lap\'s notes are the first on the staff, in order, also where a tie leads into it, so what is lit and marked is what is judged', () => {
    // bar 3 begins with the end of a note tied over from bar 2
    const tied = chartWith([...piece.notes.map((n, i) => ({ tick: n.tick, dur: n.dur, midi: n.midi, ...(i === 7 ? { midi: 60, tieNext: true } : {}) }))]);
    const pulse = { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 5, lastDay: '2000-01-05', units: [], chunks: [], loop: { firstBar: 2, lastBar: 3, clean: 0, laps: 0 } };
    const profile: LearnProfile = { learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => ({ ...START_PROGRESS, pulse }), practiceFor: () => [], recordFor: () => undefined, saveLearnProgress: () => Promise.resolve(true) };
    const { chart, shown } = PulseSession.open(profile, tied, '2000-01-05')!;
    expect(chart.notes).toHaveLength(8);
    expect(shown.chart.notes.slice(0, 8).map((n) => [n.midi, n.tick - shown.offset])).toEqual(chart.notes.map((n) => [n.midi, n.tick]));
  });

  it('ft_1_64.AC17 never loops with the teacher\'s switch off, not even a loop begun before', async () => {
    const failing = { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 5, lastDay: '2000-01-05', units: [], chunks: [], loop: { firstBar: 1, lastBar: 2, clean: 0, laps: 0 } };
    const { kept, session } = open({ ...START_PROGRESS, bpm: [120], pulse: failing }, { ...DEFAULT_LEARN_SETTINGS, pulseLoop: false });
    for (let i = 0; i <= PULSE_LOOP_RULES.after; i++) {
      const s = session();
      expect(s.run.kind).toBe('step');
      await s.finish(playRun(s, 500, { 10: 200 }).outcome);
    }
    expect(kept.progress.pulse).not.toHaveProperty('failed');
  });

  it('ft_1_64.AC9 never brings the click with the teacher\'s switch off', async () => {
    const { session } = open({ ...START_PROGRESS, bpm: [120], pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 5, lastDay: '2000-01-05', units: [], chunks: [] } }, { ...DEFAULT_LEARN_SETTINGS, pulseHelp: false });
    expect(session().helped).toBe(false);
  });
});

