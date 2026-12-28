// Covers ft_1_35.AC2 (the fix lap and the resume), ft_1_35.AC3 (the walk), ft_1_35.AC6 (the final pass's silent click),
// ft_1_35.AC7 (a restart between runs loses nothing), ft_1_35.AC9 (XP only for an unbroken pass), ft_1_35.AC11 (the shared
// mistake record) on the practice screen's session.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { AUTOTRAIN_RULES } from '../../core/autotrain/rules';
import { startTempoProgress, type TempoProgress } from '../../core/autotrain/progress';
import { buildSteps } from '../../core/judge/steps';
import { WaitMode } from '../../core/judge/wait';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress } from '../../core/learn/progress';
import { START_PULSE } from '../../core/learn/pulse';
import { AutotrainSession } from './AutotrainSession';
import type { LearnProfile } from './LearnSession';

const DAY = '2000-01-10';

/** Four bars of quarter notes at 120 BPM as written. */
const piece = chartWith(Array.from({ length: 16 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })));

/** The player's last counted Pulse run of the piece was at 84 BPM: the first pass is at 70% (rule 3). */
const LEARNED: LearnProgress = { ...START_PROGRESS, pulse: { ...START_PULSE, bpm: 84 } };

function open(saved: LearnProgress = LEARNED) {
  const kept = { progress: saved };
  const profile: LearnProfile = {
    learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
    saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
  };
  /** The layer opened from its gate (`sitDown`), or the next run after a restart. */
  const session = (sitDown = false) => AutotrainSession.open(profile, piece, DAY, { lastPercent: null, sitDown })!;
  return { kept, session };
}

const withTempo = (tempo: TempoProgress): LearnProgress => ({ ...LEARNED, tempo });

/**
 * Play the run's steps at `quarterMs` a quarter (`late` moves a step's key, `slow` stretches every gap into a step), with an
 * optional wrong key before a step; `until` stops before that step (the screen stopped the run). Gives the director's stop
 * after each step.
 */
function playRun(s: AutotrainSession, quarterMs: number, o: { late?: Record<number, number>; slow?: (step: number) => number; wrongBefore?: number; until?: number } = {}) {
  const chart = s.chart;
  const mode = new WaitMode(chart);
  const stops: (string | null)[] = [];
  let at = 1000;
  buildSteps(chart).forEach((step, i) => {
    if (o.until !== undefined && i >= o.until) return;
    if (i > 0) at += ((step.tick - buildSteps(chart)[i - 1]!.tick) / 480) * quarterMs * (o.slow?.(i) ?? 1);
    const time = at + (o.late?.[i] ?? 0);
    if (i === o.wrongBefore) {
      s.push(mode.handle({ kind: 'on', midi: 100, velocity: 80, timeMs: time - 20, source: 'test' }), chart);
      stops.push(s.stop?.kind ?? null);
    }
    for (const n of step.noteIndices) s.push(mode.handle({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs: time, source: 'test' }), chart);
    stops.push(s.stop?.kind ?? null);
  });
  return stops;
}

/** A quarter at the run's tempo, in ms. */
const quarterOf = (s: AutotrainSession) => 60000 / s.clickBpm;

