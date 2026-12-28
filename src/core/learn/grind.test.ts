import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { AUTOTRAIN_RULES } from '../autotrain/rules';
import { tempoRunChart } from '../autotrain/spots';
import { playedBars } from '../autotrain/verdict';
import { unrollRepeats } from '../chart/repeats';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent } from '../judge/types';
import { WaitMode } from '../judge/wait';
import {
  afterGrindLap, chipCleared, grindChips, grindLap, grindOutcomes, grindRings, lapHolds, openGrind, pickChip, setGrindLoop, setGrindTempo, type GrindContext, type GrindLap, type GrindState,
} from './grind';
import { pulseRun } from './pulse';
import type { Spot, SpotStage, StepOutcome } from './spots';

/** Q:1/4=80, four bars of quarter notes: bar b, beat k is tick (4b + k) * 480. */
const piece = chartFromAbc('C D E F | G A B c | c B A G | F E D C |');
const spot = (bar: number, beat: number, stage: SpotStage, count = 1): Spot => ({ bar, tick: (4 * bar + beat) * 480, stage, count });
const ctx: GrindContext = { piece, target: 90, tempoStep: 5 };

/** A lap played in Wait mode at `bpm`, `late` ms on some steps, a wrong key before `wrong`; its outcomes as the screen reads them. */
function play(lap: GrindLap, bpm: number, o: { late?: Record<number, number>; wrong?: number } = {}): StepOutcome[] {
  const { chart } = unrollRepeats(tempoRunChart(piece, lap));
  const mode = new WaitMode(chart);
  const events: JudgeEvent[] = [];
  buildSteps(chart).forEach((step, i) => {
    const timeMs = 1000 + (step.tick / 480) * (60000 / bpm) + (o.late?.[i] ?? 0);
    const press = (midi: number, at: number) => events.push(...mode.handle({ kind: 'on', midi, velocity: 80, timeMs: at, source: 'test' }));
    if (o.wrong === i) press(100, timeMs - 20);
    for (const n of step.noteIndices) press(chart.notes[n]!.midi, timeMs);
  });
  const lapBpm = (80 * lap.percent) / 100;
  const run = pulseRun(chart, events, lap.clock === 'fixed' ? lapBpm : 60, lap.clock === 'fixed' ? { fixedBpm: lapBpm } : {});
  const written = unrollRepeats(tempoRunChart(piece, lap)).writtenBar.map((b) => b + lap.firstBar);
  return grindOutcomes(piece, lap, run, playedBars(chart, run, lap.percent, written, AUTOTRAIN_RULES, null));
}

const open = (spots: readonly Spot[], from?: SpotStage): GrindState => openGrind(piece, spots, from)!;
const RIGHT: StepOutcome[] = [{ bar: 0, tick: 0, slip: null }];
const WRONG: StepOutcome[] = [{ bar: 0, tick: 0, slip: 'notes' }];

describe('the grind lists the counted mistakes as chips (ft_1_67 rule 11)', () => {
  it('ft_1_67.AC7 merges the spots of one bar under one stage, by stage and then the most mistakes', () => {
    const chips = grindChips(piece, [spot(3, 0, 'tempo', 9), spot(1, 2, 'notes'), spot(2, 1, 'pulse', 2), spot(2, 3, 'notes', 2), spot(2, 1, 'notes', 1)]);
    expect(chips).toEqual([
      { bar: 2, stage: 'notes', ticks: [9 * 480, 11 * 480], count: 3 }, { bar: 1, stage: 'notes', ticks: [6 * 480], count: 1 },
      { bar: 2, stage: 'pulse', ticks: [9 * 480], count: 2 }, { bar: 3, stage: 'tempo', ticks: [12 * 480], count: 9 },
    ]);
  });

  it('ft_1_67.AC7 opens at the first chip of the gate pressed, and not at all with no mistake left in the piece', () => {
    const spots = [spot(1, 2, 'notes'), spot(2, 1, 'pulse')];
    expect(open(spots, 'pulse').at).toBe(1);
    expect(open(spots, 'tempo').at).toBe(0);
    expect(openGrind(piece, [])).toBeNull();
    expect(openGrind(piece, [{ bar: 9, tick: 77, stage: 'notes', count: 1 }])).toBeNull();
  });
});

