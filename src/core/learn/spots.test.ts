import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { buildSteps } from '../judge/steps';
import { TempoMode } from '../judge/tempo';
import type { JudgeEvent, NoteEvent } from '../judge/types';
import { Transport } from '../transport';
import { learnProgressSchema, START_PROGRESS } from './progress';
import {
  afterStageRun, clearedSpots, grindOrder, keyOutcomes, measuredOutcomes, performanceOutcomes, slipCauses, spotCounts, spotsSchema, type Press, type Spot, type StepOutcome,
} from './spots';
import { PERFORMANCE_RULES } from './performance';
import { pulseRun } from './pulse';
import { sliceChart } from '../chart/section';
import { WaitMode } from '../judge/wait';

/** Q:1/4=80: a quarter of 750 ms; 16 steps in four bars. */
const melody = chartFromAbc('C D E F | G A B c | c B A G | F E D C |');
/** Sixteenths at Q:1/4=80: 188 ms apart, a run of fast notes. */
const fast = chartFromAbc('C/4D/4E/4F/4 G/4A/4B/4c/4 c/4B/4A/4G/4 F/4E/4D/4C/4 |');

/**
 * What a student plays on the strict clock: each step's keys at `at(written ms, step)` (null: not played), `wrong(step)`
 * a semitone up instead. The judge is Tempo mode with no count-in, as in performance.test.ts.
 */
function strict(chart: Chart, options: { at?: (ms: number, step: number) => number | null; wrong?: (step: number) => boolean; percent?: number; countIn?: boolean } = {}): { events: JudgeEvent[]; presses: Press[] } {
  const transport = new Transport(chart, { countInBars: options.countIn ? 1 : 0, tempoPercent: options.percent ?? 100 });
  transport.start(0);
  const first = transport.timeOfTick(0)!;
  const mode = new TempoMode(chart, transport);
  const events: JudgeEvent[] = [];
  const keys: NoteEvent[] = [];
  buildSteps(chart).forEach((step, i) => {
    const at = (options.at ?? ((ms) => ms))(transport.timeOfTick(step.tick)!, i);
    if (at === null) return;
    const time = at;
    for (const n of step.noteIndices) {
      const midi = chart.notes[n]!.midi + (options.wrong?.(i) ? 1 : 0);
      keys.push({ kind: 'on', midi, velocity: 80, timeMs: time, source: 'test' }, { kind: 'off', midi, velocity: 0, timeMs: time + 100, source: 'test' });
    }
  });
  keys.sort((a, b) => a.timeMs - b.timeMs);
  for (const key of keys) events.push(...mode.advance(key.timeMs), ...mode.handle(key));
  events.push(...mode.advance((keys.at(-1)?.timeMs ?? 0) + 10_000));
  // on the chart's own clock, as `PlaySession.runPresses` gives them: from the first beat, after any count-in
  return { events, presses: keys.filter((k) => k.kind === 'on').map((k) => ({ midi: k.midi, timeMs: k.timeMs, ms: k.timeMs - first })) };
}

const causes = (chart: Chart, played: { events: JudgeEvent[]; presses: Press[] }, percent = 100) => slipCauses(chart, played.events, percent, played.presses);