describe('AutotrainSession', () => {
  it('ft_1_35.AC9 ft_1_35.AC7 opens at the last Pulse run\'s share with the click and its count-in; a clean unbroken pass is kept and earns', async () => {
    const { kept, session } = open();
    const s = session(true);
    expect(s.tempoRun).toMatchObject({ kind: 'pass', firstBar: 0, lastBar: 3, percent: 70, click: true, countIn: true, clock: 'fixed', lane: false });
    expect(s.clickBpm).toBeCloseTo(84, 6);
    expect(s.countInOnly).toBe(false);
    expect(playRun(s, quarterOf(s)).every((stop) => stop === null)).toBe(true);
    const { outcome } = s.outcomeOf(s.chart, false);
    expect(outcome).toBe('perfect');
    expect(s.wholePiece).toBe(true);
    await s.finish(outcome);
    expect(kept.progress.tempo).toMatchObject({ pass: 70, counted: 1, held: [70, 70, 70, 70], lastDay: DAY, state: 'pass' });
    expect(kept.progress.pulse?.bpm).toBe(84); // Pulse's own progress stays as it was
    expect(s.unevenBars).toEqual([]);
  });

  it('ft_1_35.AC2 ft_1_35.AC7 a wrong key stops the pass once the right key is played; the fix lap is that bar and its landing note, kept through a restart', async () => {
    const { kept, session } = open();
    const s = session(true);
    const stops = playRun(s, quarterOf(s), { wrongBefore: 5, until: 6 });
    expect(stops.at(-2)).toBeNull(); // the wrong key alone stops nothing: the right key is waited for
    expect(stops.at(-1)).toBe('fix');
    expect(s.stop).toMatchObject({ kind: 'fix', bar: 1 });
    await s.finishStop();
    expect(s.wrongKeyBars).toEqual([1]);
    expect(kept.progress.tempo).toMatchObject({ state: 'fix', fix: { bar: 1, laps: 0, clean: 0 } });
    // ft_1_35.AC11 the wrong key is a Notes mistake at its spot in the shared record
    expect(kept.progress.spots).toEqual([{ bar: 1, tick: 2400, stage: 'notes', count: 1 }]);
    // the screen starts again: the fix lap, from the progress kept
    for (const sitDown of [false, true]) {
      const lap = session(sitDown);
      expect(lap.tempoRun).toMatchObject({ kind: 'fix', firstBar: 1, lastBar: 1, landing: true, percent: 70, click: true, countIn: true, lap: 1 });
      expect(lap.chart.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 60]); // bar 2 and the first note of bar 3
      expect(lap.wholePiece).toBe(false);
      expect(lap.shown.chart.notes.slice(0, 5).map((n) => n.tick)).toEqual([1920, 2400, 2880, 3360, 3840]);
      // ft_1_35 rule 15: the frame goes round the note that ends the lap, and the ticks still to make stand on the mark
      expect(lap.shown.only).toEqual({ from: 1920, to: 3840 });
      expect(lap.fixLaps).toEqual({ clean: 0, of: 2 });
    }
  });

  it('ft_1_35.AC2 a fix whose laps run out shows only the clean laps really made in a row', async () => {
    for (const [clean, lit, made] of [[0, false, 1], [0, true, 0], [1, false, 2]] as const) {
      const last: TempoProgress = { ...startTempoProgress(4, 70), state: 'fix', fix: { bar: 1, clean, wrongLaps: 0, laps: AUTOTRAIN_RULES.lapsMax - 1, waitNext: false }, current: { from: 1, bars: [true, null, null, null], fixed: [1], walked: [], rushed: [] }, lastDay: DAY };
      const { kept, session } = open(withTempo(last));
      const lap = session();
      playRun(lap, quarterOf(lap));
      lap.lit = lit;
      await lap.finish(lap.outcomeOf(lap.chart, false).outcome);
      expect(kept.progress.tempo).toMatchObject({ state: 'pass' });
      expect(lap.fixLaps).toEqual({ clean: made, of: 2 });
    }
  });

  it('ft_1_35.AC2 two clean laps end the fix, a lit lap does not count, and the pass goes on from the bar that failed with no XP', async () => {
    const fixing: TempoProgress = { ...startTempoProgress(4, 70), state: 'fix', fix: { bar: 1, clean: 0, wrongLaps: 0, laps: 0, waitNext: false }, current: { from: 1, bars: [true, null, null, null], fixed: [1], walked: [], rushed: [] }, lastDay: DAY };
    const { kept, session } = open(withTempo(fixing));
    const lapWith = async (lit: boolean) => {
      const lap = session();
      playRun(lap, quarterOf(lap));
      lap.lit = lit;
      await lap.finish(lap.outcomeOf(lap.chart, false).outcome);
    };
    await lapWith(true);
    expect(kept.progress.tempo?.fix).toMatchObject({ clean: 0, laps: 1 });
    await lapWith(false);
    expect(session().fixLaps).toEqual({ clean: 1, of: 2 });
    const ending = session();
    playRun(ending, quarterOf(ending));
    await ending.finish(ending.outcomeOf(ending.chart, false).outcome);
    expect(ending.fixLaps).toEqual({ clean: 2, of: 2 }); // the lap that ends the fix shows every tick made
    expect(kept.progress.tempo).toMatchObject({ state: 'pass', current: { from: 1 } });
    const resumed = session();
    expect(resumed.tempoRun).toMatchObject({ kind: 'pass', firstBar: 1, lastBar: 3 });
    playRun(resumed, quarterOf(resumed));
    expect(resumed.outcomeOf(resumed.chart, false).outcome).toBe('perfect');
    expect(resumed.wholePiece).toBe(false);
  });

  it('ft_1_35.AC3 two slow bars stop the pass at the bar\'s end into a walk with the beat lane, from walkStart, raised on a clean lap', async () => {
    const { kept, session } = open();
    const s = session(true);
    // bars 2 and 3 (steps 4 to 11) played a third slower than the click
    const stops = playRun(s, quarterOf(s), { slow: (i) => (i >= 4 && i <= 11 ? 1.35 : 1), until: 12 });
    expect(stops.slice(0, 11).every((stop) => stop === null)).toBe(true);
    expect(stops.at(-1)).toBe('walk');
    await s.finishStop();
    expect(s.unevenBars).toEqual([1, 2]);
    expect(kept.progress.tempo).toMatchObject({ state: 'walk', walk: { firstBar: 1, lastBar: 2, percent: 56, laps: 0 } });
    const walk = session();
    expect(walk.tempoRun).toMatchObject({ kind: 'walk', firstBar: 1, lastBar: 2, landing: true, percent: 56, click: true, countIn: true, lane: true, lap: 1 });
    playRun(walk, quarterOf(walk));
    await walk.finish(walk.outcomeOf(walk.chart, false).outcome);
    expect(walk.rampsUp).toBe(true);
    expect(session().tempoRun).toMatchObject({ kind: 'walk', percent: 61, lap: 2 });
  });

  it('ft_1_35.AC3 a clean walk lap at the pass tempo ends the walk: the lane goes back and the pass resumes at the section\'s first bar', async () => {
    const walking: TempoProgress = { ...startTempoProgress(4, 70), state: 'walk', walk: { firstBar: 1, lastBar: 2, percent: 70, laps: 3 }, current: { from: 1, bars: [true, false, false, null], fixed: [], walked: [1, 2], rushed: [] }, lastDay: DAY };
    const { session } = open(withTempo(walking));
    const walk = session();
    playRun(walk, quarterOf(walk));
    await walk.finish(walk.outcomeOf(walk.chart, false).outcome);
    expect(walk.rampsUp).toBe(false);
    expect(session().tempoRun).toMatchObject({ kind: 'pass', firstBar: 1, lane: false });
  });

  it('ft_1_35.AC6 the final pass is counted in by one bar of click, then the click is silent and the clock locks on; counted, it wins and the screen goes back', async () => {
    const final: TempoProgress = { ...startTempoProgress(4, 100), state: 'final', held: [100, 100, 100, 100], lastDay: DAY };
    const { kept, session } = open(withTempo(final));
    const s = session();
    expect(s.tempoRun).toMatchObject({ kind: 'final', percent: 100, click: false, countIn: true, clock: 'lock' });
    expect(s.countInOnly).toBe(true);
    playRun(s, 500);
    expect(s.wholePiece).toBe(true);
    await s.finish(s.outcomeOf(s.chart, false).outcome);
    expect(kept.progress.tempo).toMatchObject({ wonAt: 100, medal: 'gold' });
    expect(s.learned).toBe(true);
  });

  it('ft_1_35 rule 10 a pass that ends at a plateau ends the session with the sore bars marked', async () => {
    const flat: TempoProgress = { ...startTempoProgress(4, 70), held: [70, 70, 70, 0], missed: [3], flat: 2, lastDay: DAY };
    const { kept, session } = open(withTempo(flat));
    const s = session();
    // each key of bar 4 later than the one before: bar 4 alone uneven, a wobble the pass plays through, with its
    // steps off the beat past the accuracy line, so the pass does not count
    expect(playRun(s, quarterOf(s), { late: { 12: 300, 13: 600, 14: 900, 15: 1200 } }).every((stop) => stop === null)).toBe(true);
    await s.finish(s.outcomeOf(s.chart, false).outcome);
    expect(kept.progress.tempo).toMatchObject({ state: 'plateau', sore: [3] });
    expect(s.learned).toBe(true);
    expect(s.unevenBars).toEqual([3]);
    // ft_1_35.AC11 the plateaued bar is a Tempo mistake at its first step, its keys off the beat Pulse mistakes
    expect(kept.progress.spots?.filter((x) => x.stage === 'tempo')).toEqual([{ bar: 3, tick: 5760, stage: 'tempo', count: 1 }]);
    expect(kept.progress.spots?.some((x) => x.stage === 'pulse' && x.bar === 3)).toBe(true);
  });

  it('ft_1_35.AC11 a step played right and on the beat in a later run clears its spot; a clean record is left out of the save', async () => {
    const spots = [{ bar: 1, tick: 2400, stage: 'notes' as const, count: 2 }, { bar: 3, tick: 5760, stage: 'tempo' as const, count: 1 }];
    const { kept, session } = open({ ...LEARNED, spots });
    const s = session(true);
    playRun(s, quarterOf(s));
    await s.finish(s.outcomeOf(s.chart, false).outcome);
    expect(kept.progress.spots).toBeUndefined();
  });

  it('ft_1_35.AC7 a restart that drops learnNext after a failed final pass on a won piece stays on the pass with the click', async () => {
    const won: TempoProgress = { ...startTempoProgress(4, 100), state: 'final', held: [100, 100, 100, 100], wonAt: 100, medal: 'gold', lastDay: '2000-01-09' };
    const { kept, session } = open(withTempo(won));
    const s = session(true);
    expect(s.tempoRun.kind).toBe('final');
    // each key of bar 4 later than the one before: steps off the beat past the accuracy line, the final pass does not count
    playRun(s, 500, { late: { 12: 300, 13: 600, 14: 900, 15: 1200 } });
    await s.finish(s.outcomeOf(s.chart, false).outcome);
    expect(kept.progress.tempo).toMatchObject({ state: 'pass', clickFirst: true });
    // the screen restarts with no learnNext (back from the settings, a toggle): the opened marker keeps it from sitting down
    const back = { tempoOpened: true as const };
    expect(AutotrainSession.sitsDown(back)).toBe(false);
    expect(AutotrainSession.sitsDown({})).toBe(true);
    expect(AutotrainSession.sitsDown({ learnNext: true })).toBe(false);
    expect(session(AutotrainSession.sitsDown(back)).tempoRun).toMatchObject({ kind: 'pass', click: true, percent: 100 });
    // and a sit-down on the same day would change nothing either
    expect(session(true).tempoRun).toMatchObject({ kind: 'pass', click: true });
  });

  it('ft_1_35 rule 10 a restart after a plateau opens the next session one step slower, never plain practice; an empty piece has no layer', () => {
    const stopped: TempoProgress = { ...startTempoProgress(4, 80), start: 70, state: 'plateau', sore: [3], lastDay: DAY };
    const { session } = open(withTempo(stopped));
    expect(session(false).tempoRun).toMatchObject({ kind: 'pass', percent: 75 });
    const profile = { learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => LEARNED, practiceFor: () => [], recordFor: () => undefined, saveLearnProgress: () => Promise.resolve(true) };
    expect(AutotrainSession.open(profile, { ...piece, notes: [] }, DAY, { lastPercent: null, sitDown: true })).toBeNull();
  });

  it('ft_1_35.AC9 a run with note names shown changes nothing and is never stopped', async () => {
    const { kept, session } = open();
    const s = session(true);
    s.namesShown();
    expect(playRun(s, quarterOf(s), { wrongBefore: 5 }).every((stop) => stop === null)).toBe(true);
    const { outcome } = s.outcomeOf(s.chart, false);
    expect(outcome).toBe('hinted');
    await s.finish(outcome);
    expect(kept.progress.tempo).toBeUndefined();
  });
});
