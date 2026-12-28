// Covers ft_1_64.AC2, ft_1_64.AC3, ft_1_64.AC6: simulated players over the likely ways of playing a Pulse run (d349).
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import { swingOf, tickToMs, type Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent, NoteEvent } from '../judge/types';
import { WaitMode } from '../judge/wait';
import { pulseRun } from './pulse';
import { runTempo } from './tempo';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
const pieces = Object.entries(abcs).map(([path, abc]) => ({ id: path.split('/').at(-2)!, chart: compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart! }));

/** The ways of playing in time that a Pulse run must count: the hands within 30 ms, as Tempo mode at its tempo (d349). */
const IN_TIME: Record<string, Partial<HumanStyle>> = {
  'steady, 15 ms jitter': {}, 'left hand 30 ms late': { lagLhMs: 30 }, 'keys sent twice': { doubleShare: 0.15 }, legato: { legatoMs: 200 }, 'rolled chords': { rollMs: 15 },
};

const judged = (chart: Chart, keys: readonly NoteEvent[]): JudgeEvent[] => {
  const mode = new WaitMode(chart);
  return keys.flatMap((k) => mode.handle(k));
};

/** A performance played `speed` times as fast as written (1.3: 30% faster). */
const atSpeed = (keys: readonly NoteEvent[], speed: number): NoteEvent[] => keys.map((k) => ({ ...k, timeMs: 1000 + k.timeMs / speed }));

/** A piece's own seed, so a piece added to the book does not deal every other piece another performance (about one in 8,000 has a stray bar by chance). */
const seedOf = (id: string): number => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

describe('every bundled piece played in time counts as a Pulse run', () => {
  for (const [style, change] of Object.entries(IN_TIME)) {
    it(`ft_1_64.AC3 ${style}`, () => {
      const failing = pieces.flatMap(({ id, chart }) => {
        const keys = atSpeed(humanPerformance(chart, { ...STEADY, ...change }, seeded(seedOf(id) + 1)), 1);
        const run = pulseRun(chart, judged(chart, keys), chart.tempoMap[0]!.bpm);
        if (run.counts) return [];
        const bar = run.bars.findIndex((b) => b !== null && !b.even);
        return [`${id}: bar ${bar + 1} uneven, drift ${Math.round(100 * run.drift)}%, complete ${run.complete}, clean ${run.clean}`];
      });
      expect(failing).toEqual([]);
    });
  }

  it('ft_1_64.AC6 also at a steady pace 30% above the pace the clock starts at', () => {
    const failing = pieces.flatMap(({ id, chart }) => {
      const keys = atSpeed(humanPerformance(chart, STEADY, seeded(seedOf(id) + 7)), 1.3);
      return pulseRun(chart, judged(chart, keys), chart.tempoMap[0]!.bpm).counts ? [] : [id];
    });
    expect(failing).toEqual([]);
  });
});

/** Each step of `chart` pressed at the time `at(ms as written)` gives, every key of the step at once. */
function play(chart: Chart, at: (writtenMs: number, step: number) => number): JudgeEvent[] {
  const keys = buildSteps(chart).flatMap((s, i) => s.noteIndices.map((n): NoteEvent => ({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs: 1000 + at(tickToMs(chart.tempoMap, s.tick, chart.ppq), i), source: 'test' })));
  return judged(chart, keys);
}

/** Q:1/4=80 in `chartFromAbc`: a quarter of 750 ms. */
const melody = chartFromAbc('C D E F | G A B c | c B A G | F E D C |');

