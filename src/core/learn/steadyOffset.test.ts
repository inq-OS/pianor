// Covers ft_1_67.AC10: the student's own steady offset taken off a Performance run once it is over (rule 14).
import { afterEach, describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { humanPerformance, seeded, STEADY } from '../../../tests/helpers/humanPlay';
import { tickToMs, type Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { buildSteps } from '../judge/steps';
import type { NoteEvent } from '../judge/types';
import { keyPlanOf, plannedKey } from '../piano/standIn';
import { runAccuracy, PERFORMANCE_RULES } from './performance';
import { afterStageRun, performanceOutcomes } from './spots';
import { judgedAgain, settledRun, steadyOffset, timingPhase, type RunPlayed } from './steadyOffset';

/** One bar of sixteenths, 94 ms apart as played here (Q:1/4=80 at twice the tempo), no key soon again. */
const RUN = 'C/4D/4E/4F/4 G/4A/4B/4c/4 d/4e/4f/4g/4 a/4b/4c\'/4d\'/4 | ';
const FAST = chartFromAbc(RUN.repeat(4));
/** Sixteen quarters, 375 ms apart. */
const SLOW = chartFromAbc('C D E F | G A B c | c B A G | F E D C |');
/** Two bars of sixteenths and one of quarters, four times. */
const MIXED = chartFromAbc(`${RUN}${RUN}C G c g | `.repeat(4));

const chartEndMs = (chart: Chart) => tickToMs(chart.tempoMap, chart.bars.at(-1)!.endTick, chart.ppq);

/** A person's run of `chart` at twice its tempo, each key moved by `late` of its time (ms), a semitone up at the `wrong` steps. */
function play(chart: Chart, late: (ms: number, end: number) => number, options: { wrong?: number[]; percent?: number } = {}): RunPlayed {
  const percent = options.percent ?? 200;
  const steps = buildSteps(chart);
  const keys = humanPerformance(chart, STEADY, seeded(7)).map((k): NoteEvent => {
    const wrong = (options.wrong ?? []).some((i) => Math.abs(tickToMs(chart.tempoMap, steps[i]!.tick, chart.ppq) - k.timeMs) < 60 && k.kind === 'on');
    const ms = (k.timeMs * 100) / percent;
    return { ...k, midi: k.midi + (wrong ? 1 : 0), timeMs: ms + late(ms, (chartEndMs(chart) * 100) / percent) };
  });
  return { chart, percent, keys };
}

const settle = (played: RunPlayed) => {
  const live = judgedAgain(played);
  const settled = settledRun(played, live.run, live.presses);
  return { live, settled, medals: [runAccuracy(live.run), runAccuracy((settled ?? live).run)] };
};
const offsetOf = (played: RunPlayed) => steadyOffset(played.chart, judgedAgain(played).presses, played.percent);

const RULES = { ...PERFORMANCE_RULES };
afterEach(() => {
  Object.assign(PERFORMANCE_RULES, RULES);
});

describe('a run\'s own steady offset is taken off once it is over (ft_1_67 rule 14)', () => {
  it('ft_1_67.AC10 a steady player whose keyboard lags 50 ms more than calibrated loses no fast note, late or early', () => {
    for (const lag of [50, -50]) {
      const { live, settled, medals } = settle(play(FAST, () => lag));
      // a key a moment before its window is early and no slip (core_01.AC17), so the early hand needs no second judging
      if (lag > 0) expect(live.run.slips).toBeGreaterThan(20);
      expect((settled ?? live).run.slips).toBe(0);
      expect(medals).toEqual([lag > 0 ? null : 'gold', 'gold']);
    }
  });

  it('ft_1_67.AC10 a wrong key in a lagging run stays one slip, and its spot is the only mistake counted', () => {
    const played = play(FAST, () => 45, { wrong: [20] });
    const { settled } = settle(played);
    expect(settled?.run.slips).toBe(1);
    expect(settled?.run.slipBars).toEqual([1]);
    const spots = afterStageRun([], 'performance', performanceOutcomes(FAST, unrollRepeats(FAST), settled!.events, 200, settled!.presses));
    expect(spots).toEqual([{ bar: 1, tick: FAST.notes[20]!.tick, stage: 'notes', count: 1 }]);
  });

  it('ft_1_67.AC10 holds on a piano too short for the piece, each note on its stand-in or the whole piece an octave away', () => {
    for (const [keys, move] of [[{ low: 60, high: 76 }, 0], [{ low: 48, high: 75 }, -12]] as const) {
      const plan = keyPlanOf(FAST, keys)!;
      expect(plan.move).toBe(move);
      for (const lag of [50, -50]) {
        const played = play(FAST, () => lag);
        const { live, settled } = settle({ ...played, plan, keys: played.keys.map((k) => ({ ...k, midi: plannedKey(k.midi, plan) })) });
        if (lag > 0) expect(live.run.slips).toBeGreaterThan(10);
        expect((settled ?? live).run.slips).toBe(0);
      }
    }
  });

  it('ft_1_67.AC10 the state of the notes is that of the run as judged again', () => {
    const { live, settled } = settle(play(FAST, () => 50));
    expect(live.state.noteProgress).toContain('missed');
    expect(new Set(settled!.state.noteProgress)).toEqual(new Set(['correct']));
  });

  it('ft_1_67.AC10 at most offsetMs is taken off, so a student far behind the clock still slips fast notes', () => {
    const played = play(FAST, () => 105);
    expect(offsetOf(played)).toBe(PERFORMANCE_RULES.offsetMs);
    expect(settle(played).medals[1]).toBeNull();
  });

  it('ft_1_67.AC10 a drag is no steady offset, small or large, nor a rush, nor a jump halfway', () => {
    for (const drag of [40, 80, 200, -40]) expect(offsetOf(play(FAST, (ms, end) => (drag * ms) / end))).toBe(0);
    expect(offsetOf(play(FAST, (ms, end) => (ms > end / 2 ? 50 : 0)))).toBe(0);
  });

  it('ft_1_67.AC10 a wide spread is no steady offset', () => {
    const random = seeded(3);
    const played = play(FAST, () => 40 + (random() * 2 - 1) * 90);
    const phase = timingPhase(FAST, judgedAgain(played).presses, 200)!;
    expect(phase.spreadMs).toBeGreaterThan(PERFORMANCE_RULES.offsetSpreadMs);
    expect(offsetOf(played)).toBe(0);
  });

  it('ft_1_67.AC10 fast notes late while the slow ones are on the beat are late, not a steady offset', () => {
    expect(offsetOf(play(MIXED, () => 40))).toBeGreaterThan(30);
    const barMs = 1500;
    const played = play(MIXED, (ms) => (Math.floor((ms + 40) / barMs) % 3 === 2 ? 0 : 40));
    const phase = timingPhase(MIXED, judgedAgain(played).presses, 200)!;
    // the many fast notes alone would pass for an offset by their spread
    expect(phase.spreadMs).toBeLessThan(PERFORMANCE_RULES.offsetSpreadMs);
    expect(phase.driftMs).toBeGreaterThan(30);
    expect(offsetOf(played)).toBe(0);
  });

  it('ft_1_67.AC10 a run with no slip stands as it was judged, and so does one with nothing to gain', () => {
    expect(settle(play(SLOW, () => 50)).settled).toBeNull();
    // a wrong key in slow notes is a slip whatever the offset
    const { live, settled } = settle(play(SLOW, () => 50, { wrong: [5] }));
    expect(live.run.slips).toBe(1);
    expect(settled).toBeNull();
  });

  it('ft_1_67.AC10 too few notes tell no offset, and offsetMs 0 turns it off', () => {
    const short = chartFromAbc('C D E F |');
    expect(timingPhase(short, judgedAgain(play(short, () => 50)).presses, 200)).toBeNull();
    PERFORMANCE_RULES.offsetMs = 0;
    expect(offsetOf(play(FAST, () => 50))).toBe(0);
  });

  it('ft_1_67.AC10 a key asked again at once tells no offset: its press could be the other note\'s', () => {
    const repeated = chartFromAbc(`${'C/4C/4C/4C/4 '.repeat(4)}|`);
    expect(timingPhase(repeated, judgedAgain(play(repeated, () => 50)).presses, 200)).toBeNull();
  });
});