describe('each slip of a Performance run is counted under the stage of its cause (ft_1_67 rule 9)', () => {
  it('ft_1_67.AC6 a wrong key is counted under Notes', () => {
    const c = causes(melody, strict(melody, { wrong: (i) => i === 5 }));
    expect(c[5]).toBe('notes');
    expect(c.filter((x) => x !== null)).toEqual(['notes']);
  });

  it('ft_1_67.AC6 the right key pressed late while the notes round it keep the pace is counted under Pulse, and its late key is no wrong key of the next step', () => {
    // step 5 (A4) half a beat late: it lands in step 6's window, where the judge calls it a wrong key of step 6
    const c = causes(melody, strict(melody, { at: (ms, i) => (i === 5 ? ms + 400 : ms) }));
    expect(c[5]).toBe('pulse');
    expect(c[6]).toBeNull();
  });

  it('ft_1_67.AC6 the right key pressed early while the notes round it keep the pace is counted under Pulse', () => {
    const c = causes(melody, strict(melody, { at: (ms, i) => (i === 9 ? ms - 400 : ms) }));
    expect(c[9]).toBe('pulse');
    expect(c[8]).toBeNull();
  });

  it('ft_1_67.AC6 the keys are read on the run\'s own clock: after a bar of count-in at 70 %, an early key is still Pulse', () => {
    const c = causes(melody, strict(melody, { percent: 70, countIn: true, at: (ms, i) => (i === 9 ? ms - 560 : ms) }), 70);
    expect(c[9]).toBe('pulse');
    expect(c.filter((x) => x !== null)).toEqual(['pulse']);
  });

  it('ft_1_67.AC6 a repeated note played late in its own window is no early key of the next one, which is missed: Notes', () => {
    const repeated = chartFromAbc('C C C C | G G G G |');
    const c = causes(repeated, strict(repeated, { at: (ms, i) => (i === 2 ? ms + 300 : i === 3 ? null : ms) }));
    expect(c[2]).toBeNull();
    expect(c[3]).toBe('notes');
  });

  it('ft_1_67.AC6 a note missed in a run of fast notes is counted under Tempo', () => {
    expect(PERFORMANCE_RULES.fastMs).toBeGreaterThan(188);
    const c = causes(fast, strict(fast, { at: (ms, i) => (i === 6 ? null : ms) }));
    expect(c[6]).toBe('tempo');
  });

  it('ft_1_67.AC6 a note missed among slow notes with no key for it is counted under Notes: the key was not found (AX-3 provisional)', () => {
    const c = causes(melody, strict(melody, { at: (ms, i) => (i === 9 ? null : ms) }));
    expect(c[9]).toBe('notes');
  });

  it('ft_1_67.AC6 a breakdown is counted under Tempo, a wrong key in it still under Notes', () => {
    const c = causes(melody, strict(melody, { at: (ms, i) => (i >= 4 && i <= 7 ? null : ms), wrong: (i) => i === 8 }));
    expect(c.slice(4, 8)).toEqual(['tempo', 'tempo', 'tempo', 'tempo']);
    expect(c[8]).toBe('notes');
  });

  it('ft_1_67.AC6 a swing piece is read against its swung beats: a step\'s note pressed while the swung one before it is due is no early key of it', () => {
    // eighths at Q:1/4=40, swung: the second of a beat is heard at 1000 ms, written at 750
    const swung: Chart = { ...chartFromAbc('C/D/ E/F/ G/A/ B/c/ |'), tempoMap: [{ tick: 0, bpm: 40 }], swing: true };
    const steps = buildSteps(swung);
    const { events, presses } = strict(swung, { at: (ms, i) => (i === 2 ? null : ms) });
    // step 2 (beat 2, 1500 ms) is not played; its key sounds only at 800 ms, before step 1's swung place
    const stray: Press = { midi: swung.notes[steps[2]!.noteIndices[0]!]!.midi, timeMs: 800, ms: 800 };
    expect(slipCauses(swung, events, 100, [...presses, stray])[2]).toBe('notes');
  });

  it('ft_1_67.AC6 a steady player collects no mistakes', () => {
    expect(causes(melody, strict(melody, { at: (ms) => ms + 30 })).every((c) => c === null)).toBe(true);
    expect(causes(fast, strict(fast, { at: (ms) => ms + 30 })).every((c) => c === null)).toBe(true);
  });
});

describe('a step played is a spot of the written piece (ft_1_67 rule 9)', () => {
  it('ft_1_67.AC6 the second time through a repeat counts at the written bar and beat', () => {
    const piece = chartFromAbc('|: C D E F :| G A B c |');
    const play = unrollRepeats(piece);
    // the second pass's E (played step 6) wrong
    const out = performanceOutcomes(piece, play, strict(play.chart, { wrong: (i) => i === 6 }).events, 100);
    const slipped = out.filter((o) => o.slip !== null);
    expect(slipped).toEqual([{ bar: 0, tick: piece.notes[2]!.tick, slip: 'notes' }]);
    // every judged step of the run gives an outcome, the right ones too
    expect(out).toHaveLength(12);
  });
});

