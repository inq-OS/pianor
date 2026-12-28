// Covers core_09.AC103: octave lines (8va, 8vb, 15ma, 15mb), printed an octave or two away from what sounds.
import { describe, expect, it } from 'vitest';
import { timingTruthRun } from '../autoplay/timingTruth';
import { findThings } from '../concepts';
import { fromChart } from '../editor/fromChart';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { playedMark } from '../layout/playedMark';
import { layoutStaff } from '../layout/staff';
import { shiftPlaces } from '../layout/staffGap';
import { compilePiece } from '../piece/compile';
import { asPrinted } from './octaveLines';
import { unrollRepeats } from './repeats';
import { chartSchema, type Chart } from './schema';
import { sliceChart } from './section';

const meta = (hands: string[]) => JSON.stringify({ id: 'x', title: 'X', level: 7, status: 'draft', hands, phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const compile = (body: string, hands = ['RH']) => compilePiece({ abc: `X:1\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n${body}\n`, meta: meta(hands) });
const chartOf = (body: string, hands?: string[]): Chart => {
  const { chart, diagnostics } = compile(body, hands);
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const refusals = (body: string) => compile(body).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
const staffOf = (chart: Chart, options = {}) => layoutStaff(chart, { viewport: { width: 1920, height: 1080 }, ...options });
const places = (chart: Chart) => staffOf(chart).notes.map((n) => n.position);
const linesIn = (chart: Chart) => (chart.directions ?? []).map(({ kind, startTick, endTick }) => [kind, startTick, endTick]);

describe('octave lines (core_09.AC103)', () => {
  const tune = "c d !8va(!c' d' | e' g'!8va)! e d |]";

  it('keep the pitch that sounds and print it an octave away', () => {
    const chart = chartOf(tune);
    expect(chart.notes.map((n) => n.midi)).toEqual([72, 74, 84, 86, 88, 91, 76, 74]);
    expect(linesIn(chart)).toEqual([['8va', 960, 2880]]);
    expect(asPrinted(chart).notes.map((n) => n.spelling.octave)).toEqual([5, 5, 5, 5, 5, 5, 5, 5]);
    expect(places(chart)).toEqual([5, 6, 5, 6, 7, 9, 7, 6]);
    expect(asPrinted(chart).notes.map((n) => n.midi)).toEqual(chart.notes.map((n) => n.midi));
    for (const [kind, by] of [['8vb', 7], ['15ma', -14], ['15mb', 14]] as const) expect(places(chartOf(`!${kind}(!c d!${kind})! e f |]`))).toEqual([5 + by, 6 + by, 7, 8]);
  });

  it('are the same chart where there is none', () => {
    const plain = chartOf('c d e f |]');
    expect(asPrinted(plain)).toBe(plain);
    expect(staffOf(plain).octaves).toBeUndefined();
  });

  it('stand clear over the notes, with their sign, and go on over a line of the page', () => {
    const layout = staffOf(chartOf("!8va(!c' d' e' f' | g' a' b' c'' | c' d' e' f'!8va)! | c4 |]"), { barsPerLine: 2 });
    expect(layout.words!.map((w) => w.text)).toEqual(['8va', '(8va)']);
    expect(layout.octaves!.map((o) => Math.sign(o.hook))).toEqual([0, 1]);
    for (const line of layout.octaves!) {
      const under = layout.notes.filter((n) => n.system === line.system && n.column < line.x2);
      expect(line.y).toBeLessThan(Math.min(...under.map((n) => Math.min(n.y - n.headRy, n.stem?.y2 ?? n.y))) - 0.5 * layout.staffSpace);
      expect(line.y).toBeGreaterThan(0);
    }
  });

  it('stand under the notes for 8vb, clear of the pedal line', () => {
    const layout = staffOf(chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nc4 |]\nV:LH\n!ped!!8vb(!C,, D,, E,, F,,!8vb)! |]', ['RH', 'LH']));
    const line = layout.octaves![0]!, staff = layout.systems[0]!.staves[1]!;
    expect(line.staff).toBe(1);
    expect(line.hook).toBeLessThan(0);
    expect(line.y).toBeGreaterThan(staff.bottomLineY);
    expect(layout.pedals![0]!.y - line.y).toBeGreaterThan(layout.staffSpace);
  });

  it('keep the bracket of an ending over them', () => {
    const layout = staffOf(chartOf("|: c4 |1 !8va(!c'4!8va)! :|2 e4 |]"));
    expect(layout.octaves![0]!.y - layout.endings![0]!.y).toBeGreaterThan(layout.staffSpace);
  });

  it('put a wrong key where the line has it printed', () => {
    const chart = chartOf(tune), layout = staffOf(chart), mark = playedMark(layout, chart, [2], 86)!;
    expect(mark.y).toBeCloseTo(layout.notes[3]!.y);
  });

  it('are read where they are printed, and judged as they sound', () => {
    const chart = chartOf(tune);
    expect(findThings(chart, 'reading').map((f) => f.thing)).toEqual(['treble C5', 'treble D5', 'treble E5', 'treble G5']);
    expect(timingTruthRun('octave', chart).findings).toEqual([]);
  });

  it('between the staves stand clear of both hands, the names and the marks, in the short gap too', () => {
    const two = (rh: string, lh: string) => chartOf(`V:RH clef=treble\nV:LH clef=bass\nV:RH\n${rh}\nV:LH\n${lh}`, ['RH', 'LH']);
    const charts = [
      two('!8vb(!C, D, E, F,!8vb)! |]', 'C, D, E, F, |]'), two('!p!!8vb(!C, D, !f!E, F,!8vb)! |]', 'F, A, C B, |]'),
      two('!p!c d e f |]', '!8va(!G A B G!8va)! |]'), two('!p!!<(!C D!<)! !mf!E F |]', '!8va(!G A B G!8va)! |]'),
      two('!p!!8vb(!(C, D, !f!E, F,)!8vb)! |]', 'C, D, E, F, |]'), two('!p!(C D !f!E F) |]', '!8va(!G A B G!8va)! |]'),
    ];
    for (const chart of charts) for (const staffGap of ['short', 'wide'] as const) {
      const layout = staffOf(chart, { staffGap }), S = layout.staffSpace, line = layout.octaves![0]!, from = layout.words!.find((w) => w.text === line.kind)!.x;
      const [top, bottom] = layout.systems[0]!.staves;
      expect(line.y - top!.bottomLineY).toBeGreaterThan(0.6 * S);
      expect(bottom!.topLineY - line.y).toBeGreaterThan(0.6 * S);
      const clear = (y1: number, y2: number) => expect(y1 - 0.5 * S >= line.y || y2 + 0.5 * S <= line.y, `${staffGap}: ${(line.y - top!.bottomLineY) / S} against ${(y1 - top!.bottomLineY) / S} to ${(y2 - top!.bottomLineY) / S}`).toBe(true);
      for (const n of layout.notes.filter((x) => x.column > from - S && x.column < line.x2 + S)) {
        clear(n.y - n.headRy, n.y + n.headRy);
        if (n.staff === 0 && n.label !== '') clear(n.labelY - 0.4 * S, n.labelY + 0.4 * S);
        if (n.staff === 0 && n.dynamic) clear(n.dynamic.y - 0.4 * S, n.dynamic.y + 0.4 * S);
      }
      for (const s of layout.slurs) expect(s.up && Math.max(s.y1, s.y2) < line.y - 0.5 * S).toBe(true);
      const under = new Map(layout.notes.filter((n) => n.staff === 1).map((n) => [n.index, 'up' as const]));
      for (const a of shiftPlaces(layout, under)) expect(Math.abs(a.y - line.y) > 0.5 * S || a.x > line.x2 || a.x < from, `${staffGap}: arrow`).toBe(true);
      for (const p of layout.hairpins ?? []) clear(p.y - 0.4 * S, p.y + 0.4 * S);
    }
  });

  it('keep a slur over up stems low, under the line of the page above', () => {
    for (const run of ['(C/D/E/F/ E/D/C/D/ | E/F/E/D/ C/D/E/C/)', '([CE]/[DF]/[EG]/[FA]/ [EG]/[DF]/[CE]/[DF]/ | [EG]/[FA]/[EG]/[DF]/ [CE]/[DF]/[EG]/[CE]/)']) {
      const chart = chartOf(`V:RH clef=treble\nV:LH clef=bass\nV:RH\nC4 | C4 | ${run} |]\nV:LH\nC,4 | C,4 | !8va(!G A B G | G A B G!8va)! |]`, ['RH', 'LH']);
      const layout = staffOf(chart, { barsPerLine: 2 }), S = layout.staffSpace, slur = layout.slurs.find((s) => s.system === 1)!;
      // the curve's highest point is halfway between its ends and its control point
      expect(slur.up && layout.systems[1]!.topLineY - (slur.y1 + slur.y2) / 4 - slur.controlY / 2).toBeLessThan(4 * S);
    }
  });

  it('give the steps between notes as they are printed', () => {
    const chart = chartOf("e f !8va(!g' a'!8va)! | b4 |]");
    expect(findThings(chart, 'intervals')).toEqual(findThings(asPrinted(chart), 'intervals'));
    expect(findThings(chart, 'intervals').map((f) => f.thing)).toEqual(['interval 1']);
  });

  it('are cut with a section and played on each pass of a repeat', () => {
    const chart = chartOf("|: c d !8va(!c' d' | e' g'!8va)! e d :|]");
    expect(linesIn(sliceChart(chart, 1, 1))).toEqual([['8va', 0, 960]]);
    expect(linesIn(unrollRepeats(chart).chart)).toEqual([['8va', 960, 2880], ['8va', 4800, 6720]]);
  });

  it('go out as ABC and come back the same', () => {
    const chart = chartOf(tune), out = chartToAbc(chart);
    if (!out.ok) throw new Error(out.reason);
    const back = compilePiece({ abc: out.abc, meta: meta(['RH']) }).chart!;
    expect(linesIn(back)).toEqual(linesIn(chart));
    expect(back.notes.map((n) => n.midi)).toEqual(chart.notes.map((n) => n.midi));
  });

  it('come in from MusicXML, and one that never stops is left out', () => {
    const note = (step: string, octave: number) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>2</duration><type>half</type></note>`;
    const shift = (type: string, size = 8) => `<direction><direction-type><octave-shift type="${type}" size="${size}"/></direction-type></direction>`;
    const read = (body: string) => {
      const out = musicXmlToChart(`<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>x</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>${body}</measure></part></score-partwise>`, 'x');
      if (!out.ok) throw new Error(out.reason);
      return out;
    };
    const closed = read(`${note('C', 5)}${shift('down')}${note('C', 6)}${shift('stop')}`);
    expect(linesIn(closed.chart)).toEqual([['8va', 960, 1920]]);
    expect(closed.chart.notes.map((n) => n.midi)).toEqual([72, 84]);
    expect(linesIn(read(`${shift('up', 15)}${note('C', 3)}${shift('stop', 15)}${note('C', 5)}`).chart)).toEqual([['15mb', 0, 960]]);
    const open = read(`${shift('down')}${note('C', 6)}${note('C', 5)}`);
    expect(open.chart.directions).toBeUndefined();
    expect(open.warnings.join()).toContain('octave lines (8va) that never end left out');
  });

  it('are refused where they are not whole, and kept by the piece maker (core_09.AC110)', () => {
    expect(refusals("!8va(!c' d' e' f' |]")).toEqual([expect.stringContaining('the 8va that starts here has no end')]);
    expect(refusals("c' d'!8va)! e' f' |]")).toEqual([expect.stringContaining('this 8va has no start')]);
    expect(refusals("!8va(!c' !8vb(!d'!8vb)! e' f' |]").join()).toContain('must end before the next one starts');
    const chart = chartOf(tune), [line] = chart.directions!;
    expect(chartSchema.safeParse({ ...chart, directions: [line, { ...line!, kind: '15ma', startTick: 1920 }] }).success).toBe(false);
    const opened = fromChart(chart);
    expect(opened.ok && opened.piece.octaves).toMatchObject([{ kind: '8va' }]);
    expect(JSON.stringify(opened)).not.toContain('octave line');
  });
});
