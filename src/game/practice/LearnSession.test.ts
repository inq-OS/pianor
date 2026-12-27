// Covers ft_1_64.AC12 (over to Pulse), ft_1_67.AC6 (a Notes run clears the mistakes played right), ft_1_32.AC5 (the markers the practice screen draws), ft_1_32.AC7 (the confirmation play is measured), core_13.AC5 (the pace carried between runs).
import { TEMPO_RULES } from '../../core/learn/tempo';
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { WaitMode } from '../../core/judge/wait';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress } from '../../core/learn/progress';
import type { BarPlay } from '../../core/progression/practiceLog';
import { LearnSession, markersFor, type LearnProfile } from './LearnSession';

const miss = { tick: 480, track: 'rh', midi: 62 };
const play = (bar: number, misses: BarPlay['misses']): BarPlay => ({
  at: '1998-11-22T10:00:00Z', pieceId: 'p', bar, notes: 2, firstTry: 2 - misses.length, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses,
});
// a section chart of one bar: bar 3 of the piece
const section = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 62 }]);
const profile = (settings = DEFAULT_LEARN_SETTINGS, log = [play(3, [miss]), play(3, [miss])]) => ({ learnSettings: settings, practiceFor: () => log });

describe('markersFor', () => {
  it('finds the note of a section by the piece\'s bar', () => {
    expect([...markersFor(profile(), 'p', section, 3).keys()]).toEqual([1]);
    expect(markersFor(profile(), 'p', section, 0).size).toBe(0);
  });

  it('shows nothing with the markers off, and follows the player\'s threshold', () => {
    expect(markersFor(profile({ ...DEFAULT_LEARN_SETTINGS, markers: false }), 'p', section, 3).size).toBe(0);
    expect(markersFor(profile({ ...DEFAULT_LEARN_SETTINGS, markersFrom: 3 }), 'p', section, 3).size).toBe(0);
    expect(markersFor(profile({ ...DEFAULT_LEARN_SETTINGS, markersFrom: 1 }, [play(3, [miss])]), 'p', section, 3).size).toBe(1);
  });
});

