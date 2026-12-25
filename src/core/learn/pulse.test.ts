// Covers ft_1_64.AC1, ft_1_64.AC2, ft_1_64.AC3, ft_1_64.AC4, ft_1_64.AC5, ft_1_64.AC6, ft_1_64.AC8, ft_1_64.AC9.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { chartSchema, type Chart } from '../chart';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent } from '../judge/types';
import { WaitMode } from '../judge/wait';
import { DEFAULT_LEARN_SETTINGS, learnProgressSchema, relearn, START_PROGRESS, startOver, type LearnTest } from './progress';
import { applyTunables } from '../system/tunables';
import {
  afterPulseRun, bandOf, currentPulseRun, pulsePrizeFocus, notesSpread, PULSE_FOLLOW, PULSE_RULES, pulseHelpDue, pulsePlan, pulseProgressSchema, pulseRewards, pulseRun,
  pulseSitDown, pulseStartBpm, pulseStatus, pulseWon, START_PULSE, type PulseProgress, type PulseRun,
} from './pulse';
import { focusHints, statsTests } from './stats';

/** `bars` bars of four quarter notes, C D E F, at 120 BPM as written. */
const quarters = (bars: number): Chart =>
  chartWith(Array.from({ length: bars * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })));

/** The keys of `chart` played right, every step at `times[i]` (ms); `wrong` presses a wrong key just before a step. */
function played(chart: Chart, times: readonly number[], wrong: { step: number; atMs: number }[] = []): JudgeEvent[] {
  const mode = new WaitMode(chart);
  return buildSteps(chart).flatMap((step, i) => [
    ...wrong.filter((w) => w.step === i).flatMap((w) => mode.handle({ kind: 'on', midi: 100, velocity: 80, timeMs: w.atMs, source: 'test' })),
    ...step.noteIndices.flatMap((n) => mode.handle({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs: times[i]!, source: 'test' })),
  ]);
}

/** Each step's time played exactly at `quarterMs` a quarter, from 1000 ms. */
const steady = (chart: Chart, quarterMs: number): number[] => buildSteps(chart).map((s) => 1000 + (s.tick / 480) * quarterMs);

describe('a note in time (ft_1_64 rule 5)', () => {
  it('ft_1_64.AC1 a constant delay on every key changes no deviation', () => {
    const chart = quarters(2);
    const times = steady(chart, 600).map((t, i) => t + (i === 5 ? 90 : 0));
    const a = pulseRun(chart, played(chart, times), 100);
    const b = pulseRun(chart, played(chart, times.map((t) => t + 85)), 100);
    expect(b.notes.map((n) => n.deviation)).toEqual(a.notes.map((n) => n.deviation));
    expect(a.notes[5]!.deviation).toBeCloseTo(0.15, 2); // 90 ms late on a beat of 600 ms
  });

  it('ft_1_64.AC1 measures the gap less its written length, in shares of the beat', () => {
    // an eighth 30 ms short at a 600 ms beat is 5% of a beat early, not 10% of its own gap
    const chart = chartWith([{ tick: 0, dur: 240, midi: 60 }, { tick: 240, dur: 240, midi: 62 }, { tick: 480, dur: 480, midi: 64 }, { tick: 960, dur: 480, midi: 65 }, { tick: 1440, dur: 480, midi: 67 }]);
    const times = [1000, 1300, 1570, 2170, 2770];
    const run = pulseRun(chart, played(chart, times), 100);
    expect(run.notes[2]!.deviation).toBeCloseTo(-0.05, 2);
  });

  it('ft_1_64.AC1 is in time within the band or the floor in ms, whichever is wider', () => {
    expect(bandOf(0.09, 600)).toBe('gold');
    expect(bandOf(0.12, 600)).toBe('silver');
    expect(bandOf(-0.19, 600)).toBe('bronze');
    expect(bandOf(0.21, 600)).toBe('out');
    // at a fast beat of 120 ms, 25% of a beat is 30 ms: within the floor, so gold
    expect(bandOf(0.25, 120)).toBe('gold');
    // on a quick beat two hands a little apart are still in time: bronze is never narrower than its own floor
    expect([bandOf(0.24, 250), bandOf(0.25, 250)]).toEqual(['bronze', 'out']);
  });
});

