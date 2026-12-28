// Covers ft_1_96.AC1 to AC4: which tunes each step takes, the tune that runs away, the pace held or lost, and the count.
import { describe, expect, it } from 'vitest';
import { chartSchema, tickToMs, type Chart } from '../chart';
import { afterStepRound, stepNow } from '../learn/rowQuest';
import type { JudgeEvent } from '../judge';
import { buildSteps } from '../judge/steps';
import { WaitMode } from '../judge/wait';
import { compilePiece } from '../piece/compile';
import { nextSlowRound, SLOW_RULES, SLOW_STEP_IDS, SLOW_STEPS, slowProgressSchema, slowRoundOf, slowRun, START_SLOW, type SlowStep, type SlowStepId } from './index';

const WHOLE = { from: 0, to: 3 };
const step = (id: SlowStepId): SlowStep => SLOW_STEPS.find((s) => s.id === id)!;

function tune(abc: string, id: string, bpm = 100): Chart {
  const meta = JSON.stringify({ id, title: 'T', level: 7, status: 'draft', hands: abc.includes('V:LH') ? ['RH', 'LH'] : ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nQ:1/4=${bpm}\nK:C\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const beats = tune('C C G G | A A G2 | F F E E | D D C2 |]', 'beats');
const waits = tune('C2 E2 | G4 | F2 D2 | C4 |]', 'waits');
const halves = tune('C D E/F/ G | A A G2 | F/E/ D E C | D D C2 |]', 'halves');
const both = tune('V:RH clef=treble\nC C G G | A A G2 | F F E E | D D C2 |]\nV:LH clef=bass\nC,2 E,2 | F,2 E,2 | D,2 C,2 | G,,2 C,2 |]', 'both');
const lullaby = tune('C C G G | A A G2 | F F E E | D D C2 |]', 'lullaby', 66);
const all = [beats, waits, halves, both, lullaby];

/** `round` played in Wait mode, the time of each key at the written pace changed by `at`; a wrong key before the steps of `wrong`. */
function played(chart: Chart, at: (ms: number, i: number) => number = (ms) => ms, wrong: readonly number[] = []): JudgeEvent[] {
  const mode = new WaitMode(chart), on = (midi: number, timeMs: number) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
  return buildSteps(chart).flatMap((s, i) => {
    const time = 1000 + at(tickToMs(chart.tempoMap, s.tick, chart.ppq), i);
    return [...(wrong.includes(i) ? on(100, time - 50) : []), ...s.noteIndices.flatMap((n) => on(chart.notes[n]!.midi, time))];
  });
}

describe('the tunes and the steps (ft_1_96 rules 2 to 4)', () => {
  it('ft_1_96.AC1 each step takes the tunes of its rhythm and hands, and none written about as slow as it asks', () => {
    const takes = (id: SlowStepId) => all.filter((c) => slowRoundOf(c, WHOLE, step(id))).map((c) => c.id);
    expect(SLOW_STEP_IDS.map(takes)).toEqual([['beats', 'both'], ['waits'], ['beats', 'halves', 'both'], ['beats', 'halves', 'both', 'lullaby'], ['both'], ['beats', 'halves', 'both']]);
  });

  it('ft_1_96.AC2 the tune begins at the slow pace and runs away from it, faster with every beat after the first bar', () => {
    for (const id of ['beats', 'slower'] as const) {
      const round = slowRoundOf(beats, WHOLE, step(id))!, paces = round.running.tempoMap.map((m) => m.bpm);
      expect(round.running.notes).toEqual(round.tune.notes);
      expect(chartSchema.safeParse(round.running).success).toBe(true);
      expect(new Set(round.tune.tempoMap.map((m) => m.bpm))).toEqual(new Set([step(id).pace]));
      expect(paces.slice(0, 4)).toEqual(Array(4).fill(step(id).pace));
      expect(paces.slice(5).every((p, i) => p > paces[i + 4]!)).toBe(true);
      expect(paces.at(-1)! / paces[0]!).toBeGreaterThan(2);
    }
  });

  it('ft_1_96.AC2 the last step sounds as it is to be played: its last two bars slow down evenly to about half the pace', () => {
    const round = slowRoundOf(beats, WHOLE, step('settle'))!, paces = round.tune.tempoMap.map((m) => m.bpm);
    expect(round.running).toBe(round.tune);
    expect(new Set(paces.slice(0, 9))).toEqual(new Set([60]));
    expect(paces.slice(9).every((p, i) => p < paces[i + 8]!)).toBe(true);
    expect(paces.at(-1)!).toBeGreaterThan(30);
    expect(paces.at(-1)!).toBeLessThan(40);
  });

  it('ft_1_96.AC1 the next round is of a learned tune, never the piece in hand and never the bars just played where there are others', () => {
    const tunes = [{ chart: beats, learned: true, level: 1 }, { chart: both, learned: true, level: 1 }];
    const pieces = (who: { inHand: string | null; last?: string }) => new Set(Array.from({ length: 12 }, (_, i) => nextSlowRound(tunes, { level: 1, ...who }, step('beats'), `${i}`)!.piece));
    expect(pieces({ inHand: 'both' })).toEqual(new Set(['beats']));
    expect(pieces({ inHand: null, last: 'beats:0' })).toEqual(new Set(['both']));
  });
});

describe('a round played (ft_1_96 rule 5)', () => {
  const rounds = SLOW_STEPS.map((s) => [s.id, s, slowRoundOf([both, waits].find((c) => slowRoundOf(c, WHOLE, s))!, WHOLE, s)!] as const);

  it.each(rounds)('ft_1_96.AC3 step %s: held at its pace a round counts, a little to either side too', (_id, s, round) => {
    for (const share of [1, 0.94, 1.06]) expect(slowRun(round, played(round.tune, (ms) => ms * share), s), `at ${share}`).toMatchObject({ counts: true });
  });

  it.each(rounds)('ft_1_96.AC3 step %s: played evenly but half as fast again it does not count, and its notes are told as early', (_id, s, round) => {
    const run = slowRun(round, played(round.tune, (ms) => ms / 1.5), s);
    expect(run.counts).toBe(false);
    expect(run.notes.filter((n) => n.side === 'early').length).toBeGreaterThan(run.allowed);
    expect(run.notes.some((n) => n.side === 'late')).toBe(false);
  });

  it('ft_1_96.AC3 a round that begins slowly and runs away, as the tune first sounded, does not count', () => {
    for (const s of SLOW_STEPS.filter((one) => !one.settles)) {
      const round = slowRoundOf([both, waits].find((c) => slowRoundOf(c, WHOLE, s))!, WHOLE, s)!;
      expect(slowRun(round, played(round.running), s).counts, s.id).toBe(false);
    }
  });

  it('ft_1_96.AC3 the last step asks for the slowing: held at one pace to its end it does not count', () => {
    for (const chart of [beats, halves, both]) {
      const round = slowRoundOf(chart, WHOLE, step('settle'))!, even = { ...round.tune, tempoMap: [{ tick: 0, bpm: 60 }] };
      expect(slowRun(round, played(round.tune), step('settle')).counts, chart.id).toBe(true);
      const flat = slowRun(round, played(even), step('settle'));
      expect(flat.counts, chart.id).toBe(false);
      expect(flat.notes.every((n) => n.side !== 'late'), chart.id).toBe(true);
      // half of the slowing asked is enough
      const some = played(round.tune, (ms) => (ms <= 8000 ? ms : 8000 + (ms - 8000) * 0.96));
      expect(slowRun(round, some, step('settle')).counts, chart.id).toBe(true);
    }
  });

  it('ft_1_96.AC3 a pace lost by a little with every note does not count, and is shown as early', () => {
    for (const [id, s, round] of rounds) {
      const total = tickToMs(round.tune.tempoMap, round.tune.bars.at(-1)!.endTick, round.tune.ppq);
      for (const [how, at] of [['at 84', (ms: number) => ms / 1.4], ['at 72', (ms: number) => ms / 1.2], ['faster and faster', (ms: number) => ms - (0.16 * ms * ms) / total]] as const) {
        const run = slowRun(round, played(round.tune, at), s);
        expect(run.counts, `${id} ${how}`).toBe(false);
        expect(run.notes.some((n) => n.side === 'early'), `${id} ${how}`).toBe(true);
      }
    }
  });

  it('ft_1_96.AC3 a pace a little slower or faster than asked, held to the end, counts, with long notes and with the slowing too', () => {
    for (const [id, s, round] of rounds) for (const share of [1.1, 0.92]) expect(slowRun(round, played(round.tune, (ms) => ms * share), s).counts, `${id} at ${share}`).toBe(true);
  });

  it('ft_1_96.AC3 a round that begins too slowly and gets faster than that does not count, and only the part that hurried is shown so', () => {
    const round = slowRoundOf(beats, WHOLE, step('beats'))!, s = step('beats'), half = 8000;
    const sped = slowRun(round, played(round.tune, (ms) => 1.28 * ms - (0.21 * ms * ms) / (2 * half)), s);
    expect(sped.counts).toBe(false);
    expect(sped.notes.some((n) => n.side === 'early')).toBe(true);
    const first = slowRun(round, played(round.tune, (ms) => (ms < half ? 0.83 * ms : ms - 0.17 * half)), s);
    expect(first.counts).toBe(false);
    expect(first.notes.filter((n) => n.tick > 8 * 480 + 1).every((n) => n.side === 'even')).toBe(true);
  });

  it('ft_1_96.AC3 the last step does not take an even slower pace, or one late key, for a slowing', () => {
    for (const chart of [beats, halves, both]) {
      const round = slowRoundOf(chart, WHOLE, step('settle'))!, flat = { ...round.tune, tempoMap: [{ tick: 0, bpm: 54 }] }, even = { ...round.tune, tempoMap: [{ tick: 0, bpm: 60 }] };
      expect(slowRun(round, played(flat), step('settle')).counts, chart.id).toBe(false);
      expect(slowRun(round, played(even, (ms) => (ms > 11_000 ? ms + 1200 : ms)), step('settle')).counts, chart.id).toBe(false);
    }
  });

  it('ft_1_96.AC3 a stop never counts, and a wrong key is a note off its place', () => {
    const round = slowRoundOf(beats, WHOLE, step('beats'))!;
    expect(slowRun(round, played(round.tune, (ms, i) => ms + (i >= 9 ? 2500 : 0)), step('beats')).counts).toBe(false);
    expect(slowRun(round, played(round.tune, undefined, [9]), step('beats'))).toMatchObject({ off: 1, counts: true });
  });

  it('ft_1_96.AC3 a round that counts was never told lost on the way', () => {
    for (const [id, s, round] of rounds) {
      const events = played(round.tune, (ms, i) => ms + (i === 5 ? 90 : 0));
      expect(slowRun(round, events, s).counts, id).toBe(true);
      expect(events.every((_, i) => slowRun(round, events.slice(0, i + 1), s).holds), id).toBe(true);
    }
  });
});

it('ft_1_96.AC4 three counted rounds in a row clear a step, one that does not count begins the row again, and what is kept is read back', () => {
  let progress = START_SLOW;
  const play = (counted: boolean) => { progress = afterStepRound(progress, stepNow(SLOW_STEP_IDS, progress), counted, 'beats:0', SLOW_RULES.row); };
  [true, true, false, true, true].forEach(play);
  expect(progress).toMatchObject({ cleared: [], row: 2 });
  play(true);
  expect(progress).toMatchObject({ cleared: ['beats'], row: 0 });
  expect(slowProgressSchema.parse(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
});
