// Covers ft_1_77.AC1 to AC4: which tunes each step takes, the tune that sways, what a round played was, and the count.
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart';
import { afterStepRound, stepNow } from '../learn/rowQuest';
import type { JudgeEvent } from '../judge';
import { buildSteps } from '../judge/steps';
import { WaitMode } from '../judge/wait';
import { compilePiece } from '../piece/compile';
import { nextSteadyRound, rhythmOf, START_STEADY, STEADY_RULES, STEADY_STEP_IDS, STEADY_STEPS, steadyProgressSchema, steadyRoundOf, steadyRun, type SteadyStep, type SteadyStepId } from './index';

const WHOLE = { from: 0, to: 3 };
const step = (id: SteadyStepId): SteadyStep => STEADY_STEPS.find((s) => s.id === id)!;

function tune(abc: string, id = 't', meter = '4/4'): Chart {
  const meta = JSON.stringify({ id, title: 'T', level: 7, status: 'draft', hands: abc.includes('V:LH') ? ['RH', 'LH'] : ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:T\nM:${meter}\nL:1/4\nK:C\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const beats = tune('C C G G | A A G2 | F F E E | D D C2 |]', 'beats');
const waits = tune('C2 E2 | G4 | F2 D2 | C4 |]', 'waits');
const rests = tune('C D E z | E F G z | G F E D | C2 z2 |]', 'rests');
const halves = tune('C D E/F/ G | A A G2 | F/E/ D E C | D D C2 |]', 'halves');
const finer = tune('C3/4D/4 E F G | A A G2 | F E D C | D D C2 |]', 'finer');
const threes = tune('C3/2 D3/2 | E3/2 C3/2 | D/E/F/ D3/2 | C3 |]', 'threes', '6/8');
const oars = tune('C3/2 D3/2 | E3/2 C3/2 | D3/2 D3/2 | C3 |]', 'oars', '6/8');
const finerThrees = tune('C3/4D/4E/ D3/2 | E3/2 C3/2 | D/E/F/ D3/2 | C3 |]', 'finer-threes', '6/8');
const rowing = tune('V:RH clef=treble\nC D/ E3/2 | E F/ G3/2 | A/G/F/ E D/ | C3 |]\nV:LH clef=bass\nC,3/2 G,3/2 | C,3/2 G,3/2 | F,3/2 G,3/2 | C,3 |]', 'rowing', '6/8');
const boat = tune('V:RH clef=treble\nC3/2 C3/2 | C D/ E3/2 | E D/ E F/ | G3 |]\nV:LH clef=bass\nC,3 | C,3 | C,3/2 G,,3/2 | C,3 |]', 'boat', '6/8');
const both = tune('V:RH clef=treble\nC C G G | A A G2 | F F E E | D D C2 |]\nV:LH clef=bass\nC,2 E,2 | F,2 E,2 | D,2 C,2 | G,,2 C,2 |]', 'both');

/** The tune played in Wait mode, each key `off(i)` beats from its place at `beatMs` a beat; a wrong key before the steps of `wrong`. */
function played(chart: Chart, off: (i: number) => number, beatMs = 700, wrong: readonly number[] = []): JudgeEvent[] {
  const mode = new WaitMode(chart), on = (midi: number, timeMs: number) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
  return buildSteps(chart).flatMap((s, i) => {
    const at = 1000 + (s.tick / 480 + off(i)) * beatMs;
    return [...(wrong.includes(i) ? on(100, at - 50) : []), ...s.noteIndices.flatMap((n) => on(chart.notes[n]!.midi, at))];
  });
}

describe('the tunes and the steps (ft_1_77 rules 2 to 4)', () => {
  it('ft_1_77.AC1 a tune is told by what it asks to keep even; one with finer notes is left out, and so is a beat of three parts with no key inside a beat', () => {
    expect([beats, waits, rests, halves, finer, threes, rowing, oars, finerThrees].map(rhythmOf)).toEqual(['beats', 'waits', 'waits', 'halves', null, 'threes', 'threes', null, null]);
  });

  it('ft_1_77.AC1 each step takes the tunes of its rhythm and hands only', () => {
    const takes = (id: SteadyStepId) => [beats, waits, rests, halves, finer, threes, both, rowing].filter((c) => steadyRoundOf(c, WHOLE, step(id), 's')).map((c) => c.id);
    expect(STEADY_STEP_IDS.map(takes)).toEqual([['beats', 'both'], ['waits', 'rests'], ['halves'], ['beats', 'waits', 'rests', 'halves', 'both'], ['both'], ['both'], ['threes', 'rowing'], ['rowing']]);
  });

  it('ft_1_77.AC2 the tune sways: the same notes, and beside each other beats that last a third longer or more', () => {
    const round = steadyRoundOf(beats, WHOLE, step('beats'), 's')!;
    expect(round.swaying.notes).toEqual(round.tune.notes);
    expect(chartSchema.safeParse(round.swaying).success).toBe(true);
    const paces = round.swaying.tempoMap.map((m) => m.bpm);
    expect(round.tune.tempoMap).toHaveLength(1);
    expect(paces).toHaveLength(16);
    for (const four of [0, 4, 8, 12].map((i) => paces.slice(i, i + 4))) expect(Math.max(...four) / Math.min(...four)).toBeGreaterThan(1.33);
  });

  it('ft_1_77.AC1 the next round is of a learned tune, never the piece in hand and never the bars just played where there are others', () => {
    const tunes = [{ chart: beats, learned: true, level: 1 }, { chart: both, learned: true, level: 1 }];
    const pieces = (who: { inHand: string | null; last?: string }) => new Set(Array.from({ length: 12 }, (_, i) => nextSteadyRound(tunes, { level: 1, ...who }, step('beats'), `${i}`)!.piece));
    expect(pieces({ inHand: 'both' })).toEqual(new Set(['beats']));
    expect(pieces({ inHand: null, last: 'beats:0' })).toEqual(new Set(['both']));
  });
});

describe('a round played (ft_1_77 rule 5)', () => {
  it('ft_1_77.AC3 played evenly it counts at any pace of the student, slow or quick', () => {
    for (const beatMs of [350, 700, 1400]) for (const s of STEADY_STEPS.slice(0, 4)) {
      const run = steadyRun(beats, played(beats, () => 0, beatMs), s);
      expect([run.counts, run.off], `${s.id} at ${beatMs}`).toEqual([true, 0]);
      expect(run.bpm).toBe(Math.round(60_000 / beatMs));
    }
  });

  it('ft_1_77.AC7 a beat of three parts is kept as one of two is: even at any pace it counts, long and short notes made alike do not', () => {
    for (const beatMs of [500, 700, 1200]) for (const s of [step('threes'), step('rows')]) {
      expect(steadyRun(rowing, played(rowing, () => 0, beatMs), s), `${s.id} at ${beatMs}`).toMatchObject({ counts: true, off: 0 });
    }
    // two equal notes where a long and a short one stand: each short one a sixth of its beat, a quarter of a quarter, too soon
    for (const chart of [rowing, boat]) for (const s of [step('threes'), step('rows')]) for (const beatMs of [400, 700, 1000]) {
      const steps = buildSteps(chart), short = (i: number) => steps[i]!.tick % 720 === 480;
      expect(steps.some((_, i) => short(i))).toBe(true);
      expect(steadyRun(chart, played(chart, () => 0, beatMs), s).counts, `${chart.id} ${s.id} at ${beatMs}`).toBe(true);
      const alike = steadyRun(chart, played(chart, (i) => (short(i) ? -0.25 : 0), beatMs), s);
      expect(alike.counts, `${chart.id} ${s.id} at ${beatMs}`).toBe(false);
      expect(alike.notes.some((n) => n.side === 'early')).toBe(true);
    }
  });

  it('ft_1_77.AC7 a tune in 6/8 sways by its own beats, two to a bar', () => {
    const round = steadyRoundOf(rowing, WHOLE, step('threes'), 's')!;
    expect(round.swaying.tempoMap).toHaveLength(8);
    expect(round.swaying.tempoMap[1]!.tick).toBe(720);
  });

  it('ft_1_77.AC3 the pace it first sounded with does not count at any step', () => {
    const { swaying } = steadyRoundOf(beats, WHOLE, step('beats'), 's')!, steps = buildSteps(beats);
    let at = 0;
    const offs = steps.map((s) => {
      const now = at - s.tick / 480;
      for (let beat = s.tick / 480; beat < (steps[steps.indexOf(s) + 1]?.tick ?? 0) / 480; beat++) at += swaying.tempoMap[0]!.bpm / swaying.tempoMap[beat]!.bpm;
      return now;
    });
    for (const s of STEADY_STEPS) expect(steadyRun(beats, played(beats, (i) => offs[i]!), s).counts, s.id).toBe(false);
  });

  it('ft_1_77.AC3 a note early or late is told as such, one of them is let off, and a later step holds a note closer', () => {
    const events = played(beats, (i) => (i === 9 ? 0.35 : 0)), first = steadyRun(beats, events, step('beats'));
    // the note after it, back on the beat, came sooner after it than it should
    expect(first.notes.filter((n) => n.side !== 'even').map((n) => [n.side, n.far])).toEqual([['late', false], ['early', false]]);
    expect([first.counts, first.off, first.allowed]).toEqual([true, 2, 2]);
    const near = played(beats, (i) => (i === 9 ? 0.25 : 0));
    expect([step('beats'), step('even')].map((s) => steadyRun(beats, near, s).off)).toEqual([0, 2]);
  });

  it('ft_1_77.AC3 a stop never counts, nor a tune that runs away, though each note lies near its beat', () => {
    expect(steadyRun(beats, played(beats, (i) => (i >= 9 ? 2.5 : 0)), step('beats')).counts).toBe(false);
    const running = steadyRun(beats, played(beats, (i) => -0.011 * i * i), step('beats'));
    expect(running.counts).toBe(false);
    expect(running.notes.filter((n) => n.side === 'early').every((n) => n.tick >= 2 * 1920)).toBe(true);
    expect(running.notes.some((n) => n.side === 'early')).toBe(true);
  });

  it('ft_1_77.AC3 a wrong key put right in time is a note off its beat', () => {
    const events = played(beats, () => 0, 700, [9]);
    expect(steadyRun(beats, events, step('beats'))).toMatchObject({ off: 1, counts: true });
    expect(steadyRun(beats, played(beats, () => 0, 700, [5, 7, 9]), step('beats'))).toMatchObject({ off: 3, counts: false });
  });

  it('ft_1_77.AC3 a round not yet over holds as long as it can still count', () => {
    const events = played(beats, () => 0);
    expect(steadyRun(beats, [], step('even'))).toMatchObject({ holds: true, counts: false, bpm: null });
    expect(steadyRun(beats, events.slice(0, 8), step('even'))).toMatchObject({ holds: true, counts: false });
    expect(steadyRun(beats, played(beats, (i) => (i >= 6 ? 3 : 0)).slice(0, 10), step('even')).holds).toBe(false);
  });
});

it('ft_1_77.AC3 ft_1_77.AC4 a round that counts was never told lost on the way, whichever hand comes first and wherever a wrong key was put right', () => {
  const on = (mode: WaitMode, midi: number, timeMs: number) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
  const lostOnTheWay = (events: readonly JudgeEvent[], tuned: Chart, s: SteadyStep) => events.some((_, i) => !steadyRun(tuned, events.slice(0, i + 1), s).holds);
  // a wrong key at the second note, before there is a pace
  const early = played(beats, () => 0, 700, [1]);
  expect([steadyRun(beats, early, step('beats')).counts, lostOnTheWay(early, beats, step('beats'))]).toEqual([true, false]);
  // the left hand 120 ms before the right wherever both play
  const mode = new WaitMode(both), low = both.tracks.find((t) => t.hand === 'LH')!.id;
  const apart = buildSteps(both).flatMap((s) => {
    const at = 1000 + (s.tick / 480) * 700, hands = [...s.noteIndices].sort((a, b) => Number(both.notes[b]!.track === low) - Number(both.notes[a]!.track === low));
    return hands.flatMap((n) => on(mode, both.notes[n]!.midi, at + (hands.length > 1 ? (both.notes[n]!.track === low ? -60 : 60) : 0)));
  });
  expect([steadyRun(both, apart, step('close')).counts, lostOnTheWay(apart, both, step('close'))]).toEqual([true, false]);
});

it('ft_1_77.AC3 wrong keys before the first note break no beat', () => {
  const mode = new WaitMode(beats), wrong = [100, 101].flatMap((midi, i) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs: i * 300, source: 'test' }));
  const rest = buildSteps(beats).flatMap((s) => s.noteIndices.flatMap((n) => mode.handle({ kind: 'on', midi: beats.notes[n]!.midi, velocity: 80, timeMs: 1000 + (s.tick / 480) * 700, source: 'test' })));
  expect(steadyRun(beats, [...wrong, ...rest], step('even'))).toMatchObject({ off: 0, counts: true });
});

it('ft_1_77.AC4 three counted rounds in a row clear a step; one that did not count starts the row again', () => {
  let at = START_STEADY;
  for (const counted of [true, false, true, true, true]) at = afterStepRound(at, stepNow(STEADY_STEP_IDS, at), counted, 'x:0', STEADY_RULES.row);
  expect(at).toMatchObject({ cleared: ['beats'], row: 0, rounds: 5 });
  expect(steadyProgressSchema.parse(JSON.parse(JSON.stringify(at)))).toEqual(at);
});
