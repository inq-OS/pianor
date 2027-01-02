// Covers core_09.AC99: 5/4, 5/8 and 7/8, and the groups their bars fall into; core_09.AC120: 2/8 and 4/8; core_09.AC121: 3/2; core_09.AC122: 1/4; and core_09.AC123: 6/4, 12/16 and their kind, core_09.AC124: the dotted whole note.
import { describe, expect, it } from 'vitest';
import { timingTruthRun } from '../autoplay/timingTruth';
import { hasBacking } from '../backing/songBacking';
import { fromChart } from '../editor/fromChart';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { laneDots } from '../layout/beatLane';
import { layoutStaff } from '../layout/staff';
import { compilePiece } from '../piece/compile';
import { pieceFeatures } from '../properties/features';
import { parseLevels } from '../piece/levelsTable';
import { Random } from '../random';
import { hasRhythms, pieceQuestions } from '../rhythm/piece';
import { tempoMark } from '../text/marks';
import { songChart } from '../song/songChart';
import { Transport } from '../transport';
import levelsJson from '../../../content/curriculum/levels.json';
import { chartSchema, type Chart } from './schema';
import { beamStarts, beatQuarters, groupedMeter, groupPulses, helpBeatTicks, isCompound, meterText, noteLengthOf, pulsesPerBar, ticksPerBar } from './time';

