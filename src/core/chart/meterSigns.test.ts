// Covers core_09.AC101 (two or four notes in the time of three) and core_09.AC102 (the signs of common and cut time).
import { describe, expect, it } from 'vitest';
import { timingTruthRun } from '../autoplay/timingTruth';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { layoutStaff } from '../layout/staff';
import { compilePiece } from '../piece/compile';
import { songChart } from '../song/songChart';
import { chartSchema, type Chart } from './schema';
import { writtenDurOf } from './tuplets';

const meta = JSON.stringify({ id: 'x', title: 'X', level: 7, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const compile = (meter: string, body: string) => compilePiece({ abc: `X:1\nM:${meter}\nL:1/8\nQ:1/4=100\nK:C\n${body}\n`, meta });
const chartOf = (meter: string, body: string): Chart => {
  const { chart, diagnostics } = compile(meter, body);
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const staffOf = (chart: Chart) => layoutStaff(chart, { viewport: { width: 1920, height: 1080 } });
const refusals = (meter: string, body: string) => compile(meter, body).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
const back = (chart: Chart): string => {
  const out = chartToAbc(chart);
  if (!out.ok) throw new Error(JSON.stringify(out));
  return out.abc;
};
const read = (attributes: string, notes: string): Chart => {
  const out = musicXmlToChart(`<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>x</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>4</divisions><key><fifths>0</fifths></key>${attributes}<clef><sign>G</sign><line>2</line></clef></attributes>${notes}</measure></part></score-partwise>`, 'x');
  if (!out.ok) throw new Error(out.reason);
  return out.chart;
};

describe('two or four notes in the time of three (core_09.AC101)', () => {
  const duplets = '(2cd efg | e3 (2dc |]';

  it('share the beat evenly, are written as eighths and carry their number', () => {
    const chart = chartOf('6/8', duplets);
    expect(chart.notes.map((n) => n.dur)).toEqual([360, 360, 240, 240, 240, 720, 360, 360]);
    expect(chart.notes.filter((n) => n.dur === 360).map((n) => writtenDurOf(chart, n))).toEqual([240, 240, 240, 240]);
    expect(staffOf(chart).tuplets.map((t) => t.number.value)).toEqual([2, 2]);
    expect(chartOf('6/8', '(4cdef g3 |]').notes.map((n) => n.dur)).toEqual([180, 180, 180, 180, 720]);
    expect(chartOf('6/8', '(4:6:4c/d/e/f/ g3 |]').notes.map((n) => n.dur)).toEqual([180, 180, 180, 180, 720]);
  });

  it('start on a beat of the meter', () => {
    expect(refusals('6/8', 'c (2de f2 |]')).toEqual([expect.stringMatching(/tuplet must start on a beat/)]);
    expect(refusals('6/8', 'c2 (2de f |]')).toEqual([expect.stringMatching(/tuplet must start on a beat/)]);
    expect(refusals('9/8', 'c3 d3 (2ef | g9 |]')).toEqual([]);
  });

  it('go out as ABC and come back the same, and come in from MusicXML', () => {
    const chart = chartOf('6/8', duplets);
    expect(back(chart)).toContain('(2:3:2');
    expect(chartOf('6/8', back(chart).split('V:RH\n').at(-1)!).notes.map((n) => n.dur)).toEqual(chart.notes.map((n) => n.dur));
    const two = (step: string, mark: string) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>3</duration><type>eighth</type><time-modification><actual-notes>2</actual-notes><normal-notes>3</normal-notes></time-modification><notations><tuplet type="${mark}"/></notations></note>`;
    const imported = read('<time><beats>6</beats><beat-type>8</beat-type></time>', `${two('C', 'start')}${two('D', 'stop')}<note><pitch><step>E</step><octave>4</octave></pitch><duration>6</duration><type>quarter</type><dot/></note>`);
    expect(imported.tuplets).toEqual([expect.objectContaining({ startTick: 0, endTick: 360, actual: 2, normal: 3 })]);
  });

  it('are judged where they sound', () => {
    expect(timingTruthRun('two', chartOf('6/8', duplets)).findings).toEqual([]);
  });
});

describe('the signs of common and cut time (core_09.AC102)', () => {
  it('stand for their numbers and are kept as written', () => {
    const cut = chartOf('C|', 'c4 d4 | e8 |]');
    expect(cut.meterMap).toEqual([{ tick: 0, num: 2, den: 2, sign: 'cut' }]);
    expect(staffOf(cut).timeSignature.sign).toBe('cut');
    expect(staffOf(chartOf('2/2', 'c4 d4 | e8 |]')).timeSignature.sign).toBeUndefined();
    expect(back(cut)).toContain('M:C|\n');
  });

  it('do not make a song of parts change its meter', () => {
    const parts = [chartOf('4/4', 'c8 |]'), chartOf('C', 'd8 |]')].map((chart, i) => ({ ...chart, id: `p${i}` }));
    const song = { schemaVersion: 1, id: 's', title: 'S', nodes: parts.map((p, i) => ({ kind: 'piece' as const, id: `n${i}`, piece: p.id, name: p.id })) };
    const joined = songChart(song as unknown as Parameters<typeof songChart>[0], (id) => parts.find((p) => p.id === id));
    expect(joined!.chart.meterMap).toHaveLength(1);
  });

  it('are drawn at a meter change, not where the meter stays', () => {
    const change = chartOf('3/4', 'c6 |\nM:C\nc8 |]');
    expect(staffOf(change).timeSignatures.map((t) => t.sign)).toEqual([undefined, 'common']);
    expect(chartOf('4/4', 'c8 |\nM:C\nc8 |]').meterMap).toHaveLength(1);
  });

  it('come in from MusicXML', () => {
    const whole = '<note><pitch><step>C</step><octave>4</octave></pitch><duration>16</duration><type>whole</type></note>';
    expect(read('<time symbol="cut"><beats>2</beats><beat-type>2</beat-type></time>', whole).meterMap[0]!.sign).toBe('cut');
    expect(read('<time symbol="common"><beats>4</beats><beat-type>4</beat-type></time>', whole).meterMap[0]!.sign).toBe('common');
    expect('sign' in read('<time><beats>4</beats><beat-type>4</beat-type></time>', whole).meterMap[0]!).toBe(false);
  });

  it('are refused over other numbers', () => {
    const chart = chartOf('4/4', 'c8 |]');
    expect(chartSchema.safeParse({ ...chart, meterMap: [{ tick: 0, num: 4, den: 4, sign: 'cut' }] }).success).toBe(false);
  });
});
