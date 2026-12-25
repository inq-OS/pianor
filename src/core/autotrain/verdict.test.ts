// Covers ft_1_35.AC1: the bar's verdict on the fixed clock, its own pace, the lap's landing note, repeats to written bars.
import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith } from '../../../tests/helpers/charts';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent } from '../judge/types';
import { WaitMode } from '../judge/wait';
import { pulseRun } from '../learn/pulse';
import type { Chart } from '../chart';
import { autotrainRulesFor } from './rules';
import { lapSection, playedBars, sectionWrittenBars, tempoVerdict } from './verdict';

/** `bars` bars of four quarter notes at 120 BPM as written. */
const quarters = (bars: number): Chart => chartWith(Array.from({ length: bars * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })));

/** The keys of `chart` played right, step `i` at `times[i]`; `wrong` a wrong key just before a step. */
function played(chart: Chart, times: readonly number[], wrong: number[] = []): JudgeEvent[] {
  const mode = new WaitMode(chart);
  return buildSteps(chart).flatMap((step, i) => [
    ...(wrong.includes(i) ? mode.handle({ kind: 'on', midi: 100, velocity: 80, timeMs: times[i]! - 50, source: 'test' }) : []),
    ...step.noteIndices.flatMap((n) => mode.handle({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs: times[i]!, source: 'test' })),
  ]);
}

/** Each step at `quarterMs` a quarter from 1000 ms, with `extra(i)` ms added. */
const at = (chart: Chart, quarterMs: number, extra: (i: number) => number = () => 0): number[] => buildSteps(chart).map((s, i) => 1000 + (s.tick / 480) * quarterMs + extra(i));

const rules = autotrainRulesFor(undefined);

describe('the Pulse clock fixed at the pass tempo (ft_1_35 rule 4)', () => {
  it('ft_1_35.AC1 judges every note against the click\'s beat, with no lock-on and no following', () => {
    const chart = quarters(3);
    // played steadily 25% slower than the click at 100 BPM (a beat of 600 ms): each gap is a quarter of a beat late, out of band
    const slow = pulseRun(chart, played(chart, at(chart, 750)), null, { fixedBpm: 100 });
    expect(slow.notes.slice(1).every((n) => n.band === 'out')).toBe(true);
    expect(slow.notes[1]!.deviation).toBeCloseTo(0.25, 3);
    // the following clock locks on to the same steady playing and calls it gold
    expect(pulseRun(chart, played(chart, at(chart, 750)), 100).bars.every((b) => b?.even)).toBe(true);
  });

  it('ft_1_35.AC1 gives each bar its own pace as BPM on the first tempo mark, a stop left out', () => {
    const chart = quarters(3);
    const run = pulseRun(chart, played(chart, at(chart, 600, (i) => (i >= 4 ? -60 * (i - 3) : 0) + (i >= 9 ? 2000 : 0))), null, { fixedBpm: 100 });
    // bar 1: gaps of 540 ms for written 500 ms at 120: a pace of 120 * 500 / 540
    expect(run.bars[0]!.paceBpm).toBeCloseTo(100, 3);
    expect(run.bars[1]!.paceBpm).toBeCloseTo((120 * 500) / 540, 3);
    expect(run.bars[2]!.stopped).toBe(true);
    expect(run.bars[2]!.paceBpm).toBeCloseTo((120 * 500) / 540, 3);
  });
});