describe('LearnSession', () => {
  // one bar of four quarter notes: grow 1, then its confirmation play, which is the whole piece
  const midis = [60, 62, 64, 65];
  const piece = chartWith(midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi })));

  function open(saved: LearnProgress = START_PROGRESS, learnSettings = DEFAULT_LEARN_SETTINGS) {
    const kept: { progress: LearnProgress; rounds: Parameters<NonNullable<LearnProfile['logRound']>>[0][] } = { progress: saved, rounds: [] };
    const profileOf: LearnProfile = {
      learnSettings, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
      saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
      logRound: (round) => { kept.rounds.push(round); return Promise.resolve(true); },
    };
    return { kept, session: () => LearnSession.open(profileOf, piece, '1998-11-22')! };
  }

  it('ft_1_32.AC32 says why a run is asked again: uneven, rushed, note names shown; nothing for one that counts or that a wrong key stopped', async () => {
    const chunk = { ...START_PROGRESS, step: 1, medals: ['gold' as const] };
    const run = async (saved: LearnProgress, times: number[], names = false, wrongAt?: number) => {
      const s = open(saved).session();
      const mode = new WaitMode(s.chart);
      times.forEach((timeMs, i) => {
        if (s.verdict.state === 'going') s.push(mode.handle({ kind: 'on', midi: midis[i]! + (i === wrongAt ? 1 : 0), velocity: 80, timeMs, source: 'test' }), s.chart);
      });
      const { state } = s.verdict;
      await s.finish(state === 'rushed' ? 'unsteady' : state === 'stopped' ? 'stopped' : s.outcomeOf(s.chart, names).outcome);
      return s.askedAgain;
    };
    expect(await run(chunk, [0, 500, 1000, 5000])).toEqual({ kind: 'uneven' });
    expect(await run({ ...chunk, bpm: [40] }, [0, 200, 400, 600])).toEqual({ kind: 'rushed' });
    expect(await run(chunk, [0, 500, 1000, 1500], true)).toEqual({ kind: 'names' });
    expect(await run(chunk, [0, 500, 1000, 1500])).toBeNull();
    expect(await run(chunk, [0, 500, 1000, 1500], false, 2)).toBeNull();
  });

  it('ft_1_32.AC28 loops a note missed in two runs, then asks the step again with its misses as they were', async () => {
    const { kept, session } = open();
    /** The run's keys as asked, the key at `wrong` (its place) played wrong first; the run ends there. */
    const run = async (wrong?: number) => {
      const s = session();
      const mode = new WaitMode(s.chart);
      const asked = s.chart.notes.map((n) => n.midi);
      asked.slice(0, wrong === undefined ? asked.length : wrong + 1).forEach((midi, i) =>
        s.push(mode.handle({ kind: 'on', midi: i === wrong ? midi + 1 : midi, velocity: 80, timeMs: i * 500, source: 'test' }), s.chart));
      expect(s.verdict.state).toBe(wrong === undefined ? 'perfect' : 'stopped');
      await s.finish(wrong === undefined ? s.outcomeOf(s.chart, false).outcome : 'stopped');
      return s;
    };
    await run(2);
    expect(session().run.kind).toBe('step');
    await run(2);
    const lap = session();
    expect(lap.run).toMatchObject({ kind: 'loop', loop: { tick: 960, clean: 0 } });
    expect(lap.chart.notes.map((n) => n.midi)).toEqual([62, 64, 65]);
    expect(lap.wholePiece).toBe(false);
    expect(lap.prizeFocus(lap.rewards())).toMatchObject({ bars: [], chunks: [], clef: false });
    await run(1); // a wrong key in a lap
    await run();
    expect(session().run.kind).toBe('loop');
    expect(kept.rounds).toEqual([]);
    await run();
    expect(session().run.kind).toBe('step');
    // core_24.AC6: the loop is kept once, as it ended
    expect(kept.rounds).toEqual([{ kind: 'note-loop', step: 'grow', piece: piece.id, asked: '960', of: 3, right: 2, wrong: 1, counted: true }]);
    expect(kept.progress).toMatchObject({ step: 0, misses: 2, medals: [] });
    await run();
    expect(kept.progress).toMatchObject({ step: 1, medals: ['silver'] });
  });

  it('ft_1_32.AC33 core_24.AC6 the loop of the hardest bar is kept as one of its own kind', async () => {
    const saved: LearnProgress = { ...START_PROGRESS, lastDay: '1998-11-22', loop: { tick: 0, from: 0, to: 960, clean: 1, laps: 1, bar: 0 } };
    const { kept, session } = open(saved);
    await session().finish('perfect');
    expect(kept.rounds).toEqual([{ kind: 'bar-loop', step: 'grow', piece: piece.id, asked: '0', of: 2, right: 2, wrong: 0, counted: true }]);
    expect(session().run.kind).toBe('step');
  });

  it('core_24.AC6 the loop of a step for one hand is kept with that hand', async () => {
    const both = midis.flatMap((midi, i) => [{ tick: i * 480, dur: 480, midi }, { tick: i * 480, dur: 480, midi: midi - 12, track: 'lh' }]);
    const twoHands = chartWith(both);
    const saved: LearnProgress = { ...START_PROGRESS, hands: 'bar', lastDay: '1998-11-22', loop: { tick: 960, from: 480, to: 1440, clean: 1, laps: 1 } };
    const rounds: string[] = [];
    const s = LearnSession.open({
      learnSettings: { ...DEFAULT_LEARN_SETTINGS, hands: 'bar' }, learnProgressOf: () => saved, practiceFor: () => [], recordFor: () => undefined,
      saveLearnProgress: () => Promise.resolve(true), logRound: (round) => { rounds.push(round.asked!); return Promise.resolve(true); },
    }, twoHands, '1998-11-22')!;
    expect(s.run.step.hand).toBe('RH');
    await s.finish('perfect');
    expect(rounds).toEqual(['960 RH']);
  });

  it('ft_1_32.AC28 loops nothing with the loop switched off, and drops one going on', async () => {
    const loop = { tick: 960, from: 480, to: 1440, clean: 0, laps: 1 };
    const saved = { ...START_PROGRESS, lastDay: '1998-11-22', misses: 2, loop, missed: [{ tick: 480, runs: 1 }] };
    const off = open(saved, { ...DEFAULT_LEARN_SETTINGS, noteLoop: false });
    const s = off.session();
    expect(s.run.kind).toBe('step');
    await s.finish('stopped');
    expect(off.kept.progress.loop).toBeUndefined();
    expect(off.kept.progress.missed).toBeUndefined();
    expect(open(saved).session().run.kind).toBe('loop');
  });

  /** Play the run's notes at the times given through a Wait judge into the session. */
  function playRun(session: LearnSession, times: readonly number[]) {
    const mode = new WaitMode(session.chart);
    times.forEach((timeMs, i) => session.push(mode.handle({ kind: 'on', midi: midis[i]!, velocity: 80, timeMs, source: 'test' }), session.chart));
    return session.outcomeOf(session.chart, false);
  }

  it('core_13.AC5 starts a run from the pace carried over before it has three keys, and carries its own pace on', () => {
    const { session } = open();
    const run = session();
    expect(run.paceToCarry).toBeNull();
    run.carriedBpm = 75;
    playRun(run, [0]);
    expect(run.pace?.beatMs).toBe(800); // 75 BPM: before the run has a pace of its own
    expect(run.paceToCarry).toBe(75);
    const next = session();
    next.carriedBpm = 75;
    playRun(next, [0, 500, 1000]);
    expect(next.paceToCarry).toBe(120); // its own pace, three keys a half second apart
  });

  it('core_13.AC5 a song that ends in a slower part starts its next play at the pace of its first tempo', () => {
    const song = { ...piece, tempoMap: [{ tick: 0, bpm: 120 }, { tick: 960, bpm: 60 }] };
    const run = open().session();
    const mode = new WaitMode(song);
    [0, 500, 1000, 2000].forEach((timeMs, i) => run.push(mode.handle({ kind: 'on', midi: midis[i]!, velocity: 80, timeMs, source: 'test' }), song));
    expect(run.pace?.beatMs).toBeCloseTo(1000);
    expect(run.paceToCarry).toBe(120);
  });

  it('ft_1_64.AC12 the first chunk confirmed goes on to Pulse, and its last growing step does not', async () => {
    const two = chartWith(Array.from({ length: 32 }, (_, i) => ({ tick: i * 480, dur: 480, midi: midis[i % 4]! })));
    const kept = { progress: { ...START_PROGRESS, step: 3, lastDay: '1998-11-22' } as LearnProgress };
    const profileOf: LearnProfile = {
      learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
      saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
    };
    // a piece that is not the piece in hand is learned in Notes alone, its next prize lit as ever
    const alone = LearnSession.open({ ...profileOf, learnProgressOf: () => ({ ...kept.progress, step: 4 }), saveLearnProgress: () => Promise.resolve(true) }, two, '1998-11-22')!;
    await alone.finish('perfect', 100);
    expect(alone.nextLayer).toBe('notes');
    expect(alone.prizeFocus(alone.rewards()).bars).not.toEqual([]);
    const next: string[] = [];
    for (let i = 0; i < 2; i++) {
      const s = LearnSession.open(profileOf, two, '1998-11-22')!;
      s.takesTurns = true;
      await s.finish('perfect', 100);
      next.push(`${s.nextLayer} ${kept.progress.step}`);
      // the confirmed chunk stays in view and nothing of Notes is lit while the screen goes over to Pulse
      if (i === 1) expect(s.prizeFocus(s.rewards())).toEqual({ chunk: 0, bars: [], chunks: [], clef: false });
    }
    expect(next).toEqual(['notes 4', 'pulse 5']);
  });

  it('does not measure a growing step, measures the confirmation play, and asks an uneven one again', async () => {
    const { kept, session } = open();
    const grow = session();
    expect(grow.run.step.kind).toBe('grow');
    expect(playRun(grow, [0, 100, 2000, 2100])).toEqual({ outcome: 'perfect' });
    await grow.finish('perfect');

    const uneven = session();
    expect(uneven.run.step.kind).toBe('confirm');
    expect(uneven.wholePiece).toBe(true);
    const wobbled = playRun(uneven, [0, 300, 2300, 2600]);
    expect(wobbled).toEqual({ outcome: 'unsteady' });
    await uneven.finish(wobbled.outcome);
    expect(kept.progress).toMatchObject({ step: 1, misses: 0 });
    // the uneven run's measures are kept too, for the stats (ft_1_32.AC8)
    expect(kept.progress.tests).toEqual([expect.objectContaining({ day: '1998-11-22', step: 1, steady: false, halts: 1 })]);

    const even = session();
    const counted = playRun(even, [0, 1000, 2000, 3000]);
    expect(counted).toEqual({ outcome: 'perfect', bpm: 60 });
    await even.finish(counted.outcome, counted.bpm);
    expect(even.learned).toBe(false); // the whole piece is asked three times in a row
    expect(even.baseline).toBe(60);
    expect(kept.progress.tests).toHaveLength(2);
    expect(kept.progress.tests![1]).toEqual({ day: '1998-11-22', step: 1, bpm: 60, sd: 0, mad: 0, drift: 0, halts: 0, steady: true, kind: 'confirm', firstBar: 0, bars: [100] });
    for (let run = 2; run <= 3; run++) {
      const again = session();
      const played = playRun(again, [0, 1000, 2000, 3000]);
      await again.finish(played.outcome, played.bpm);
    }
    expect(kept.progress).toMatchObject({ step: 2, bpm: [60, 60, 60] });
    expect(session()).toBeNull();
  });

  it('ft_1_67.AC6 a run played right clears the Notes mistakes of its notes, one stopped at a wrong key only those before it', async () => {
    const spots = [0, 480, 960].map((tick) => ({ bar: 0, tick, stage: 'notes' as const, count: 2 }));
    const { kept, session } = open({ ...START_PROGRESS, spots });
    const stopped = session();
    const mode = new WaitMode(stopped.chart);
    [60, 100].forEach((midi, i) => stopped.push(mode.handle({ kind: 'on', midi, velocity: 80, timeMs: i * 500, source: 'test' }), stopped.chart));
    await stopped.finish('stopped');
    expect(kept.progress.spots).toEqual(spots.slice(1));
    const named = session();
    named.namesShown();
    playRun(named, [0, 500, 1000, 1500]);
    await named.finish('hinted');
    expect(kept.progress.spots).toEqual(spots.slice(1));
    const right = session();
    await right.finish(playRun(right, [0, 500, 1000, 1500]).outcome);
    expect(kept.progress.spots).toBeUndefined();
  });

  it('ft_0_10.AC16 a confirmation play that counts though uneven pays its part by the pace it was played at, as an even one does', async () => {
    const earned = async (before: readonly number[], times: readonly number[]) => {
      const { session } = open();
      await session().finish('perfect');
      for (const run of [before, times, times, times]) {
        const s = session(), { outcome, bpm } = playRun(s, run);
        await s.finish(outcome, bpm);
        if (s.earned > 0) return s.earned;
      }
      return 0;
    };
    const slow = [0, 4000, 8000, 12000], uneven = [0, 1200, 9200, 10400];
    expect(await earned(slow, slow)).toBeGreaterThan(0);
    expect(await earned(uneven, uneven)).toBeLessThanOrEqual(await earned([0, 500, 1000, 1500], [0, 500, 1000, 1500]) - 1);
  });

  it('keeps the pace of the run that learned the piece', async () => {
    const { kept, session } = open({ ...START_PROGRESS, step: 1, wholeStreak: 2, lastDay: '1998-11-22', bpm: [60, 60] });
    const last = session();
    const played = playRun(last, [0, 800, 1600, 2400]);
    expect(played).toEqual({ outcome: 'perfect', bpm: 75 });
    await last.finish(played.outcome, played.bpm);
    expect(last.learned).toBe(true);
    expect(kept.progress.bpm?.at(-1)).toBe(75);
  });

  it('ft_1_31.AC9 counts the plays of the whole piece that end the learning', async () => {
    expect(open({ ...START_PROGRESS }).session().plays).toEqual({ done: 0, of: 3 });
    const last = open({ ...START_PROGRESS, step: 1, wholeStreak: 2, lastDay: '1998-11-22' }).session();
    expect(last.plays).toEqual({ done: 2, of: 3 });
    await last.finish('perfect', 75);
    expect(last.plays).toEqual({ done: 3, of: 3 });
  });

  it('still has the run that learned the piece once it is learned, for the screen drawn again under its end', async () => {
    const { session } = open({ ...START_PROGRESS, step: 1, wholeStreak: 2, lastDay: '1998-11-22' });
    const last = session();
    const run = last.run;
    await last.finish('perfect', 75);
    expect(last.learned).toBe(true);
    expect(last.run).toEqual(run);
  });

  it('ft_1_32.AC2 the last play of the whole piece is won with a slip, its fix not read as a stop; with one slip more it is played to its end and asked again', async () => {
    const { kept, session } = open({ ...START_PROGRESS, step: 1, wholeStreak: 2, medals: ['gold'], lastDay: '1998-11-22' });
    const press = (run: LearnSession, keys: readonly (readonly [number, number])[]) => {
      const mode = new WaitMode(run.chart);
      return keys.map(([midi, timeMs]) => run.push(mode.handle({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' }), run.chart)).at(-1)!;
    };
    const twice = session();
    expect(press(twice, [[60, 0], [61, 800], [62, 1000], [63, 1800], [64, 2000], [65, 2800]])).toEqual({ state: 'flawed', slips: 2 });
    const tooMany = twice.outcomeOf(twice.chart, false);
    expect(tooMany).toEqual({ outcome: 'stopped' });
    await twice.finish(tooMany.outcome);
    expect(kept.progress).toMatchObject({ step: 1, wholeStreak: 2, misses: 1 });
    const once = session();
    press(once, [[60, 0], [62, 800], [61, 1600], [64, 5600], [65, 6400]]);
    const counted = once.outcomeOf(once.chart, false);
    expect(counted).toEqual({ outcome: 'slipped', bpm: 75 });
    await once.finish(counted.outcome, counted.bpm);
    expect(once.learned).toBe(true);
    expect(kept.progress).toMatchObject({ bpm: [75], medals: ['gold', 'silver'] });
  });

  it('ft_1_32.AC4 a bar the profile keeps gold in this sitting shines on', () => {
    const { kept, session } = open({ ...START_PROGRESS, step: 2, wholeStreak: 3, medals: ['silver'], lastDay: '1998-11-22', learnedAt: '1998-11-20T10:00:00.000Z', clef: 'silver' });
    kept.progress = { ...kept.progress, step: 1 };
    const again = session();
    expect(again.rewards().chunks[0]!.quarters).toEqual(['silver']);
    kept.progress = { ...kept.progress, gold: [0] };
    expect(again.rewards().chunks[0]!.quarters).toEqual(['gold']);
  });

  it('ft_1_32.AC19 the prizes stay on the staff at the moment the piece is learned, the clef earned and nothing more aimed at', async () => {
    const { session } = open({ ...START_PROGRESS, step: 1, wholeStreak: 2, lastDay: '1998-11-22' });
    const last = session();
    expect(last.prizeFocus(last.rewards()).clef).toBe(true);
    const played = playRun(last, [0, 800, 1600, 2400]);
    await last.finish(played.outcome, played.bpm);
    const rewards = last.rewards();
    expect(rewards.piece).not.toBeNull();
    expect(last.prizeFocus(rewards)).toEqual({ chunk: 0, bars: [], chunks: [], clef: false });
  });

  it('ft_1_32.AC12 with hands apart, a bar is played by the right hand, the left hand, then both', async () => {
    const notes = [0, 1].flatMap((bar) => [{ tick: bar * 1920, dur: 480, midi: 64, track: 'rh' }, { tick: bar * 1920, dur: 480, midi: 48, track: 'lh' }]);
    notes.push({ tick: 1920, dur: 1920, midi: 52, track: 'bk' });
    const twoHands = chartWith(notes);
    const kept = { progress: START_PROGRESS };
    const profileOf: LearnProfile = {
      learnSettings: { ...DEFAULT_LEARN_SETTINGS, handsApart: true }, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
      saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
    };
    const hands: (string | undefined)[] = [];
    for (let run = 0; run < 3; run++) {
      const now = LearnSession.open(profileOf, twoHands, '1998-11-22')!;
      hands.push(now.run.step.hand);
      expect(now.run).toMatchObject({ firstBar: 0, lastBar: 0 });
      await now.finish('perfect');
    }
    expect(hands).toEqual(['RH', 'LH', undefined]);
  });

  it('ft_1_32.AC24 a learned piece opened from Kiur is learned again from the first step; from the piano it plays in full', async () => {
    const learned: LearnProgress = { ...START_PROGRESS, step: 2, lastDay: '1998-11-21', stepBars: 1 as const, handsApart: false, medals: ['gold' as const, 'silver' as const], learnedAt: '1998-11-21T10:00:00.000Z' };
    const kept = { progress: learned };
    const profileOf: LearnProfile = {
      learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
      saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
    };
    expect(LearnSession.open(profileOf, piece, '1998-11-22')).toBeNull();
    const again = LearnSession.open(profileOf, piece, '1998-11-22', undefined, true)!;
    expect(again).not.toBeNull();
    expect(again.run).toMatchObject({ kind: 'step', firstBar: 0, lastBar: 0 });
    expect(again.halfway).toBe(false);
    expect(again.learned).toBe(false);
    // the prize column keeps the clef won before while the piece is learned again, as the book does (rule 23)
    expect(again.rewards().piece).toBe('silver');
    // nothing is kept until a run is played: leaving at once leaves the piece as it was
    expect(kept.progress).toBe(learned);
    await again.finish('perfect');
    expect(kept.progress).toMatchObject({ step: 1, learnedAt: learned.learnedAt, clef: 'silver' });
    // learned again with runs that did not count: the clef stays at the one won before
    const last = LearnSession.open(profileOf, piece, '1998-11-22', undefined, true)!;
    for (let run = 0; run < 6; run++) await last.finish('stopped');
    for (let run = 0; run < 3; run++) await last.finish('perfect');
    expect(last.learned).toBe(true);
    expect(last.rewards().piece).toBe('silver');
  });

  it('counts nothing with note names shown', () => {
    expect(open().session().outcomeOf(piece, true)).toEqual({ outcome: 'hinted' });
  });

  it('ft_1_32.AC3 counts nothing when note names were shown at any moment of the run, even turned off before its end', () => {
    const run = open().session();
    run.namesShown();
    // the names were turned off again: no note of the run was judged with them, and still the run does not count
    expect(playRun(run, [0, 500, 1000, 1500])).toEqual({ outcome: 'hinted' });
  });

  it('ft_1_32.AC2 a piece in progress keeps its step size when the setting changes; a new piece takes the setting', async () => {
    const eight = chartWith(Array.from({ length: 8 }, (_, bar) => ({ tick: bar * 1920, dur: 480, midi: 60 + bar })));
    const kept = { progress: START_PROGRESS, settings: DEFAULT_LEARN_SETTINGS };
    const profileOf: LearnProfile = {
      get learnSettings() { return kept.settings; }, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
      saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
    };
    const first = LearnSession.open(profileOf, eight, '1998-11-22')!;
    await first.finish('perfect'); // bar 1 done: the next step is bars 1-2
    kept.settings = { ...DEFAULT_LEARN_SETTINGS, stepBars: 2 };
    const again = LearnSession.open(profileOf, eight, '1998-11-22')!;
    expect(again.run).toMatchObject({ firstBar: 0, lastBar: 1, step: { kind: 'grow' } });
    expect(kept.progress.stepBars).toBe(1);
    kept.progress = START_PROGRESS; // a piece not started takes the setting: its first step is two bars
    expect(LearnSession.open(profileOf, eight, '1998-11-22')!.run).toMatchObject({ firstBar: 0, lastBar: 1 });
  });

  it('ft_1_32.AC4 keeps when the piece was learned, and its learning runs never raise a bar to gold', async () => {
    const { kept, session } = open();
    const learning = session();
    await learning.finish('stopped');
    await learning.finish('perfect'); // grow: bar 1, silver for the stopped run
    const clock = new Date('1998-11-22T10:05:00Z');
    const last = LearnSession.open({
      learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => kept.progress, recordFor: () => undefined,
      practiceFor: () => [0, 1, 2].map((i) => ({ ...play(0, []), at: `1998-11-22T10:0${i}:00Z` })),
      saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
    }, piece, '1998-11-22', () => clock)!;
    await last.finish('perfect');
    await last.finish('perfect');
    await last.finish('perfect'); // the confirmation play, three times in a row: learned
    expect(kept.progress.learnedAt).toBe('1998-11-22T10:05:00.000Z');
    // the bar's three perfect plays were learning runs, before it was learned: they do not raise it to gold
    expect(last.rewards().piece).toBe('silver');
  });

  it('ft_1_32.AC11 stops a step run that speeds up beyond the baseline, at most as often as an uneven run is asked again', async () => {
    const { kept, session } = open({ ...START_PROGRESS, lastDay: '1998-11-22', bpm: [60] });
    const fast = [0, 1000, 1500, 2000]; // two quarter notes at 60, then at 120
    for (let ask = 1; ask <= TEMPO_RULES.asks; ask++) {
      const run = session();
      expect(run.rushStops).toBe(true);
      const mode = new WaitMode(run.chart);
      fast.forEach((timeMs, i) => run.push(mode.handle({ kind: 'on', midi: midis[i]!, velocity: 80, timeMs, source: 'test' }), run.chart));
      expect(run.verdict).toEqual({ state: 'rushed' });
      await run.finish('unsteady');
      expect(kept.progress).toMatchObject({ step: 0, unsteady: ask }); // nothing lost, nothing counted
    }
    // asked as often as the rule allows: the run counts at any speed, so the student is never held at a step
    const third = session();
    expect(third.rushStops).toBe(false);
    const mode = new WaitMode(third.chart);
    fast.forEach((timeMs, i) => third.push(mode.handle({ kind: 'on', midi: midis[i]!, velocity: 80, timeMs, source: 'test' }), third.chart));
    expect(third.verdict).toEqual({ state: 'perfect' });
  });

  it('ft_1_32.AC17 measures the run while it is played: no tempo before three notes, then the pace, spread and wobble so far', () => {
    const run = open().session();
    expect(run.liveTempo).toBeNull();
    const mode = new WaitMode(run.chart);
    const press = (i: number, timeMs: number) => run.push(mode.handle({ kind: 'on', midi: midis[i]!, velocity: 80, timeMs, source: 'test' }), run.chart);
    press(0, 0);
    press(1, 1000);
    expect(run.liveTempo).toBeNull();
    press(2, 2000);
    expect(run.liveTempo).toMatchObject({ bpm: 60, spread: 0, robust: 0 });
    press(3, 3600);
    expect(run.liveTempo!.spread).toBeGreaterThan(0);
  });

  it('ft_1_32.AC11 never stops for speed before a baseline tempo is measured', () => {
    expect(open().session().rushStops).toBe(false);
  });

  it('ft_1_32.AC12 with hands apart chosen, a new two-hand piece starts with the right hand alone, on its own staff', async () => {
    const both = chartWith([{ tick: 0, dur: 480, midi: 64 }, { tick: 0, dur: 480, midi: 48, track: 'lh' }, { tick: 480, dur: 1440, midi: 65 }]);
    const kept = { progress: START_PROGRESS };
    const profileOf: LearnProfile = {
      learnSettings: { ...DEFAULT_LEARN_SETTINGS, handsApart: true }, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
      saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
    };
    const session = LearnSession.open(profileOf, both, '1998-11-22')!;
    expect(session.run.step.hand).toBe('RH');
    expect(session.chart.tracks.filter((t) => t.role === 'play').map((t) => t.hand)).toEqual(['RH']);
    // ft_1_32.AC18 the left hand rests: its staff is drawn grey and not awaited
    expect(session.restingTracks).toEqual(both.tracks.filter((t) => t.hand === 'LH').map((t) => t.id));
    await session.finish('perfect');
    expect(kept.progress.hands).toBe('bar');
    expect(LearnSession.open(profileOf, both, '1998-11-22')!.run.step.hand).toBe('LH');
  });
});