describe('the bar and the run (ft_1_64 rules 6 and 8)', () => {
  it('ft_1_64.AC2 marks only the bar with a late note uneven; the run\'s first note is not judged', () => {
    const chart = quarters(3);
    const times = steady(chart, 500).map((t, i) => t + (i === 6 ? 150 : 0));
    const run = pulseRun(chart, played(chart, times), 120);
    expect(run.notes[0]!.band).toBeNull();
    expect(run.bars.map((b) => b?.even)).toEqual([true, false, true]);
    expect(run.counts).toBe(false);
  });

  it('ft_1_64.AC2 makes a stop of three times the note\'s length uneven, and does not follow it', () => {
    const chart = quarters(3);
    const times = steady(chart, 500).map((t, i) => t + (i >= 5 ? 1200 : 0));
    const run = pulseRun(chart, played(chart, times), 120);
    expect(run.notes[5]!.band).toBe('stop');
    expect(run.bars.map((b) => b?.even)).toEqual([true, false, true]);
    expect(run.notes.slice(6).every((n) => n.band === 'gold')).toBe(true);
  });

  it('ft_1_64.AC2 does not judge the gap after a fermata', () => {
    const plain = chartWith(Array.from({ length: 8 }, (_, i) => ({ tick: i * 480, dur: 480, midi: 60 + i })));
    const chart = chartSchema.parse({ ...plain, notes: plain.notes.map((n, i) => (i === 3 ? { ...n, articulations: ['fermata'] } : n)) });
    const times = steady(chart, 500).map((t, i) => t + (i >= 4 ? 900 : 0));
    const run = pulseRun(chart, played(chart, times), 120);
    expect(run.notes[4]!.band).toBeNull();
    expect(run.counts).toBe(true);
  });

  it('ft_1_64.AC3 counts a clean, even run with its tightest band as the medal', () => {
    const chart = quarters(2);
    const gold = pulseRun(chart, played(chart, steady(chart, 500)), 120);
    expect(gold).toMatchObject({ counts: true, medal: 'gold', complete: true, clean: true });
    const silver = pulseRun(chart, played(chart, steady(chart, 500).map((t, i) => t + (i === 6 ? 60 : 0))), 120);
    expect(silver).toMatchObject({ counts: true, medal: 'silver' });
  });

  it('ft_1_64.AC1 the wait for a right key is judged but not followed: no later note is off the beat', () => {
    const chart = quarters(4);
    // step 6 wrong first, its right key found 400 ms late: every later beat moves with it
    const times = steady(chart, 500).map((t, i) => t + (i >= 6 ? 400 : 0));
    const run = pulseRun(chart, played(chart, times, [{ step: 6, atMs: times[6]! - 380 }]), 120);
    expect(run.bars.map((b) => b?.even)).toEqual([true, false, true, true]);
    expect(run.notes.slice(7).every((n) => n.band === 'gold')).toBe(true);
  });

  it('ft_1_64.AC1 with no pace yet, the wait for a right key does not set the clock', () => {
    const chart = quarters(4);
    const times = steady(chart, 500).map((t, i) => t + (i >= 1 ? 3000 : 0));
    const run = pulseRun(chart, played(chart, times, [{ step: 1, atMs: times[1]! - 2500 }]), null);
    expect(run.bpm).toBe(120);
    expect(run.notes.slice(2).every((n) => n.band === 'gold')).toBe(true);
  });

  it('ft_1_64.AC3 a run with a wrong key is not a clean one, though every bar is measured', () => {
    const chart = quarters(2);
    const times = steady(chart, 500);
    const run = pulseRun(chart, played(chart, times, [{ step: 6, atMs: times[6]! - 10 }]), 120);
    expect(run.clean).toBe(false);
    expect(run.counts).toBe(false);
    expect(run.bars[0]?.even).toBe(true);
    expect(run.bars[1]?.even).toBe(false);
    expect(run.bars.map((b) => b?.wrong)).toEqual([false, true]);
  });

  it('ft_1_64.AC3 a piece of one chunk, played whole at once, counts with one wrong key and not with two, however soon the right key follows', () => {
    const piece = quarters(4);
    const plan = pulsePlan(piece);
    expect(plan.map((step) => step.kind)).toEqual(['whole']);
    const after = (wrong: number[], first: number) => {
      const times = steady(piece, 500).map((time, i) => (i === 0 ? time : time - 500 + first));
      return afterPulseRun(plan, START_PULSE, pulseRun(piece, played(piece, times, wrong.map((step) => ({ step, atMs: times[step]! - 10 }))), null), '2000-01-05');
    };
    for (const first of [30, 500]) {
      expect(after([1], first)).toMatchObject({ streak: 1, streakMedals: ['silver'], uneven: 0 });
      expect(after([1, 2], first)).toMatchObject({ streak: 0, uneven: 1 });
    }
  });

  it('ft_1_64.AC3 a join and the whole piece count with a wrong key and a key off the beat, each within its line, at silver at most, a run of one chunk and the recall check do not', () => {
    const plan = pulsePlan(quarters(16));
    const at = (kind: string, more: Partial<PulseProgress> = {}): PulseProgress => ({ ...START_PULSE, step: plan.findIndex((s) => s.kind === kind), lastDay: '2000-01-05', ...more });
    /** The step's bars played at a steady pace, some steps late by a share of the beat, a wrong key before others, all kept as the next run. */
    const after = (progress: PulseProgress, late: Record<number, number> = {}, wrongs: readonly number[] = [], startBpm: number | null = 120) => {
      const { firstBar, lastBar } = currentPulseRun(plan, progress);
      const chart = quarters(lastBar - firstBar + 1);
      const times = steady(chart, 500).map((t, i) => t + 500 * Object.entries(late).reduce((sum, [step, share]) => sum + (Number(step) <= i ? share : 0), 0));
      return afterPulseRun(plan, progress, pulseRun(chart, played(chart, times, wrongs.map((step) => ({ step, atMs: times[step]! - 10 }))), startBpm), '2000-01-05');
    };
    expect(after(at('confirm'), {}, [6])).toMatchObject({ step: at('confirm').step, uneven: 1 });
    expect(after(at('confirm'), { 9: 0.4 })).toMatchObject({ step: at('confirm').step, uneven: 1 });
    expect(after(at('join'), { 20: 0.4 }, [6])).toMatchObject({ step: at('join').step + 1, uneven: 0 });
    expect(after(at('join'), { 20: 0.4 }, [6]).tests!.at(-1)).toMatchObject({ counts: true, medal: 'silver' });
    // past the line of either kind, or with a full stop, it is asked again
    expect(after(at('join'), {}, [6, 12])).toMatchObject({ step: at('join').step, uneven: 1 });
    expect(after(at('join'), { 12: 0.4, 20: 0.4 })).toMatchObject({ step: at('join').step, uneven: 1 });
    expect(after(at('join'), { 20: 2.5 })).toMatchObject({ step: at('join').step, uneven: 1 });
    // so is one with a long search for the right key, also when it came before the clock had a pace
    expect(after(at('join'), { 6: 2.5 }, [6])).toMatchObject({ step: at('join').step, uneven: 1 });
    expect(after(at('join'), { 1: 2.5 }, [1], null)).toMatchObject({ step: at('join').step, uneven: 1 });
    expect(after(at('whole', { streak: 1, streakMedals: ['gold'] }), {}, [6])).toMatchObject({ step: plan.length, signature: 'silver' });
    // no steadier than its notes in time: a bronze run stays bronze
    expect(after(at('join'), { 20: 0.18, 21: -0.18 }, [6]).tests!.at(-1)).toMatchObject({ counts: true, medal: 'bronze' });
    expect(after(at('join', { recall: true }), {}, [6])).toMatchObject({ recall: true });
    // a longer run may have one note in 20 off the beat (three of 64), never as many wrong keys
    const last = at('whole', { streak: 1, streakMedals: ['gold'] });
    expect(after(last, { 12: 0.4, 24: 0.4, 40: 0.4 })).toMatchObject({ step: plan.length, signature: 'silver' });
    expect(after(last, { 12: 0.4, 24: 0.4, 40: 0.4, 50: 0.4 })).toMatchObject({ step: last.step, uneven: 1 });
    expect(after(last, {}, [12, 24, 40])).toMatchObject({ step: last.step, uneven: 1 });
    // `longOff` is that share: with more of it a join passes too, and a chunk's own run stays strict
    const { longOff } = PULSE_RULES;
    PULSE_RULES.longOff = 0.1;
    try {
      expect(after(at('join'), { 12: 0.4, 20: 0.4 })).toMatchObject({ step: at('join').step + 1, uneven: 0 });
      expect(after(at('join'), {}, [6, 12])).toMatchObject({ step: at('join').step, uneven: 1 });
      expect(after(at('confirm'), { 9: 0.4 })).toMatchObject({ step: at('confirm').step, uneven: 1 });
    } finally {
      PULSE_RULES.longOff = longOff;
    }
  });

  it('ft_1_64.AC3 does not count a run that drifts more than the limit, even when the clock follows every note', () => {
    const chart = quarters(4);
    // each beat 1% shorter than the one before: the clock follows within the band, the tempo rises about 16%
    let at = 1000;
    const times = buildSteps(chart).map((_, i) => (at += i === 0 ? 0 : 500 * 0.99 ** i));
    const run = pulseRun(chart, played(chart, times), 120);
    expect(run.bars.every((b) => b?.even)).toBe(true);
    expect(run.drift).toBeGreaterThan(PULSE_RULES.driftMax);
    expect(run.counts).toBe(false);
  });

  it('ft_1_64.AC3 does not take the unevenness of a short run for a change of its tempo', () => {
    const chart = quarters(3);
    // an even pace whose gaps lie to either side of it, by chance the longer ones first
    const gaps = [1.14, 0.94, 1.12, 0.96, 1.13, 0.93, 1.08, 0.87, 1.08, 0.86, 1.02];
    const times = gaps.reduce<number[]>((at, gap) => [...at, at.at(-1)! + 600 * gap], [1000]);
    const run = pulseRun(chart, played(chart, times), 100);
    expect(Math.abs(run.drift)).toBeGreaterThanOrEqual(PULSE_RULES.driftMax);
    expect([run.drifted, run.counts]).toEqual([false, true]);
  });

  it('ft_1_64.AC3 a run of three notes has no unevenness to tell a change of tempo from: the limit alone holds it', () => {
    const chart = chartWith([60, 62, 64].map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
    expect(pulseRun(chart, played(chart, [1000, 1600, 2080]), 100)).toMatchObject({ drifted: true, counts: false });
  });

  it('ft_1_64.AC6 locks onto a steady pace 30% above the start and has every note in time', () => {
    const chart = quarters(4);
    const run = pulseRun(chart, played(chart, steady(chart, 600 / 1.3)), 100);
    expect(run.notes.slice(1).every((n) => n.band === 'gold')).toBe(true);
    expect(run.counts).toBe(true);
  });

  it('ft_1_64.AC6 locks onto a pace of half notes within the lock-on gaps, though its first bar has one gap', () => {
    const chart = chartWith(Array.from({ length: 8 }, (_, i) => ({ tick: i * 960, dur: 960, midi: 60 + i })));
    const run = pulseRun(chart, played(chart, steady(chart, 600 / 1.3)), 100);
    expect(run.counts).toBe(true);
    expect(PULSE_FOLLOW.lockGaps).toBeGreaterThan(1);
  });

  it('starts from the first gap played when there is no pace to start from', () => {
    const chart = quarters(2);
    const run = pulseRun(chart, played(chart, steady(chart, 700)), null);
    expect(run).toMatchObject({ counts: true, medal: 'gold' });
    expect(run.bpm).toBe(86);
  });

  it('leaves the notes of the lock-on pending until the clock has locked on', () => {
    const chart = quarters(2);
    const times = steady(chart, 500).slice(0, 3);
    const events = played(chart, steady(chart, 500)).filter((e) => e.timeMs <= times[2]!);
    const run = pulseRun(chart, events, 120);
    expect(run.notes.slice(1).map((n) => n.band)).toEqual(['pending', 'pending']);
    expect(run.complete).toBe(false);
  });
});

/** A run of `step`'s bars cut from `piece`, played at a steady pace, with `late` steps moved ms later. */
function runOf(piece: Chart, plan: ReturnType<typeof pulsePlan>, progress: PulseProgress, late: Record<number, number> = {}): PulseRun {
  const step = currentPulseRun(plan, progress).step;
  const first = piece.bars[step.firstBar]!.startTick;
  const end = piece.bars[step.lastBar]!.endTick;
  const chart = chartWith(piece.notes.filter((n) => n.tick >= first && n.tick < end).map((n) => ({ tick: n.tick - first, dur: n.dur, midi: n.midi })));
  return pulseRun(chart, played(chart, steady(chart, 500).map((t, i) => t + (late[i] ?? 0))), 120);
}

const play = (piece: Chart, plan: ReturnType<typeof pulsePlan>, progress: PulseProgress, late: Record<number, number> = {}, helped = false): PulseProgress =>
  afterPulseRun(plan, progress, runOf(piece, plan, progress, late), '2000-01-05', { helped });

describe('the Pulse steps (ft_1_64 rule 2)', () => {
  it('ft_1_64.AC4 are Notes\' plan without growing steps, ending with the whole piece counted twice', () => {
    const plan = pulsePlan(quarters(16));
    expect(plan.map((s) => [s.kind, s.firstBar, s.lastBar, s.runs])).toEqual([
      ['confirm', 0, 3, 1], ['confirm', 4, 7, 1], ['join', 0, 7, 1], ['confirm', 8, 11, 1], ['confirm', 12, 15, 1], ['join', 8, 15, 1], ['whole', 0, 15, PULSE_RULES.wholeRuns],
    ]);
    expect(plan.every((s) => s.hand === undefined)).toBe(true);
  });

  it('ft_1_64.AC4 has only whole runs for a piece of one chunk', () => {
    expect(pulsePlan(quarters(3)).map((s) => [s.kind, s.firstBar, s.lastBar, s.runs])).toEqual([['whole', 0, 2, PULSE_RULES.wholeRuns]]);
  });

  it('moves on when a step counts, asks it again when not, and keeps playing the whole piece once won', () => {
    const piece = quarters(8);
    const plan = pulsePlan(piece);
    let p = play(piece, plan, START_PULSE, { 3: 200 });
    expect(p.step).toBe(0);
    expect(p.uneven).toBe(1);
    p = play(piece, plan, p);
    expect(p).toMatchObject({ step: 1, uneven: 0 });
    for (let i = 0; i < 4; i++) p = play(piece, plan, p);
    expect(pulseWon(plan, p)).toBe(true);
    expect(currentPulseRun(plan, p).step.kind).toBe('whole');
  });

  it('asks the last counted step once on a later day before the next', () => {
    const piece = quarters(8);
    const plan = pulsePlan(piece);
    const p = pulseSitDown(plan, play(piece, plan, START_PULSE), '2000-01-06');
    expect(currentPulseRun(plan, p)).toMatchObject({ kind: 'recall', firstBar: 0, lastBar: 3 });
    const uneven = play(piece, plan, p, { 2: 250 });
    expect(uneven.recall).toBe(true);
    const done = play(piece, plan, p);
    expect(done).toMatchObject({ recall: false, step: 1 });
  });
});

describe('the Pulse prizes (ft_1_64 rule 9)', () => {
  const piece = quarters(8);
  const plan = pulsePlan(piece);

  it('ft_1_64.AC5 lights the prizes a run is for: its bars\' rests, its chunk\'s rest when the step is that chunk, the time signature on a whole run', () => {
    const big = quarters(16);
    const steps = pulsePlan(big);
    const none = pulseRewards(big, steps, START_PULSE);
    // a chunk's own step: its four bars and its rest
    expect(pulsePrizeFocus(steps, steps[1]!, none)).toEqual({ chunk: 1, units: [0, 1, 2, 3], chunks: [1], signature: false });
    // a join: the quarter rests of its first chunk with a bar still to paint, no chunk rest
    expect(pulsePrizeFocus(steps, steps[2]!, none)).toEqual({ chunk: 0, units: [0, 1, 2, 3], chunks: [], signature: false });
    const firstPainted = { ...none, units: none.units.map((m, u) => (u < 4 ? 'gold' as const : m)) };
    expect(pulsePrizeFocus(steps, steps[2]!, firstPainted).chunk).toBe(1);
    // the whole piece: the time signature
    expect(pulsePrizeFocus(steps, steps.at(-1)!, none)).toMatchObject({ chunk: 0, chunks: [], signature: true });
    // a piece of one chunk: its whole runs are its chunk's step too
    const small = quarters(4);
    const one = pulsePlan(small);
    expect(pulsePrizeFocus(one, one[0]!, pulseRewards(small, one, START_PULSE))).toEqual({ chunk: 0, units: [0, 1, 2, 3], chunks: [0], signature: true });
  });

  it('ft_1_64.AC5 paints a bar\'s rest the first time it is even, in the band its notes met, also in a run that does not count', () => {
    const p = play(piece, plan, START_PULSE, { 6: 60 });
    const rewards = pulseRewards(piece, plan, p);
    expect(rewards.units.slice(0, 4)).toEqual(['gold', 'silver', 'gold', 'gold']);
    expect(rewards.chunks[0]).toEqual({ units: 4, rest: 'whole', medal: 'silver' });
  });

  it('ft_1_64.AC5 paints the even bars of a run that does not count', () => {
    const p = play(piece, plan, START_PULSE, { 3: 200 });
    expect(p.step).toBe(0);
    expect(pulseRewards(piece, plan, p).units.slice(0, 4)).toEqual([null, null, 'gold', 'gold']);
    expect(pulseRewards(piece, plan, p).chunks[0]!.medal).toBeNull();
  });

  it('ft_1_64.AC5 raises a rest by a steadier later run, and never lowers one', () => {
    let p = play(piece, plan, START_PULSE, { 6: 60 });
    expect(pulseRewards(piece, plan, p).units[1]).toBe('silver');
    p = pulseSitDown(plan, p, '2000-01-06');
    p = play(piece, plan, p);
    expect(pulseRewards(piece, plan, p).units[1]).toBe('gold');
    expect(pulseRewards(piece, plan, p).chunks[0]!.medal).toBe('gold');
    p = pulseSitDown(plan, { ...p, lastDay: '2000-01-06' }, '2000-01-07');
    p = play(piece, plan, p, { 6: 90 });
    expect(pulseRewards(piece, plan, p).units[1]).toBe('gold');
  });

  it('ft_1_64.AC5 paints the piece\'s own time signature when the whole piece counted twice, in the lower medal', () => {
    let p: PulseProgress = { ...START_PULSE, step: 2 };
    p = play(piece, plan, p, { 6: 60 });
    expect(pulseRewards(piece, plan, p).signature).toEqual({ num: 4, den: 4, medal: null });
    p = play(piece, plan, p, { 30: 220 });
    expect(p.step).toBe(2); // an uneven whole run does not count, and the counted one stays
    p = play(piece, plan, p);
    expect(pulseRewards(piece, plan, p).signature).toEqual({ num: 4, den: 4, medal: 'silver' });
    p = play(piece, plan, p);
    expect(pulseRewards(piece, plan, p).signature.medal).toBe('gold');
  });

  it('ft_1_64.AC5 gives a 3/4 piece its own 3/4, never the common time', () => {
    const waltz = chartWith(Array.from({ length: 12 }, (_, i) => ({ tick: i * 480, dur: 480, midi: 60 + (i % 5) })), { meterMap: [{ tick: 0, num: 3, den: 4 }] });
    expect(pulseRewards(waltz, pulsePlan(waltz), START_PULSE).signature).toEqual({ num: 3, den: 4, medal: null });
  });
});

describe('help when stuck (ft_1_64 rule 10)', () => {
  const piece = quarters(8);
  const plan = pulsePlan(piece);

  it('ft_1_64.AC9 is due after the set number of uneven runs of a step, unless the teacher switched it off', () => {
    let p = START_PULSE;
    for (let i = 0; i < PULSE_RULES.helpAfter; i++) {
      expect(pulseHelpDue(p, true)).toBe(false);
      p = play(piece, plan, p, { 5: 250 });
    }
    expect(pulseHelpDue(p, true)).toBe(true);
    expect(pulseHelpDue(p, false)).toBe(false);
  });

  it('ft_1_64.AC9 counts a helped run at bronze at most', () => {
    const p = play(piece, plan, START_PULSE, {}, true);
    expect(p.step).toBe(1);
    expect(pulseRewards(piece, plan, p).chunks[0]!.medal).toBe('bronze');
    expect(pulseRewards(piece, plan, p).units.slice(0, 4)).toEqual(['bronze', 'bronze', 'bronze', 'bronze']);
  });
});

describe('the Pulse gate (ft_1_64 rule 14)', () => {
  const piece = quarters(8);
  const plan = pulsePlan(piece);

  it('ft_1_64.AC8 shows the bars even of the piece\'s bars and the latest counted spread, and the medal once won', () => {
    expect(pulseStatus(piece, START_PULSE)).toEqual({ medal: null, started: false, numbers: [{ kind: 'bars', done: 0, of: 8 }] });
    let p = play(piece, plan, START_PULSE, { 5: 40 });
    const s = pulseStatus(piece, p);
    expect(s.started).toBe(true);
    expect(s.numbers[0]).toEqual({ kind: 'bars', done: 4, of: 8 });
    expect(s.numbers[1]).toMatchObject({ kind: 'spread' });
    for (let i = 0; i < 5; i++) p = play(piece, plan, p);
    expect(pulseStatus(piece, p).medal).toBe('gold');
  });

  it('starts the clock at the last counted Pulse pace, else the Notes baseline, else none', () => {
    expect(pulseStartBpm(START_PULSE, [])).toBeNull();
    expect(pulseStartBpm(START_PULSE, [70, 80, 90])).toBe(80);
    expect(pulseStartBpm({ ...START_PULSE, bpm: 104 }, [70, 80, 90])).toBe(104);
  });

  it.each([['faster', 300], ['slower', 2500]])('ft_1_64.AC6 a student who now plays far %s than the kept pace is met there by the next run, never held at the step', (_, quarterMs) => {
    const piece = quarters(4);
    const plan = pulsePlan(piece);
    const notes = [75]; // learned at 800 ms a quarter
    const evenRun = (progress: PulseProgress) => afterPulseRun(plan, progress, pulseRun(piece, played(piece, steady(piece, quarterMs)), pulseStartBpm(progress, notes)), '2000-01-03');
    const first = evenRun(START_PULSE);
    expect(first).toMatchObject({ streak: 0, uneven: 1 }); // out of the lock-on's reach
    expect(evenRun(first)).toMatchObject({ streak: 1 });
  });

  it.each([['far too fast', 200], ['of stops only', 9000]])('ft_1_64.AC6 one odd run %s spoils no even run after it', (_, quarterMs) => {
    const piece = quarters(1);
    const plan = pulsePlan(piece);
    const kept: PulseProgress = { ...START_PULSE, bpm: 100 };
    const after = (progress: PulseProgress, ms: number) => afterPulseRun(plan, progress, pulseRun(piece, played(piece, steady(piece, ms)), pulseStartBpm(progress, [])), '2000-01-03');
    const odd = after(kept, quarterMs);
    expect(odd.streak).toBe(0);
    expect(after(odd, 600).streak).toBe(1);
  });

  it('ft_1_64.AC6 a run of long searches for the right key keeps the pace learned before it', () => {
    const piece = quarters(1);
    const kept: PulseProgress = { ...START_PULSE, bpm: 100 };
    const times = [1000, 5000, 9000, 13000];
    const run = pulseRun(piece, played(piece, times, [1, 2, 3].map((step) => ({ step, atMs: times[step]! - 3000 }))), 100);
    expect(run).toMatchObject({ stops: 0, searches: 3, bpm: null, counts: false });
    expect(pulseStartBpm(afterPulseRun(pulsePlan(piece), kept, run, '2000-01-03'), [])).toBe(100);
  });

  // eighths with no pace to start from, each wait for the right key six times the note
  it.each([['before the first pace', 16, [1, 2, 3, 4, 5, 6, 7, 8], 8], ['at every note', 4, [1, 2, 3], 3]])('ft_1_64.AC10 long searches %s are stops in the statistics, never an even run', (_, count, searched, halts) => {
    const piece = chartWith(Array.from({ length: count }, (_x, i) => ({ tick: i * 240, dur: 240, midi: [60, 62, 64, 65][i % 4]! })));
    let at = 1000;
    const times = Array.from({ length: count }, (_x, i) => (at += searched.includes(i) ? 1800 : 300));
    const run = pulseRun(piece, played(piece, times, searched.map((step) => ({ step, atMs: times[step]! - 1500 }))), null);
    expect(run).toMatchObject({ stops: 0, searches: halts, counts: false });
    const kept = afterPulseRun(pulsePlan(piece), START_PULSE, run, '2000-01-03');
    expect(focusHints(statsTests({ pulse: kept }, 'pulse'))).toEqual([{ kind: 'stops', halts, bar: null }]);
  });

  it('ft_1_64.AC6 a run a little off the kept pace moves no start: the lock-on reaches it', () => {
    const at = (bpm: number) => pulseStartBpm({ ...START_PULSE, bpm: 100, tests: [{ day: '2000-01-03', step: 0, kind: 'whole', firstBar: 0, bpm, spread: 30, drift: 0, stops: 0, counts: false, bars: [] }] }, []);
    expect([60, 100, 145].map(at)).toEqual([100, 100, 100]);
    expect([40, 160].map(at)).toEqual([null, null]);
    // a run with no gap to measure is kept with no pace: it says nothing of the student's
    expect(at(1)).toBe(100);
  });
});

describe('a last chunk with no beat of its own (ft_1_64 rule 2)', () => {
  /** Four bars of quarters and a fifth of one long note, as the fisherman's first song has. */
  const song = chartWith([...Array.from({ length: 16 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })), { tick: 16 * 480, dur: 1920, midi: 60 }]);

  it('ft_1_64.AC4 is no step of the plan, as one note has no evenness to judge, so an even player wins the stage', () => {
    const plan = pulsePlan(song);
    expect(plan.map((s) => [s.kind, s.firstBar, s.lastBar])).toEqual([['confirm', 0, 3], ['whole', 0, 4]]);
    let p = START_PULSE;
    for (let i = 0; i < 3; i++) p = play(song, plan, p);
    expect(pulseWon(plan, p)).toBe(true);
  });

  it('ft_1_64.AC5 its bar and its rest are painted by the run that plays it with the bars before', () => {
    const plan = pulsePlan(song);
    const first = play(song, plan, START_PULSE);
    expect(first.chunks).toEqual(['gold']);
    const whole = play(song, plan, first);
    expect(whole.chunks).toEqual(['gold', 'gold']);
    expect(whole.units).toEqual(Array.from({ length: 5 }, () => 'gold'));
    // and the prize column shows that this run is for that rest
    expect(pulsePrizeFocus(plan, plan[1]!, pulseRewards(song, plan, first))).toMatchObject({ chunks: [1], signature: true });
  });

  it('ft_1_64.AC4 who was held at such a step goes on with the next one afresh: no uneven run of it counts toward the help', () => {
    const plan = pulsePlan(song);
    const first = play(song, plan, START_PULSE);
    const test = { day: '2000-01-03', step: 1, kind: 'confirm' as const, firstBar: 4, bpm: 1, spread: 0, drift: 0, stops: 0, counts: false, bars: [0] };
    const held: PulseProgress = { ...first, uneven: 7, tests: [...first.tests!, test, test] };
    const now = pulseSitDown(plan, held, '2000-01-03');
    expect(currentPulseRun(plan, now)).toMatchObject({ firstBar: 0, lastBar: 4 });
    expect(pulseHelpDue(now, true)).toBe(false);
    expect(now.tests).toEqual(first.tests);
    // uneven runs of the step itself stay
    const own: PulseProgress = { ...first, uneven: 3, tests: [...first.tests!, { ...test, kind: 'whole', firstBar: 0 }] };
    expect(pulseSitDown(plan, own, '2000-01-03')).toEqual(own);
  });

  it('ft_1_64.AC4 a chunk with a gap to judge stays a step, one whose only gap is under a fermata does not', () => {
    const ending = (more: object) => chartSchema.parse({ ...quarters(5), notes: quarters(5).notes.slice(0, 18).map((n, i) => (i === 16 ? { ...n, ...more } : n)) });
    expect(pulsePlan(ending({})).map((s) => s.kind)).toEqual(['confirm', 'confirm', 'whole']);
    expect(pulsePlan(ending({ articulations: ['fermata'] })).map((s) => s.kind)).toEqual(['confirm', 'whole']);
  });
});