describe('each chip has its proposed setup (ft_1_67 rule 11)', () => {
  const lapOf = (stage: SpotStage, bar = 1, beat = 2) => grindLap(ctx, open([spot(bar, beat, stage)]));

  it('ft_1_67.AC7 Notes loops the bar and its landing note in Wait mode with no click', () => {
    expect(lapOf('notes')).toMatchObject({ firstBar: 1, lastBar: 1, landing: true, click: false, countIn: false, timed: false, lane: false });
  });

  it('ft_1_67.AC7 Pulse is judged on the Pulse clock at the student\'s pace, with the beat lane and no click', () => {
    expect(lapOf('pulse')).toMatchObject({ firstBar: 1, lastBar: 1, click: false, timed: true, clock: 'lock', lane: true });
  });

  it('ft_1_67.AC7 Tempo starts one step below Performance\'s tempo with the click and its count-in', () => {
    expect(lapOf('tempo')).toMatchObject({ percent: 85, click: true, countIn: true, timed: true, clock: 'fixed' });
  });

  it('a mistake of time on a bar\'s first step loops the gap that leads to it; a wrong key there its own bar', () => {
    expect(lapOf('pulse', 2, 0)).toMatchObject({ firstBar: 1, lastBar: 2 });
    expect(lapOf('tempo', 0, 0)).toMatchObject({ firstBar: 0, lastBar: 0 });
    expect(lapOf('notes', 2, 0)).toMatchObject({ firstBar: 2, lastBar: 2 });
  });

  it('the last bar has no landing note', () => {
    expect(lapOf('notes', 3)).toMatchObject({ firstBar: 3, lastBar: 3, landing: false });
  });
});

describe('a lap holds when every step was right for its stage (ft_1_67 rule 11)', () => {
  const lap = (stage: SpotStage) => grindLap(ctx, open([spot(1, 2, stage)]));

  it('ft_1_67.AC7 Notes: the keys alone, at any pace', () => {
    expect(lapHolds(play(lap('notes'), 60, { late: { 2: 900, 3: 900 } }), true)).toBe(true);
    expect(lapHolds(play(lap('notes'), 60, { wrong: 2 }), true)).toBe(false);
  });

  it('ft_1_67.AC7 Pulse: even at the student\'s own pace', () => {
    expect(lapHolds(play(lap('pulse'), 52), true)).toBe(true);
    expect(lapHolds(play(lap('pulse'), 60, { late: { 2: 350 } }), true)).toBe(false);
  });

  it('ft_1_67.AC7 Tempo: on the beat of the click, not only even', () => {
    expect(lapHolds(play(lap('tempo'), 68), true)).toBe(true);
    expect(lapHolds(play(lap('tempo'), 60), true)).toBe(false);
  });

  it('the landing note a little late still holds a Tempo lap: one gap is no bar\'s pace', () => {
    expect(lapHolds(play(lap('tempo'), 68, { late: { 4: 60 } }), true)).toBe(true);
  });

  it('a lap left before its end never holds', () => {
    expect(lapHolds(RIGHT, false)).toBe(false);
    expect(lapHolds([], true)).toBe(false);
  });
});