describe('the likely ways of playing a Pulse run, element by element', () => {
  it('ft_1_64.AC2 one hesitation makes its own bar uneven, and the bar after it holds', () => {
    const run = pulseRun(melody, play(melody, (ms, i) => ms + (i >= 6 ? 400 : 0)), 80);
    expect(run.bars.map((b) => b?.even)).toEqual([true, false, true, true]);
    expect(run.counts).toBe(false);
  });

  it.each([[0], [1], [2]])('ft_1_64.AC6 a stop to think in the first bar, at gap %i, costs that bar alone: the clock still locks onto the pace of the rest', (stop) => {
    // no pace to start at: the first gap played gives it, here up to three times too slow
    for (const [startBpm, longer] of [[null, 900], [null, 1500], [80, 1500]] as const) {
      const run = pulseRun(melody, play(melody, (ms, i) => ms + (i > stop ? longer : 0)), startBpm);
      expect(run.bars.map((b) => b?.even), `${startBpm}, ${longer} ms`).toEqual([false, true, true, true]);
      expect(run.bpm).toBe(80);
    }
  });

  it.each([
    { where: 'on a half note', abc: 'C D2 E | G A B c | c B A G | F E D C |', stops: { 1: 3500 }, bar: 0 },
    { where: 'on the last long note of the bar', abc: 'C D E2 | G A B c | c B A G | F E D C |', stops: { 2: 3500 }, bar: 1 },
    { where: 'on a dotted half', abc: 'C D3 | G A B c | c B A G | F E D C |', stops: { 1: 5000 }, bar: 1 },
    { where: 'twice in a row', abc: 'C D E F | G A B c | c B A G | F E D C |', stops: { 1: 2500, 2: 2500 }, bar: 0 },
  ])('ft_1_64.AC6 long stops to think at the start, $where, cost the bar they lead into alone', ({ abc, stops, bar }) => {
    const chart = chartFromAbc(abc), at = Object.entries(stops);
    const run = pulseRun(chart, play(chart, (ms, i) => ms + at.reduce((sum, [gap, longer]) => sum + (i > Number(gap) ? longer : 0), 0)), null);
    expect(run.bars.map((b) => b?.even)).toEqual([0, 1, 2, 3].map((i) => i !== bar));
    expect(run.stops).toBe(at.length);
  });

  it.each([[[0, 1]], [[0, 2]]])('ft_1_64.AC6 two stops of the first bar, at gaps %j, the first of them the guess: the clock waits until most gaps agree on a pace', (stops) => {
    const run = pulseRun(melody, play(melody, (ms, i) => ms + stops.filter((gap) => i > gap).length * 2500), null);
    expect(run.bars.map((b) => b?.even)).toEqual([false, true, true, true]);
    expect([run.stops, run.bpm]).toEqual([2, 80]);
  });

  it.each([[2500, 2500], [900, 1400]])('ft_1_64.AC6 a first gap far too short and then two stops (%i and %i ms longer) set no pace, and no stop is told before the pace is known', (one, two) => {
    const keys = play(melody, (ms, i) => ms - (i > 0 ? 525 : 0) + (i > 1 ? one : 0) + (i > 2 ? two : 0));
    const run = pulseRun(melody, keys, null);
    expect(run.bars.map((b) => b?.even)).toEqual([false, true, true, true]);
    expect(run.bpm).toBe(80);
    expect(pulseRun(melody, keys.slice(0, 3), null).stops).toBe(0);
  });

  it('ft_1_64.AC6 a stop in the lock-on is told as a stop once the pace is known, and stays out of the pace and the drift', () => {
    // the pace it starts at is 60, so 1700 ms more on a quarter of 750 is not yet a stop there
    const long = chartFromAbc(Array(6).fill('C D E F | G A B c |').join(' '));
    const run = pulseRun(long, play(long, (ms, i) => ms + (i > 1 ? 1700 : 0)), 60);
    expect([run.stops, run.bars[0]?.stopped, run.bpm]).toEqual([1, true, 80]);
    const oneBar = chartFromAbc('C D E F |');
    expect(pulseRun(oneBar, play(oneBar, (ms, i) => ms + (i > 0 ? 1700 : 0)), null)).toMatchObject({ drift: 0, stops: 1, bpm: 80 });
  });

  it('ft_1_64.AC6 a search for the second key is told by the pace the clock reached, not by its first guess', () => {
    const key = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
    const midis = buildSteps(melody).map((s) => melody.notes[s.noteIndices[0]!]!.midi);
    // the search takes four quarters, the gap after it one and a half; the rest is steady
    let at = 4000;
    const later = midis.slice(2).map((midi, i) => key(midi, (at += i === 0 ? 1125 : 750)));
    const run = pulseRun(melody, judged(melody, [key(midis[0]!, 1000), key(66, 1500), key(midis[1]!, 4000), ...later]), null);
    expect(run.searches).toBe(1);
  });

  it('ft_1_64.AC6 a first gap far too short to be the pace costs its bar, not the run', () => {
    const run = pulseRun(melody, play(melody, (ms, i) => ms - (i > 0 ? 550 : 0)), null);
    expect(run.bars.map((b) => b?.even)).toEqual([false, true, true, true]);
    expect(run.stops).toBe(0);
  });

  it.each([
    { abc: 'C2 D2 | E F G A | B A G F | E D C2 |', gaps: [490, 1510, 745, 730, 750, 750, 750, 750, 750, 750, 750, 750, 750] },
    { abc: 'C2 D2 | E2 F2 | G2 A2 | B2 c2 |', gaps: [490, 1510, 1500, 1460, 1500, 1500, 1500] },
  ])('ft_1_64.AC6 a first gap a third of its length, so that some gaps read as stops at it and some do not, costs its bar alone: $abc', ({ abc, gaps }) => {
    const chart = chartFromAbc(abc), times = gaps.reduce((all, gap) => [...all, all.at(-1)! + gap], [1000]);
    const run = pulseRun(chart, play(chart, (_, i) => times[i]!), null);
    expect(run.bars.map((b) => b?.even)).toEqual([false, true, true, true]);
    expect([run.stops, run.bpm]).toEqual([0, 80]);
  });

  it('ft_1_64.AC6 a piece that opens on a long held chord, played 30% fast with its next notes a little early, still counts', () => {
    // as the Fantaisie-Impromptu's opening: the long gap sets the pace, not the two short ones after it
    const held = chartFromAbc('C4- | C4 | C D E F | G A B c | c B A G | F E D C |');
    const early = [0, 0, 40, 80];
    const run = pulseRun(held, play(held, (ms, i) => ms / 1.3 - (early[i] ?? 0)), 80);
    expect(run.bars.map((b) => b?.even)).toEqual([true, true, true, true, true, true]);
    expect(run.counts).toBe(true);
  });

  it('ft_1_64.AC3 a student who rushes or drags does not count', () => {
    for (const speedUp of [0.03, -0.03]) {
      let at = 0;
      const times = buildSteps(melody).map((_, i) => (at += i === 0 ? 0 : 750 / (1 + speedUp) ** i));
      expect(pulseRun(melody, play(melody, (_, i) => times[i]!), 80).counts).toBe(false);
    }
  });

  it('ft_1_64.AC2 a dotted rhythm played as even notes leaves its bars uneven', () => {
    const dotted = chartFromAbc('C3/2 D/2 E2 | F3/2 G/2 A2 | G4 | C4 |');
    const steps = buildSteps(dotted);
    // the dotted quarter and the eighth after it played as two even quarters' worth of time split in half
    const run = pulseRun(dotted, play(dotted, (ms, i) => (steps[i]!.tick % 960 === 720 ? ms - 250 : ms)), 80);
    expect(run.bars[0]?.even).toBe(false);
    expect(run.bars[1]?.even).toBe(false);
    expect(run.counts).toBe(false);
  });

  it('ft_1_64.AC3 one sixteenth a little short does not move the clock: the long note after it, right in time, is judged gold', () => {
    const chart = chartFromAbc('C D E F | G A B c | c/4B/4A/4G/4 F2 E | C4 |');
    const steps = buildSteps(chart);
    // the last sixteenth comes 40 ms early, the note after it on its place
    const at = steps.findIndex((s) => s.tick === 8 * 480 + 360);
    const run = pulseRun(chart, play(chart, (ms, i) => (i === at + 1 ? ms - 40 : ms)), 80);
    expect(run.notes[at + 2]).toMatchObject({ band: 'gold' });
  });

  it('ft_1_64.AC3 triplets, a 6/8 piece, a pick-up, two hands and ties played in time count', () => {
    const cases: Record<string, Chart> = {
      triplets: chartFromAbc('(3CDE F G | (3cBA G F | E4 |'),
      '6/8': chartFromAbc('C2D E2F | G3 A3 | G2F E2D | C6 |', { meter: '6/8', length: '1/8' }),
      'pick-up': chartFromAbc('G | C D E F | G A B c | c3 |'),
      'two hands': chartFromAbc('V:RH\nC D E F | G A B c | c4 |\nV:LH\nC,2 G,2 | C,2 G,2 | C,4 |'),
      ties: chartFromAbc('C2 D2- | D E F G | A2- A2 | c4 |'),
    };
    for (const [name, chart] of Object.entries(cases)) {
      const run = pulseRun(chart, play(chart, (ms) => ms), chart.tempoMap[0]!.bpm);
      expect([name, run.counts, run.medal]).toEqual([name, true, 'gold']);
    }
  });

  it('ft_1_64.AC2 measures a 6/8 piece in its dotted-quarter beat: 75 ms off is 10% of that beat, gold', () => {
    const chart = chartFromAbc('C3 D3 | E3 F3 | G3 A3 | c6 |', { meter: '6/8', length: '1/8' });
    const run = pulseRun(chart, play(chart, (ms, i) => ms + (i === 3 ? 75 : 0)), chart.tempoMap[0]!.bpm);
    const beatMs = 3 * (60000 / chart.tempoMap[0]!.bpm / 2);
    expect(Math.abs(run.notes[3]!.deviation!)).toBeCloseTo(75 / beatMs, 2);
    expect(run.counts).toBe(true);
  });

  it('ft_1_64.AC6 a swing piece played in time counts at any pace, its eighths swung or even', () => {
    const chart: Chart = { ...chartFromAbc('C D E D E F G A | c2 G2 E F G2 | A G F E D E F D | C8 |', { length: '1/8' }), swing: true };
    const heard = swingOf(chart)!;
    const steps = buildSteps(chart);
    for (const speed of [0.7, 1, 1.3, 1.45]) {
      for (const swung of [true, false]) {
        const at = (ms: number, i: number) => (swung ? tickToMs(chart.tempoMap, heard(steps[i]!.tick), chart.ppq) : ms) / speed;
        const run = pulseRun(chart, play(chart, at), chart.tempoMap[0]!.bpm);
        expect([speed, swung, run.counts, run.medal, run.bpm]).toEqual([speed, swung, true, 'gold', Math.round(chart.tempoMap[0]!.bpm * speed)]);
        expect(runTempo(chart, play(chart, at))!.bpm).toBe(Math.round(chart.tempoMap[0]!.bpm * speed));
      }
    }
  });

  it('ft_1_64.AC2 a fermata held as long as the student likes still counts', () => {
    const chart = chartFromAbc('C D E !fermata!F | G A B c | c4 |');
    const run = pulseRun(chart, play(chart, (ms, i) => ms + (i >= 4 ? 1500 : 0)), chart.tempoMap[0]!.bpm);
    expect(run.counts).toBe(true);
  });
});
