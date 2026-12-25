// Covers core_09.AC100: the sustain pedal is read, drawn, heard and written back.
import { describe, expect, it } from 'vitest';
import { fromChart } from '../editor/fromChart';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { lowestUnder } from '../layout/pedal';
import { layoutStaff } from '../layout/staff';
import { compilePiece } from '../piece/compile';
import { pedalSpans } from './pedal';
import { playbackNotes, soundingAt } from './playback';
import { unrollRepeats } from './repeats';
import type { Chart } from './schema';

const meta = (hands: string[]) => JSON.stringify({ id: 'x', title: 'X', level: 7, status: 'draft', hands, phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const head = 'X:1\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\n';
const compile = (abc: string, hands = ['RH']) => compilePiece({ abc, meta: meta(hands) });
const made = ({ chart, diagnostics }: ReturnType<typeof compile>): Chart => {
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const chartOf = (body: string) => made(compile(`${head}${body}\n`));
const both = (rh: string, lh: string) => made(compile(`${head}V:RH clef=treble\nV:LH clef=bass\nV:RH\n${rh}\nV:LH\n${lh}\n`, ['RH', 'LH']));
const errorsOf = (body: string) => compile(`${head}${body}\n`).diagnostics.map((d) => d.message).join('; ');
const beats = (chart: Chart) => pedalSpans(chart).map((s) => [s.from / 480, s.to / 480]);
const staffOf = (chart: Chart, width = 1920) => layoutStaff(chart, { viewport: { width, height: 1080 } });

describe('the sustain pedal (core_09.AC100)', () => {
  it('is down from its mark to its end, is changed by a second mark, and left open holds to the end', () => {
    expect(beats(chartOf('!ped!C D !ped-up!E F | G !ped!A2 !ped!B | c4 |]'))).toEqual([[0, 2], [5, 7], [7, 12]]);
    expect(beats(chartOf('!ped!C D E F!ped-up! | z4 |]'))).toEqual([[0, 4]]);
    expect(beats(chartOf('!ped!C2 z2 | !ped-up!z4 | c4 |]'))).toEqual([[0, 4]]);
  });

  it('is one pedal, whichever staff writes it', () => {
    expect(beats(both('!ped!c4 | !ped-up!c4 |]', '!ped!C,2 D,2 | !ped!C,4 |]'))).toEqual([[0, 4], [4, 8]]);
    expect(beats(both('c4 | c4 |]', '!ped!C,4 | !ped!C,4 |]'))).toEqual([[0, 4], [4, 8]]);
  });

  it('refuses an end with no start, and the second line of a hand', () => {
    expect(errorsOf('C !ped-up!D E F |]')).toContain('the pedal is not down');
    expect(errorsOf('c4 & !ped!C4 |]')).toContain('first of two lines');
  });

  it('lets a note ring until it comes up or the key is struck again, lit only while held', () => {
    const notes = playbackNotes(chartOf('!ped!C E C !ped-up!G | !ped!.c !ped!d z2 |]'));
    expect(notes.map((n) => [n.startMs, n.endMs, n.ringMs])).toEqual([
      [0, 1000, 2000], [1000, 2000, 3000], [2000, 3000, undefined], [3000, 4000, undefined], [4000, 4500, 5000], [5000, 6000, 8000],
    ]);
    expect(soundingAt(notes, 1500)).toEqual([1]);
  });

  it('goes up at a repeat that jumps away, and holds over one that goes on', () => {
    const { chart } = unrollRepeats(chartOf('|: C2 !ped!D2 :| E2 !ped-up!F2 |]'));
    expect(beats(chart)).toEqual([[2, 4], [6, 10]]);
  });

  it('is drawn under everything that stands under the bottom staff, in parts over a line\'s end', () => {
    const chart = both('c4 | c4 | c4 | c4 | c4 | c4 | c4 | c4 |]', '!ped!C,, C,, C,,2 | !p!E,4 | (C, D, E, F,) | !ped!C,4 | C,4 | C,4 | C,4 | !ped-up!C,4 |]');
    const layout = staffOf(chart, 1000);
    expect(layout.systems.length).toBeGreaterThan(1);
    const { pedals = [] } = layout;
    expect(new Set(pedals.map((p) => p.system)).size).toBe(layout.systems.length);
    for (const p of pedals) {
      const rest = { ...layout, slurs: layout.slurs ?? [], hairpins: [], words: [] };
      expect(p.y - layout.staffSpace).toBeGreaterThanOrEqual(lowestUnder(layout.systems[p.system]!, rest));
      expect(p.x2).toBeGreaterThan(p.x1);
    }
    expect(pedals.at(-1)!.end).toBe('hook');
    expect(layout.words!.filter((w) => w.text === 'Ped.')).toHaveLength(1);
  });

  it('has a hook where its word has no room, and starts at the bar line under a note that fills the bar', () => {
    const tight = staffOf(chartOf('!ped!C/4!ped-up!D/4E/4F/4 G3 | C4 |]'), 700).pedals!;
    expect(tight.map((p) => [p.start, p.end])).toEqual([['hook', 'hook']]);
    const layout = staffOf(chartOf('C4 | !ped!c4 |]'));
    expect(layout.words![0]!.x).toBeLessThan(layout.notes[1]!.column - layout.staffSpace);
  });

  it('comes from MusicXML and goes back out as ABC', () => {
    const pedal = (type: string) => `<direction><direction-type><pedal type="${type}" line="yes"/></direction-type><staff>1</staff></direction>`;
    const note = (step: string) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type></note>`;
    const read = musicXmlToChart(`<score-partwise><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${pedal('start')}${note('C')}${note('D')}${pedal('change')}${note('E')}${note('F')}${pedal('stop')}</measure><measure number="2">${note('C')}${pedal('start')}${note('D')}${note('E')}${note('F')}</measure></part></score-partwise>`, 'x');
    if (!read.ok) throw new Error(read.reason);
    expect(beats(read.chart)).toEqual([[0, 2], [2, 4], [5, 8]]);
    for (const chart of [read.chart, chartOf('z !ped!C z2 | !ped!z2 !ped-up!D2 |]')]) {
      const written = chartToAbc(chart);
      if (!written.ok) throw new Error(written.reason);
      expect(written.warnings).toEqual([]);
      expect(beats(made(compile(written.abc)))).toEqual(beats(chart));
    }
  });

  it('is moved to a place the hand can write, and the piece maker says it leaves it out', () => {
    const chart = chartOf('C4 | D4 |]');
    const written = chartToAbc({ ...chart, directions: [{ track: chart.tracks[0]!.id, kind: 'pedal', startTick: 480, endTick: 3840 }] });
    if (!written.ok) throw new Error(written.reason);
    expect(written.warnings.join()).toContain('a pedal mark moved');
    expect(beats(made(compile(written.abc)))).toEqual([[4, 8]]);
    expect(JSON.stringify(fromChart(chartOf('!ped!C4 |]')))).toContain('1 pedal mark the piece maker cannot write yet');
  });
});