const meta = JSON.stringify({ id: 'x', title: 'X', level: 7, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const compile = (meter: string, body: string) => compilePiece({ abc: `X:1\nM:${meter}\nL:1/8\nQ:1/4=100\nK:C\n${body}\n`, meta });
const chartOf = (meter: string, body: string): Chart => {
  const { chart, diagnostics } = compile(meter, body);
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const staffOf = (chart: Chart) => layoutStaff(chart, { viewport: { width: 1920, height: 1080 } });
const beamed = (chart: Chart) => staffOf(chart).beams.map((b) => b.notes.length);
const strongDots = (chart: Chart) => laneDots(staffOf(chart), chart, 'above').filter((d) => d.kind === 'group' || d.kind === 'downbeat').map((d) => d.tick);

const chartRead = (read: ReturnType<typeof musicXmlToChart>): Chart => {
  if (!read.ok) throw new Error(read.reason);
  return read.chart;
};

describe('odd meters (core_09.AC99)', () => {
  it('count and group a bar as printed music usually does', () => {
    expect([[5, 4], [5, 8], [7, 8]].map(([num, den]) => [pulsesPerBar({ num: num!, den: den! }), groupPulses({ num: num!, den: den! })])).toEqual([[5, [3]], [5, [3]], [7, [2, 4]]]);
    expect(beamStarts({ num: 7, den: 8 })).toEqual([0, 480, 960]);
    expect(beamStarts({ num: 5, den: 4 })).toBeUndefined();
    expect(groupPulses({ num: 4, den: 4 })).toEqual([]);
  });

  it('beam by their groups: 2+2+3 in 7/8, 3+2 in 5/8, by the quarter in 5/4', () => {
    expect(beamed(chartOf('7/8', 'cdefgfe | c2 dedcd |]'))).toEqual([2, 2, 3, 2, 3]);
    expect(beamed(chartOf('5/8', 'cdefg |]'))).toEqual([3, 2]);
    expect(beamed(chartOf('5/4', 'cdefgfedcd |]'))).toEqual([2, 2, 2, 2, 2]);
  });

  it('beam a pick-up by the end of the bar it completes', () => {
    expect(beamed(chartOf('7/8', 'cdef | gfedcde | c3 |]'))).toEqual([3, 2, 2, 3]);
    expect(strongDots(chartOf('7/8', 'cdef | gfedcde | c3 |]'))).toEqual([240, 960, 1440, 1920, 2640, 3120]);
  });

  it('take the groups a piece writes, also in nine eighths, and change them at a bar line', () => {
    const chart = chartOf('(3+2+2)/8', 'cdefgfe |\nM:2+2+3/8\ncdefgfe |\nM:2+2+2+3/8\ncdefgfedc |]');
    expect(chart.meterMap).toEqual([{ tick: 0, num: 7, den: 8, groups: [3, 2, 2] }, { tick: 1680, num: 7, den: 8 }, { tick: 3360, num: 9, den: 8, groups: [2, 2, 2, 3] }]);
    expect(beamed(chart)).toEqual([3, 2, 2, 2, 2, 3, 2, 2, 2, 3]);
    expect(isCompound(chart.meterMap[2]!)).toBe(false);
    // the staff prints a time signature only where its numbers change
    expect(staffOf(chart).timeSignatures.map((t) => [t.num, t.den])).toEqual([[7, 8], [9, 8]]);
    expect(chartSchema.safeParse({ ...chart, meterMap: [{ tick: 0, num: 7, den: 8, groups: [3, 3] }] }).success).toBe(false);
  });

  it('keep no groups that say nothing new', () => {
    for (const [groups, den] of [[[2, 2, 3], 8], [[3, 2], 4], [[3, 3], 8], [[2, 1], 4]] as const) expect(groupedMeter(groups, den)).toEqual({ num: groups.reduce<number>((a, b) => a + b, 0), den });
    expect(meterText(groupedMeter([2, 3], 4))).toBe('(2+3)/4');
  });

  it('are refused when the groups make no meter the game reads, or are written badly', () => {
    for (const meter of ['3+3+2/8', '(2+3/8', '2+3)/8', '7/4']) expect(compile(meter, 'c4 |]').diagnostics.map((d) => d.message).join()).toContain(`meter "${meter}" is not supported yet`);
  });

  it('click high where a group starts, also after a change', () => {
    const transport = new Transport(chartOf('7/8', 'cdefgfe |\nM:5/4\nc4 d4 e2 |\nM:4/4\nc8 |]'), { countInBars: 1 });
    transport.start(0);
    const plan = transport.metronomeFrom(0)!;
    expect(plan.groupBeats).toEqual([2, 4]);
    expect(plan.changes!.map((c) => c.groupBeats)).toEqual([[3], undefined]);
  });

  it('come from MusicXML and go back out as ABC with their groups', () => {
    const notes = 'CDEFGAB'.split('').map((s) => `<note><pitch><step>${s}</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>eighth</type></note>`).join('');
    const read = (beats: string) => musicXmlToChart(`<score-partwise><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>2</divisions><time><beats>${beats}</beats><beat-type>8</beat-type></time></attributes>${notes}</measure></part></score-partwise>`, 'x');
    expect(chartRead(read('7')).meterMap).toEqual([{ tick: 0, num: 7, den: 8 }]);
    const chart = chartRead(read('3+2+2'));
    expect(chart.meterMap).toEqual([{ tick: 0, num: 7, den: 8, groups: [3, 2, 2] }]);
    for (const from of [chart, chartOf('7/8', 'cdefgfe |\nM:(2+3)/8\ncdefg |\nM:(3+2)/8\ncdefg |]')]) {
      const written = chartToAbc(from);
      if (!written.ok) throw new Error(written.reason);
      const back = compilePiece({ abc: written.abc, meta });
      expect(back.chart?.meterMap).toEqual(from.meterMap);
    }
  });

  it('keep a change of groups between the parts of a song, and are refused where groups cannot be held', () => {
    const parts = [chartOf('(3+2+2)/8', 'cdefgfe |]'), chartOf('7/8', 'cdefgfe |]')].map((c, i) => ({ ...c, id: `p${i}` }));
    const song = { schemaVersion: 1, id: 's', title: 'S', nodes: parts.map((p, i) => ({ kind: 'piece' as const, id: `n${i}`, piece: p.id, name: p.id })) };
    const joined = songChart(song as unknown as Parameters<typeof songChart>[0], (id) => parts.find((p) => p.id === id));
    expect(joined!.chart.meterMap.map((m) => m.groups)).toEqual([[3, 2, 2], undefined]);
    const nine = chartOf('2+2+2+3/8', 'cdefgfedc | c6 c3 |]');
    expect(JSON.stringify(fromChart(nine))).toContain('(2+2+2+3)/8: the piece maker writes no groups');
    expect(hasBacking(nine)).toBe(false);
  });

  it('ask no rhythm from bars in groups of their own', () => {
    const bars = 'c3 d3 e3 | c2d e2f g3 | c3 d2e f3 | cde f3 g3 |', grouped = 'c2 d2 e2 f3 | cd ef g2 a3 | c4 d2 e3 | c2 de f2 g3';
    expect(hasRhythms(chartOf('9/8', `${bars} c9 |]`.replace('c9', 'c6 c3')))).toBe(true);
    expect(hasRhythms(chartOf('2+2+2+3/8', `${grouped} |]`))).toBe(false);
    const mixed = chartOf('9/8', `${bars} cde fga g3 |\nM:2+2+2+3/8\n${grouped} |]`);
    const asked = pieceQuestions(mixed, { hands: 'RH', bpm: 60, bars: 2, places: { RH: [[60, 62, 64, 65, 67]], LH: [[48, 50, 52, 53, 55]] } }, new Random(1));
    // the fifth bar stands beside a grouped one, so only the first two pairs are asked
    expect(new Set(asked.map((q) => q.bar.id)).size).toBe(2);
  });

  it('core_09.AC120 2/8 and 4/8 keep the quarter beat of the 2/4 around them, eighths beamed in pairs (Bartók, For Children, book 1 No. 19)', () => {
    const chart = chartOf('2/8', 'c/d/e/f/ |\nM:4/8\ncdef |\nM:2/4\ncd e2 |]');
    expect(chart.meterMap.map((m) => pulsesPerBar(m))).toEqual([1, 2, 2]);
    expect(beamed(chart)).toEqual([4, 2, 2, 2]);
    expect(staffOf(chart).timeSignatures.map((t) => [t.num, t.den])).toEqual([[2, 8], [4, 8], [2, 4]]);
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    expect(compilePiece({ abc: written.abc, meta }).chart?.meterMap).toEqual(chart.meterMap);
    expect(timingTruthRun('eighths', chart).findings).toEqual([]);
    expect(helpBeatTicks({ num: 4, den: 8 })).toBe(480);
    expect(helpBeatTicks({ num: 6, den: 8 })).toBe(240);
    expect(pieceFeatures(chart)).not.toContain('oddMeter');
  });

  it('core_09.AC121 3/2 is read with three half-note beats, and is no odd meter (Bartók, For Children, book 1 No. 30)', () => {
    const chart = chartOf('3/2', 'c2 c2 c2 B2 A2 A2 | c8- c4 |\nM:4/4\nG4 G2 G2 |]');
    expect(chart.meterMap.map((m) => pulsesPerBar(m))).toEqual([3, 4]);
    expect(staffOf(chart).timeSignatures.map((t) => [t.num, t.den])).toEqual([[3, 2], [4, 4]]);
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    expect(compilePiece({ abc: written.abc, meta }).chart?.notes.map((n) => n.dur)).toEqual(chart.notes.map((n) => n.dur));
    expect(timingTruthRun('three-two', chart).findings).toEqual([]);
    expect(pieceFeatures(chart)).not.toContain('oddMeter');
  });

  it('core_09.AC122 a lone bar of 1/4 is read, counted as one quarter beat and judged like any other (Bartók, For Children, book 2 No. 11)', () => {
    const chart = chartOf('3/4', 'c2 c2 c2 |\nM:1/4\nz2 |\nM:3/4\nd/d/e/d/ A2 c2 |\nM:1/4\ncd |\nM:2/4\nc2 c2 |]');
    expect(chart.meterMap.map((m) => pulsesPerBar(m))).toEqual([3, 1, 3, 1, 2]);
    expect(staffOf(chart).timeSignatures.map((t) => [t.num, t.den])).toEqual([[3, 4], [1, 4], [3, 4], [1, 4], [2, 4]]);
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    expect(compilePiece({ abc: written.abc, meta }).chart?.meterMap).toEqual(chart.meterMap);
    expect(timingTruthRun('one-four', chart).findings).toEqual([]);
    expect(pieceFeatures(chart)).not.toContain('oddMeter');
    const opens = new Transport(chartOf('1/4', 'cd |\nM:2/4\nc2 c2 |]'), { countInBars: 1 });
    opens.start(0);
    expect(opens.countIn(0)?.beats).toBe(2);
  });

  it('core_09.AC123 6/4, 9/4, 6/16, 9/16 and 12/16 count in beats of three of their notes, 4/2 in halves', () => {
    const counts = [[6, 4], [9, 4], [6, 16], [9, 16], [12, 16], [4, 2]].map(([num, den]) => ({ num: num!, den: den! }));
    expect(counts.map((m) => [pulsesPerBar(m), beatQuarters(m), isCompound(m)])).toEqual([[2, 3, true], [3, 3, true], [2, 0.75, true], [3, 0.75, true], [4, 0.75, true], [4, 2, false]]);
    expect([tempoMark(90, false, 3), tempoMark(60, false, 0.75)]).toEqual(['\u{1D15E}·30', '♪·80']);
  });

  const played = (name: string, chart: Chart) => {
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    const back = compilePiece({ abc: written.abc, meta }).chart;
    expect(back?.meterMap).toEqual(chart.meterMap);
    expect(back?.notes.map((n) => [n.tick, n.dur])).toEqual(chart.notes.map((n) => [n.tick, n.dur]));
    expect(back?.tuplets).toEqual(chart.tuplets);
    expect(timingTruthRun(name, chart).findings).toEqual([]);
    expect(pieceFeatures(chart)).not.toContain('oddMeter');
  };

  it('core_09.AC123 6/4 is read, clicked twice a bar, drawn, written back and judged, and goes over into 3/2 (Gurlitt Op. 101 No. 18)', () => {
    const chart = chartOf('6/4', 'c4 d2 e4 f2 | cdef g2 a4 g2 |\nM:3/2\nc4 d4 e4 |]');
    expect(beamed(chart)).toEqual([2, 2]);
    expect(staffOf(chart).timeSignatures.map((t) => [t.num, t.den])).toEqual([[6, 4], [3, 2]]);
    const transport = new Transport(chart, { countInBars: 1 });
    transport.start(0);
    expect(transport.countIn(0)?.beats).toBe(2);
    expect(transport.metronomeFrom(0)!.changes!.map((c) => [c.beatsPerBar, c.beatQuarters])).toEqual([[3, 2]]);
    played('six-four', chart);
  });

  it('core_09.AC123 12/16 is clicked four times a bar, beamed in threes, written back and judged, also after 2/4 (Gurlitt Op. 74 No. 14)', () => {
    const chart = chartOf('2/4', 'c2 d2 |\nM:12/16\nc3/2- c/d/c/ c/d/e/f3/2 | c/d/e/ f z/ g3/2 a3/2 |]');
    expect(beamed(chart)).toEqual([3, 3, 3]);
    expect(staffOf(chart).timeSignatures.map((t) => [t.num, t.den])).toEqual([[2, 4], [12, 16]]);
    expect(strongDots(chart)).toEqual([0, 960, 2400]);
    played('twelve-sixteen', chart);
  });

  it('core_09.AC123 rests written back in 12/16 and 6/4 finish the beat begun and never hide where the next one starts', () => {
    const written = (meter: string, body: string) => {
      const read = chartToAbc(chartOf(meter, body));
      return read.ok ? read.abc.split('V:RH\n').at(-1)!.trim() : read.reason;
    };
    expect(written('12/16', 'c3/2 z9/2 | c/d/e/ f z/ z3 | c3/2 z3/2 z/ c/d/e/f |]')).toBe('c3/2 z3/2 z3 | c/2 d/2 e/2 f z/2 z3 | c3/2 z3/2 z/2 c/2 d/2 e/2 f |]');
    expect(written('6/4', 'c2 z10 |]')).toBe('c2 z4 z6 |]');
  });

  it('core_09.AC124 a level that allows a meter allows the one note that fills its bar, where there is one', () => {
    for (const { level, meters, noteValues } of parseLevels(JSON.stringify(levelsJson)).levels) for (const meter of meters) {
      const value = noteLengthOf(ticksPerBar(meter));
      if (value) expect(noteValues, `level ${level}, ${meterText(meter)}`).toContain(value);
    }
  });

  it('core_09.AC123 a tuplet may fill a dotted-eighth beat, or a dotted-half one', () => {
    played('duplet of sixteenths', chartOf('12/16', '(2c/d/ c/d/e/ (4c/d/e/f/ c3/2 |]'));
    played('duplet of quarters', chartOf('6/4', '(2c2d2 (3cde f2 g2 |]'));
    expect(compile('12/16', 'c/ (2c/d/ c/c/ c3/2 c3/2 |]').diagnostics.map((d) => d.message).join()).toContain('a beat is three sixteenths');
  });

  it('core_09.AC124 a note over a whole bar of 6/4, 3/2 or 12/8 is one dotted whole note, with the wide head and a dot and no stem', () => {
    for (const meter of ['6/4', '3/2', '12/8']) {
      const chart = chartOf(meter, 'c12 | z12 |]'), [note] = staffOf(chart).notes;
      expect(note).toMatchObject({ value: 'whole', filled: false, stem: null, dot: expect.anything() });
      // the rest of a whole bar stays the plain one
      expect(staffOf(chart).rests.map((r) => [r.value, r.dot])).toEqual([['whole', null]]);
      played(`whole bar of ${meter}`, chart);
    }
  });

  it('core_09.AC120 a piece that opens with a bar of one beat counts in with two clicks, never one', () => {
    const beats = (chart: Chart) => {
      const transport = new Transport(chart, { countInBars: 1 });
      transport.start(0);
      return transport.countIn(0)?.beats;
    };
    expect(beats(chartOf('2/8', 'cd |\nM:4/8\ncdef |]'))).toBe(2);
    expect(beats(chartOf('4/8', 'cdef |]'))).toBe(2);
    expect(beats(chartOf('6/8', 'cdefga |]'))).toBe(2);
  });

  it('are judged right when played in time', () => {
    const chart = chartOf('7/8', 'cdefgfe | c2 d2 e3 |\nM:5/4\nc4 d4 e2 |]');
    expect(timingTruthRun('odd', chart).findings).toEqual([]);
  });
});