const spot = (over: Partial<Spot>): Spot => ({ bar: 0, tick: 0, stage: 'notes', count: 1, ...over });
const at = (bar: number, tick: number, slip: StepOutcome['slip']): StepOutcome => ({ bar, tick, slip });

describe('the spots record: counted, cleared by a later right play (ft_1_67 rules 9 and 12)', () => {
  it('ft_1_67.AC6 a slip adds a spot, or one to the count of the spot already there', () => {
    let spots = afterStageRun([], 'performance', [at(1, 480, 'notes'), at(1, 960, null)]);
    expect(spots).toEqual([spot({ bar: 1, tick: 480 })]);
    spots = afterStageRun(spots, 'performance', [at(1, 480, 'notes'), at(2, 0, 'pulse')]);
    expect(spots).toEqual([spot({ bar: 1, tick: 480, count: 2 }), spot({ bar: 2, tick: 0, stage: 'pulse' })]);
  });

  it('ft_1_67.AC6 a right play in a later run of that stage or a later one clears the spot; an earlier stage does not', () => {
    const spots = [spot({ tick: 0, stage: 'notes', count: 3 }), spot({ tick: 480, stage: 'pulse' }), spot({ tick: 960, stage: 'tempo' })];
    const right = [at(0, 0, null), at(0, 480, null), at(0, 960, null)];
    // a Pulse run clears Notes and Pulse spots, never a Tempo one
    expect(afterStageRun(spots, 'pulse', right)).toEqual([spot({ tick: 960, stage: 'tempo' })]);
    // Performance clears all three
    expect(afterStageRun(spots, 'performance', right)).toEqual([]);
    // Notes clears only its own
    expect(afterStageRun(spots, 'notes', right).map((s) => s.stage)).toEqual(['pulse', 'tempo']);
  });

  it('ft_1_67.AC6 a late or early right key clears the Notes spot there (its key was found), and a step slipped once in a run is not cleared by its right repeat', () => {
    const spots = [spot({ tick: 0, stage: 'notes' }), spot({ tick: 480, stage: 'notes' })];
    const after = afterStageRun(spots, 'performance', [at(0, 0, 'pulse'), at(0, 480, 'notes'), at(0, 480, null)]);
    expect(after).toEqual([spot({ tick: 480, stage: 'notes', count: 2 }), spot({ tick: 0, stage: 'pulse' })]);
  });

  it('ft_1_67.AC6 the gate\'s pin counts the mistakes under each stage', () => {
    const spots = [spot({ stage: 'notes', count: 3 }), spot({ tick: 480, stage: 'notes' }), spot({ tick: 960, stage: 'pulse', count: 2 })];
    expect(spotCounts(spots)).toEqual({ notes: 4, pulse: 2, tempo: 0 });
    expect(spotCounts(undefined)).toEqual({ notes: 0, pulse: 0, tempo: 0 });
  });

  it('ft_1_67.AC7 the grind lists spots by stage (Notes, Pulse, Tempo), then by count, then in the piece\'s order', () => {
    const spots = [spot({ bar: 3, stage: 'tempo' }), spot({ bar: 2, stage: 'notes' }), spot({ bar: 1, stage: 'pulse', count: 2 }), spot({ bar: 4, stage: 'notes', count: 3 }), spot({ bar: 0, stage: 'notes' })];
    expect(grindOrder(spots).map((s) => [s.stage, s.bar])).toEqual([['notes', 4], ['notes', 0], ['notes', 2], ['pulse', 1], ['tempo', 3]]);
  });

  it('ft_1_67.AC6 the spots are kept with the piece\'s learning progress, optional: a record kept before them still reads', () => {
    expect(learnProgressSchema.safeParse(START_PROGRESS).success).toBe(true);
    const withSpots = { ...START_PROGRESS, spots: [spot({ bar: 2, tick: 960, stage: 'pulse', count: 2 })] };
    expect(learnProgressSchema.parse(withSpots)).toEqual(withSpots);
    expect(spotsSchema.safeParse([{ bar: 0, tick: 0, stage: 'touch', count: 1 }]).success).toBe(false);
  });
});