describe('the director goes from chip to chip (ft_1_67 rule 11)', () => {
  const spots = [spot(1, 2, 'notes', 2), spot(2, 1, 'pulse'), spot(1, 3, 'tempo')];

  it('ft_1_67.AC7 two laps held in a row clear the chip from the record and the next one comes up', () => {
    const first = afterGrindLap(ctx, open(spots), spots, RIGHT, true);
    expect(first).toMatchObject({ cleared: false, state: { at: 0, held: 1, laps: 1 } });
    expect(first.spots).toEqual(spots);
    const second = afterGrindLap(ctx, first.state, spots, RIGHT, true);
    expect(second).toMatchObject({ cleared: true, over: false, state: { at: 1, held: 0, laps: 0 } });
    expect(second.spots).toEqual(spots.slice(1));
    expect(chipCleared(second.spots, second.state.chips[0]!)).toBe(true);
    // the cleared chip keeps its place
    expect(second.state.chips).toHaveLength(3);
  });

  it('ft_1_67.AC7 a lap that does not hold starts the row again and writes nothing', () => {
    const one = afterGrindLap(ctx, open(spots), spots, RIGHT, true).state;
    const miss = afterGrindLap(ctx, one, spots, WRONG, true);
    expect(miss.state).toMatchObject({ at: 0, held: 0, laps: 2 });
    expect(miss.spots).toEqual(spots);
  });

  it('ft_1_67.AC7 a Tempo chip rises a step with a lap held, keeps its tempo after one that is not, and is cleared at Performance\'s tempo', () => {
    const at = open(spots, 'tempo');
    const up = afterGrindLap(ctx, at, spots, RIGHT, true).state;
    expect(grindLap(ctx, up).percent).toBe(90);
    const missed = afterGrindLap(ctx, up, spots, WRONG, true).state;
    expect(grindLap(ctx, missed)).toMatchObject({ percent: 90, lap: 3 });
    expect(grindRings(ctx, missed)).toEqual({ held: 0, of: 2 });
    expect(afterGrindLap(ctx, up, spots, RIGHT, true).cleared).toBe(true);
  });

  it('a lap of a later stage clears the earlier mistakes it plays right, and their chips with them', () => {
    const lap = grindLap(ctx, open(spots, 'tempo'));
    const held = { ...open(spots, 'tempo'), held: 1, laps: 1, percent: 90 };
    const move = afterGrindLap(ctx, held, spots, play({ ...lap, percent: 90 }, 72), true);
    expect(move.spots).toEqual([spot(2, 1, 'pulse')]);
    // round the row: the Notes chip was cleared with it
    expect(move.state.at).toBe(1);
  });

  it('ft_1_67.AC7 it is over when the last chip is cleared', () => {
    const only = [spot(1, 2, 'notes')];
    const move = afterGrindLap(ctx, { ...open(only), held: 1, laps: 1 }, only, RIGHT, true);
    expect(move).toMatchObject({ cleared: true, over: true, spots: [] });
  });
});

describe('the student changes the setup or the chip (ft_1_67 rule 11)', () => {
  const spots = [spot(1, 2, 'notes'), spot(2, 1, 'tempo')];

  it('any chip can be picked, its laps from none at its own setup', () => {
    const moved = { ...open(spots), held: 1, laps: 4, loop: { firstBar: 0, lastBar: 3 } };
    expect(pickChip(moved, 1)).toEqual({ chips: moved.chips, at: 1, held: 0, laps: 0 });
    expect(pickChip(moved, 9)).toBe(moved);
  });

  it('a Tempo chip\'s tempo steps down and up to Performance\'s, and starting lower asks for more laps', () => {
    const step = (state: GrindState, by: number) => setGrindTempo(ctx, state, grindLap(ctx, state).percent + by * ctx.tempoStep);
    const slow = step(step(open(spots, 'tempo'), -1), -1);
    expect(grindLap(ctx, slow).percent).toBe(75);
    expect(grindRings(ctx, slow)).toEqual({ held: 0, of: 4 });
    const up = afterGrindLap(ctx, slow, spots, RIGHT, true).state;
    expect(grindRings(ctx, up)).toEqual({ held: 1, of: 4 });
    const top = step(step(open(spots, 'tempo'), 1), 1);
    expect(grindLap(ctx, top).percent).toBe(90);
    expect(step(open(spots), -1)).toEqual(open(spots));
  });

  it('the loop marked by hand always holds the chip\'s bar and stays in the piece', () => {
    expect(grindLap(ctx, setGrindLoop(ctx, open(spots), 2, 3))).toMatchObject({ firstBar: 1, lastBar: 3, landing: false });
    expect(grindLap(ctx, setGrindLoop(ctx, open(spots), 9, 0))).toMatchObject({ firstBar: 0, lastBar: 3 });
  });
});
