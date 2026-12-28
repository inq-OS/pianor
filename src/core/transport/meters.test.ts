// A meter change inside a piece in time (core_09.AC78): the click, the beat lane and a learning run's pace follow each bar's meter.
import { describe, expect, it } from 'vitest';
import { sliceChart, unrollRepeats, type Chart } from '../chart';
import { WaitMode } from '../judge/wait';
import { laneDots } from '../layout/beatLane';
import { layoutStaff } from '../layout/staff';
import { learnPace } from '../learn/livePace';
import { compilePiece } from '../piece/compile';
import { Transport, clickTimeMs } from './transport';

function chartOf(body: string, meter = '2/4'): Chart {
  const abc = `X:1\nT:m\nM:${meter}\nL:1/8\nQ:1/4=120\nK:C\n${body}`;
  const meta = { id: 'm', title: 'm', level: 5, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'hand' } };
  const out = compilePiece({ abc, meta: JSON.stringify(meta) });
  if (!out.chart) throw new Error(out.diagnostics.map((d) => d.message).join('\n'));
  return out.chart;
}

// one 2/4 bar, then two 6/8 bars, at quarter 120: a 2/4 click is 500 ms, a 6/8 click (a dotted quarter) 750 ms
const chart = chartOf('c2 d2 |\nM:6/8\ncde fed | c6 |]');

describe('a meter change in time (core_09.AC78)', () => {
  it('core_09.AC78 the click counts in the first meter, then changes its pulse at the change', () => {
    const t = new Transport(chart, { countInBars: 1 });
    t.start(0);
    const plan = t.metronome()!;
    expect(plan).toMatchObject({ beatsPerBar: 2, changes: [{ beat: 4, beatsPerBar: 2, beatQuarters: 1.5 }] });
    // two count-in clicks and bar 1's two, then 6/8's dotted quarters, on the piece's own clock
    expect([0, 1, 2, 3, 4, 5, 6].map((n) => clickTimeMs(plan, n))).toEqual([0, 500, 1000, 1500, 2000, 2750, 3500]);
    expect(t.timeOfTick(chart.bars[1]!.startTick)).toBe(2000);
    expect(t.timeOfTick(chart.bars[2]!.startTick)).toBe(3500);
  });

  it('core_09.AC116 the click counts each bar from its own first beat where only the second part has a pick-up', () => {
    const t = new Transport(unrollRepeats(chartOf('|: c6 | d6 :|: e2 | f6 | g4 :|', '3/4')).chart, { countInBars: 1 });
    t.start(0);
    // three clicks of count-in, four bars of three, the pick-up, and one again at the next bar line; from there on every bar is whole
    expect(t.metronome()!.changes).toEqual([{ beat: 16, beatsPerBar: 3, beatQuarters: 1 }]);
    const even = new Transport(unrollRepeats(chartOf('|: G2 | c6 | d4 :|: e2 | f6 | g4 :|', '3/4')).chart, { countInBars: 1 });
    even.start(0);
    expect(even.metronome()!.changes).toBeUndefined();
  });

  it('core_09.AC116 a section that starts with the first half of a cut bar is counted in from that bar\'s first beat', () => {
    const cut = sliceChart(chartOf('|: G2 | c6 | d4 :|: e2 | f6 | g4 :|', '3/4'), 2, 4);
    const t = new Transport(cut, { countInBars: 1 });
    t.start(0);
    expect(t.timeOfTick(0)).toBe(1500);
  });

  it('core_09.AC116 a section that is one cut bar, or a half of it, is counted in from where it starts in that bar', () => {
    const piece = chartOf('|: G2 | c6 | d4 :|: e2 | f6 | g4 :|', '3/4');
    const beatsBefore = (first: number, last: number) => {
      const t = new Transport(sliceChart(piece, first, last), { countInBars: 1 });
      t.start(0);
      return t.timeOfTick(0)! / 500;
    };
    expect([beatsBefore(2, 3), beatsBefore(2, 2), beatsBefore(3, 3), beatsBefore(3, 4), beatsBefore(0, 1), beatsBefore(1, 2)]).toEqual([3, 3, 5, 5, 5, 3]);
  });

  it('core_09.AC116 a repeat of two bars with a pick-up keeps its count-in when it is played through, whole or as a section', () => {
    const piece = chartOf('|: G2 | c6 :|: A2 | d6 :|', '4/4');
    for (const first of [0, 2]) {
      const t = new Transport(unrollRepeats(sliceChart(piece, first, first + 1)).chart, { countInBars: 1 });
      t.start(0);
      expect(t.timeOfTick(0)! / 500).toBe(7);
    }
  });

  it('core_09.AC78 a click switched on mid-piece joins on the next beat of the bar it is in', () => {
    const t = new Transport(chart, { countInBars: 1 });
    t.start(0);
    expect(t.nextClickMs(2100)).toBe(2750);
    expect(t.metronomeFrom(2100)).toMatchObject({ startAtMs: 2750, firstBeat: 5 });
    expect(t.nextClickMs(1200)).toBe(1500);
  });

  it('core_09.AC78 the beat lane puts its beats on each bar\'s own pulse', () => {
    const layout = layoutStaff(chart, { viewport: { width: 1366, height: 768 } });
    const beats = laneDots(layout, chart, 'above').filter((d) => d.kind !== 'ghost').map((d) => d.tick);
    expect(beats).toEqual([0, 480, 960, 1680, 2400, 3120]);
  });

  it('core_09.AC78 a learning run counts the pulse of the bar the latest key is in', () => {
    const mode = new WaitMode(chart);
    const midis = chart.notes.map((n) => n.midi);
    const events = [0, 500, 1000].flatMap((timeMs, i) => mode.handle({ kind: 'on', midi: midis[i]!, velocity: 80, timeMs, source: 'test' }));
    expect(learnPace(chart, events.slice(0, 1), null)).toMatchObject({ beats: 2 });
    expect(learnPace(chart, events, null)).toMatchObject({ beats: 2, beatQuarters: 1.5, press: { place: 0 } });
  });
});