/** Bars `first` to `last` of `piece` in Wait mode at 750 ms a quarter: `late` moves a step's key, `wrong` plays a wrong key before it, `until` stops there. */
function waited(piece: Chart, first: number, last: number, o: { late?: Record<number, number>; wrong?: number[]; until?: number } = {}) {
  const section = sliceChart(piece, first, last);
  const chart = unrollRepeats(section).chart;
  const mode = new WaitMode(chart);
  const events: JudgeEvent[] = [];
  buildSteps(chart).forEach((step, i) => {
    if (o.until !== undefined && i > o.until) return;
    const timeMs = 1000 + (step.tick / 480) * 750 + (o.late?.[i] ?? 0);
    if (o.wrong?.includes(i)) events.push(...mode.handle({ kind: 'on', midi: 100, velocity: 80, timeMs: timeMs - 20, source: 'test' }));
    if (o.until === i) return;
    for (const n of step.noteIndices) events.push(...mode.handle({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs, source: 'test' }));
  });
  return { section, events, pulse: pulseRun(chart, events, 80) };
}

describe('a run of a section in Wait mode counts at the piece\'s own spots (ft_1_67 rule 9)', () => {
  it('ft_1_67.AC6 a wrong key in a Pulse run counts for Notes and an uneven key for Pulse, at the piece\'s bar and beat', () => {
    const { section, pulse } = waited(melody, 1, 3, { wrong: [2], late: { 9: 300 } });
    const slips = measuredOutcomes(melody, section, 1, pulse).filter((o) => o.slip !== null);
    // the late key, and the key after it on time but its gap short: both off the beat
    expect(slips).toEqual([at(1, 4 * 480 + 2 * 480, 'notes'), at(3, 12 * 480 + 480, 'pulse'), at(3, 12 * 480 + 960, 'pulse')]);
  });

  it('ft_1_67.AC6 an even Pulse run has an outcome for every step, the first one too, and none slips', () => {
    const { section, pulse } = waited(melody, 0, 3);
    const out = measuredOutcomes(melody, section, 0, pulse);
    expect(out).toHaveLength(16);
    expect(out.every((o) => o.slip === null)).toBe(true);
  });

  it('ft_1_67.AC6 a Notes run clears the spots played right up to where it stopped, and adds no mistake of its own', () => {
    const { section, events } = waited(melody, 1, 1, { wrong: [2], until: 2 });
    const outcomes = keyOutcomes(melody, section, 1, events);
    expect(outcomes).toEqual([at(1, 1920, null), at(1, 2400, null), at(1, 2880, 'notes')]);
    const spots = [spot({ bar: 1, tick: 1920, count: 2 }), spot({ bar: 1, tick: 2400, stage: 'pulse' }), spot({ bar: 1, tick: 2880, count: 3 }), spot({ bar: 1, tick: 3360 })];
    expect(clearedSpots(spots, 'notes', outcomes)).toEqual(spots.slice(1));
  });

  it('ft_1_67.AC6 a section after a repeat, and one that holds the repeat, count at the written spot', () => {
    const piece = chartFromAbc('C D E F |: G A B c :| c B A G |');
    const { section, pulse } = waited(piece, 1, 2, { wrong: [5] });
    const slips = measuredOutcomes(piece, section, 1, pulse).filter((o) => o.slip === 'notes');
    // played step 5 is the second pass's A of bar 1
    expect(slips).toEqual([at(1, 1920 + 480, 'notes')]);
  });
});