describe('what is kept (ft_1_64 rule 13)', () => {
  it('rides on the piece\'s learning progress as an optional field, and a progress kept before it still loads', () => {
    const piece = quarters(8);
    const plan = pulsePlan(piece);
    const p = play(piece, plan, START_PULSE);
    expect(pulseProgressSchema.parse(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(learnProgressSchema.parse({ ...START_PROGRESS, pulse: p }).pulse).toEqual(p);
    expect(learnProgressSchema.parse(START_PROGRESS).pulse).toBeUndefined();
    expect(p.tests).toHaveLength(1);
    expect(p.tests![0]).toMatchObject({ step: 0, kind: 'confirm', firstBar: 0, counts: true, medal: 'gold' });
  });

  it('keeps the Pulse progress when Notes starts over or is learned again', () => {
    const pulse = { ...START_PULSE, step: 2, signature: 'silver' as const };
    const notes = { ...START_PROGRESS, step: 5, lastDay: '2000-01-04', pulse };
    expect(startOver(notes, DEFAULT_LEARN_SETTINGS, '2000-01-05').pulse).toEqual(pulse);
    expect(relearn(notes, 'gold', DEFAULT_LEARN_SETTINGS, '2000-01-05').pulse).toEqual(pulse);
  });

  it('records a recall run under the step it played, and keeps nothing of a run left before its end', () => {
    const piece = quarters(8);
    const plan = pulsePlan(piece);
    const recall = pulseSitDown(plan, play(piece, plan, START_PULSE), '2000-01-06');
    expect(play(piece, plan, recall).tests!.at(-1)).toMatchObject({ step: 0, kind: 'confirm' });
    const left = { ...runOf(piece, plan, recall), complete: false };
    expect(afterPulseRun(plan, recall, left, '2000-01-06')).toEqual(recall);
  });
});

describe('the Pulse numbers on the System config page (ft_1_64 rule 16)', () => {
  it('keeps the bands rising from gold to bronze, and a tried band counts at the next note', () => {
    try {
      expect(applyTunables({ 'learn.pulse.bandSilver': 0.25 }).refused).toEqual([{ id: 'learn.pulse.bandSilver', reason: 'out-of-order' }]);
      expect(applyTunables({ 'learn.pulse.bandBronze': 0.3 }).applied).toEqual(['learn.pulse.bandBronze']);
      expect(bandOf(0.25, 600)).toBe('bronze');
      expect(applyTunables({ 'learn.pulseFollow.lockGaps': 5 }).applied).toEqual(['learn.pulseFollow.lockGaps']);
      expect(PULSE_FOLLOW.lockGaps).toBe(5);
    } finally {
      applyTunables({});
    }
    expect(bandOf(0.25, 600)).toBe('out');
  });

  it('reads each player\'s own Notes spread, from the steady measured runs over all pieces', () => {
    const test = (mad: number, steady = true): LearnTest => ({ day: '2000-01-05', step: 3, bpm: 80, sd: mad + 4, mad, drift: 0, halts: 0, steady });
    expect(notesSpread([])).toBeNull();
    expect(notesSpread([{ tests: [test(8), test(30, false), test(12)] }, {}, { tests: [test(20)] }])).toEqual({ percent: 12, runs: 3 });
  });
});