describe('a bar clean, even and at tempo (ft_1_35 rule 4)', () => {
  const bar = (over: Partial<{ even: boolean; wrong: boolean; stopped: boolean; paceBpm: number | null }>) => ({ even: true, wrong: false, stopped: false, medal: 'gold' as const, paceBpm: 100, ...over });

  it('ft_1_35.AC1 is at tempo no slower than slowBy below the pass tempo and rushes past rushBy above it', () => {
    expect(tempoVerdict(bar({ paceBpm: 95 }), 100, rules)).toBe('clean');
    expect(tempoVerdict(bar({ paceBpm: 94.9 }), 100, rules)).toBe('slow');
    expect(tempoVerdict(bar({ paceBpm: 115 }), 100, rules)).toBe('clean');
    expect(tempoVerdict(bar({ paceBpm: 115.1 }), 100, rules)).toBe('rush');
    expect(tempoVerdict(bar({ paceBpm: null }), 100, rules)).toBe('clean');
  });

  it('ft_1_35.AC1 puts a wrong key before a stop, a stop before a rush, uneven before slow', () => {
    expect(tempoVerdict(bar({ wrong: true, even: false, stopped: true }), 100, rules)).toBe('wrong');
    expect(tempoVerdict(bar({ stopped: true, even: false, paceBpm: 200 }), 100, rules)).toBe('stop');
    expect(tempoVerdict(bar({ even: false, paceBpm: 200 }), 100, rules)).toBe('rush');
    expect(tempoVerdict(bar({ even: false, paceBpm: 50 }), 100, rules)).toBe('uneven');
  });

  it('ft_1_35.AC1 is a pure function of the bar\'s judge events, the same however often it is read', () => {
    const chart = quarters(4);
    const events = played(chart, at(chart, 600, (i) => (i === 6 ? 150 : 0)), [9]);
    const read = () => playedBars(chart, pulseRun(chart, events, null, { fixedBpm: 100 }), 100 / 1.2, [0, 1, 2, 3], rules, null).map((b) => b.verdict);
    expect(read()).toEqual(['clean', 'uneven', 'wrong', 'clean']);
    expect(read()).toEqual(read());
  });

  it('ft_1_35.AC6 counts each bar\'s steps, its steps with a wrong key and its steps off the beat for the error rate of passes and the final pass', () => {
    const chart = quarters(4);
    // a wrong key before step 9 (bar 3), step 6 late (bar 2), bar 4 played a fifth slower than the click
    const events = played(chart, at(chart, 600, (i) => (i === 6 ? 150 : 0) + (i >= 12 ? (i - 11) * 150 : 0)), [9]);
    const bars = playedBars(chart, pulseRun(chart, events, null, { fixedBpm: 100 }), 100 / 1.2, [0, 1, 2, 3], rules, null);
    expect(bars.map((b) => [b.notes, b.wrongNotes, b.offNotes])).toEqual([[4, 0, 0], [4, 0, 1], [4, 1, 0], [4, 0, 4]]);
  });

  it('ft_1_35.AC6 counts a late note once when the next is back on the click, twice when that one is late too', () => {
    const chart = quarters(3);
    const read = (extra: (i: number) => number) => playedBars(chart, pulseRun(chart, played(chart, at(chart, 600, extra)), null, { fixedBpm: 100 }), 100 / 1.2, [0, 1, 2], rules, null);
    expect(read((i) => (i === 6 ? 150 : 0)).map((b) => [b.offNotes, b.back])).toEqual([[0, undefined], [1, [7]], [0, undefined]]);
    // over the bar line: the late note's bar has the mistake, the next bar none
    expect(read((i) => (i === 7 ? 150 : 0)).map((b) => [b.offNotes, b.back])).toEqual([[0, undefined], [1, undefined], [0, [8]]]);
    // late, then early by as much: neither stands on the click
    expect(read((i) => (i === 5 ? 150 : i === 6 ? -150 : 0)).map((b) => b.offNotes)).toEqual([0, 2, 0]);
  });

  it('ft_1_35.AC6 a late or early last note of a bar leaves the next bar clean and at tempo, whatever that bar holds', () => {
    // two bars of quarters, then a bar of one whole note and a bar of quarters
    const chart = chartWith([...Array.from({ length: 8 }, (_, i) => ({ tick: i * 480, dur: 480, midi: 60 + (i % 4) })), { tick: 3840, dur: 1920, midi: 64 }, ...Array.from({ length: 4 }, (_, i) => ({ tick: 5760 + i * 480, dur: 480, midi: 60 + i }))]);
    const read = (late: number, clock: { fixedBpm?: number }) => playedBars(chart, pulseRun(chart, played(chart, at(chart, 600, (i) => (i === 7 ? late * 600 : 0))), 100, clock), 100 / 1.2, [0, 1, 2, 3], rules, null);
    for (const late of [0.25, -0.25, 0.4, -0.4]) {
      // on the click, and on the clock that follows the student in the final pass
      for (const clock of [{ fixedBpm: 100 }, {}]) {
        expect(read(late, clock).map((b) => [b.verdict, b.offNotes]), `${late} ${JSON.stringify(clock)}`).toEqual([['clean', 0], ['uneven', 1], ['clean', 0], ['clean', 0]]);
      }
    }
  });

  it('ft_1_35.AC6 an early last note of a short bar is no rush while the pass goes on, nor after the next note', () => {
    const chart = chartFromAbc('C D | E F | G A | B c |', { meter: '2/4' });
    const events = played(chart, at(chart, 600, (i) => (i === 3 ? -180 : 0)));
    const upTo = (steps: number, awaited: number | null) => playedBars(chart, pulseRun(chart, events.filter((e) => e.type !== 'NoteJudged' || e.stepIndex < steps), null, { fixedBpm: 100 }), 100 / (chart.tempoMap[0]!.bpm / 100), [0, 1, 2, 3], rules, awaited);
    expect(upTo(4, 2).at(-1)).toMatchObject({ verdict: 'uneven', offNotes: 1, done: true });
    expect(upTo(5, 2)[1]).toMatchObject({ verdict: 'uneven', offNotes: 1 });
  });

  it('ft_1_35.AC6 a last note a little late or early, inside the band, makes no short bar slow; a steady slowness does', () => {
    const chart = chartFromAbc('C D E | F G A | B c B | A G F |', { meter: '3/4' });
    const bpm = chart.tempoMap[0]!.bpm;
    const read = (extra: (i: number) => number) => playedBars(chart, pulseRun(chart, played(chart, at(chart, 600, extra)), null, { fixedBpm: 100 }), (100 * 100) / bpm, [0, 1, 2, 3], rules, null).map((b) => [b.verdict, b.offNotes]);
    const fine = Array.from({ length: 4 }, () => ['clean', 0]);
    for (const late of [0.18, -0.18]) expect(read((i) => (i === 5 ? late * 600 : 0)), String(late)).toEqual(fine);
    expect(read((i) => i * 48).slice(1)).toEqual([['slow', 3], ['slow', 3], ['slow', 3]]);
  });

  it('ft_1_35.AC6 a slightly late last note, still in the band, costs nothing in the final pass, whose clock it moves', () => {
    const verdicts = (meter: string, bars: string, bpm: number, step: number, lateMs: number) => {
      const chart = chartFromAbc(bars, { meter, length: '1/8' });
      const count = chart.bars.length;
      const run = pulseRun(chart, played(chart, at(chart, 60000 / bpm, (i) => (i === step ? lateMs : 0))), bpm);
      return playedBars(chart, run, (100 * bpm) / chart.tempoMap[0]!.bpm, Array.from({ length: count }, (_, i) => i), rules, null).map((b) => [b.verdict, b.offNotes]);
    };
    // a quick beat, where two hands 50 ms apart are in time, and a slow one at the band's edge
    expect(verdicts('3/8', 'CDE|FGA|Bcd|cBA|GFE|DEF|', 160, 5, 53)).toEqual(Array.from({ length: 6 }, () => ['clean', 0]));
    expect(verdicts('6/8', 'CDEFGA|BcdcBA|GFEDEF|GABcBA|GFEDEF|EDCDEC|', 60, 11, 290)).toEqual(Array.from({ length: 6 }, () => ['clean', 0]));
  });

  it('ft_1_35.AC6 counts one pause as the one step it held back, not as every step of its bar', () => {
    const chart = quarters(3);
    const counted = (extra: (i: number) => number) => playedBars(chart, pulseRun(chart, played(chart, at(chart, 600, extra)), null, { fixedBpm: 100 }), 100 / 1.2, [0, 1, 2], rules, null).map((b) => b.offNotes);
    // step 6 comes 300 ms late and the rest after it, all in time from there: bar 2 is an eighth longer than the click's
    expect(counted((i) => (i >= 6 ? 300 : 0))).toEqual([0, 1, 0]);
    // a bar steadily slower than the click by more than its limit, each gap in time: every step of it
    expect(counted((i) => (i >= 4 ? (Math.min(i, 7) - 3) * 60 : 0))).toEqual([0, 4, 0]);
    // a bar with no gap in time has its steps off the beat by themselves: two half notes, the second one late
    const halves = chartWith(Array.from({ length: 4 }, (_, i) => ({ tick: i * 960, dur: 960, midi: 60 + i })));
    const late = pulseRun(halves, played(halves, at(halves, 600, (i) => (i >= 1 ? 300 : 0))), null, { fixedBpm: 100 });
    expect(playedBars(halves, late, 100 / 1.2, [0, 1], rules, null).map((b) => b.offNotes)).toEqual([1, 0]);
  });

  it('ft_1_35.AC1 calls a bar done only once the step awaited is past it', () => {
    const chart = quarters(3);
    const steps = 6;
    const events = played(chart, at(chart, 600)).filter((e) => e.type !== 'NoteJudged' || e.stepIndex < steps);
    const bars = playedBars(chart, pulseRun(chart, events, null, { fixedBpm: 100 }), 100 / 1.2, [0, 1, 2], rules, 1);
    expect(bars.map((b) => [b.bar, b.done])).toEqual([[0, true], [1, false]]);
  });
});

describe('the lap\'s section (ft_1_35 rule 6) and the written bars (rule 9)', () => {
  it('ft_1_35.AC2 a lap is the bar and the first step of the bar after it, or the bar alone at the end', () => {
    const chart = quarters(3);
    const lap = lapSection(chart, 1, 1);
    expect(buildSteps(lap).map((s) => s.bar)).toEqual([0, 0, 0, 0, 1]);
    expect(buildSteps(lapSection(chart, 2, 2)).length).toBe(4);
  });

  it('ft_1_35.AC4 maps each played bar of a repeat to its written bar', () => {
    const chart = chartFromAbc('C D E F |: G A B c :| c B A G |');
    expect(sectionWrittenBars(chart, 0, 2)).toEqual([0, 1, 1, 2]);
    expect(sectionWrittenBars(chart, 1, 2)).toEqual([1, 1, 2]);
  });
});
