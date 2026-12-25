// Covers core_09.AC104: chord symbols over a melody, as a lead sheet prints them.
import { describe, expect, it } from 'vitest';
import { timingTruthRun } from '../autoplay/timingTruth';
import { songBacking } from '../backing/songBacking';
import { fromChart } from '../editor/fromChart';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { layoutStaff } from '../layout/staff';
import { compilePiece } from '../piece/compile';
import { CHORD_SUFFIXES, chordNameOf, chordNameText, chordSymbols } from './chordSymbols';
import { songChart } from '../song/songChart';
import { transposePage } from '../transpose';
import { MODE_COLOURS, variation, type KnownPhrase } from '../variation';
import { chartSchema, type Chart } from './schema';
import { sliceChart } from './section';

const compile = (body: string, { hands = ['RH'], meter = '4/4', meta = {} } = {}) => compilePiece({
  abc: `X:1\nM:${meter}\nL:1/4\nQ:1/4=100\nK:C\n${body}\n`,
  meta: JSON.stringify({ id: 'x', title: 'X', level: 7, status: 'draft', hands, phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' }, ...meta }),
});
const chartOf = (...args: Parameters<typeof compile>): Chart => {
  const { chart, diagnostics } = compile(...args);
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const refusals = (body: string) => compile(body).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
const names = (chart: Chart) => chordSymbols(chart).map((c) => [c.tick, c.name]);
const drawn = (chart: Chart, options = {}) => (layoutStaff(chart, { viewport: { width: 1920, height: 1080 }, ...options }).chordSymbols ?? []);

describe('chord symbols (core_09.AC104)', () => {
  const tune = '"C"c d "Am7"e f | "Dm7"d2 "G7/B"B2 | "Cmaj7"c4 |]';

  it('are read under every common way of writing them', () => {
    expect(['Amin7', 'A-7', 'BbM7', 'B♭Δ', 'Csus', 'F#ø', 'Go7', 'Eaug', 'D7(b9)', 'C/E', 'N.C.', 'Dmaj'].map(chordNameOf)).toEqual(['Am7', 'Am7', 'Bbmaj7', 'Bbmaj7', 'Csus4', 'F#m7b5', 'Gdim7', 'E+', 'D7b9', 'C/E', 'N.C.', 'D']);
    expect(['', 'H7', 'Cx', 'c', 'C/', 'C/H'].map(chordNameOf)).toEqual(Array(6).fill(undefined));
    for (const suffix of CHORD_SUFFIXES) expect(chordNameOf(`Eb${suffix}`)).toBe(`Eb${suffix}`);
  });

  it('are shown in the letters the player reads', () => {
    expect(['Bb7', 'B7', 'F#m7b5', 'C/Bb', 'Cdim7', 'N.C.'].map((n) => chordNameText(n, 'H'))).toEqual(['B7', 'H7', 'F♯m7♭5', 'C/B', 'C°7', 'N.C.']);
    expect(chordNameText('Bb7', 'B')).toBe('B♭7');
  });

  it('stand over the beat they begin on, and again where a line of the page begins', () => {
    const chart = chartOf(`${tune.slice(0, -2)}| c4 |]`);
    expect(names(chart)).toEqual([[0, 'C'], [960, 'Am7'], [1920, 'Dm7'], [2880, 'G7/B'], [3840, 'Cmaj7']]);
    const placed = drawn(chart, { barsPerLine: 3 });
    expect(placed.map((c) => [c.system, c.name])).toEqual([[0, 'C'], [0, 'Am7'], [0, 'Dm7'], [0, 'G7/B'], [0, 'Cmaj7'], [1, 'Cmaj7']]);
    const layout = layoutStaff(chart, { viewport: { width: 1920, height: 1080 } });
    for (const c of layout.chordSymbols!) expect(c.y).toBeLessThan(layout.systems[c.system]!.topLineY - 2 * layout.staffSpace);
    expect(drawn(chartOf('c4 |]'))).toEqual([]);
  });

  it('ask nothing of the student', () => {
    expect(timingTruthRun('lead', chartOf(tune)).findings).toEqual([]);
    expect(chartOf(tune).notes).toHaveLength(7);
  });

  it('are what the band plays, the nearest chord it knows for one it does not', () => {
    expect(chartOf(tune).chords).toBe('C:2 Am7:2 | Dm7:2 G7/B:2 | Cmaj7:4');
    expect(songBacking(chartOf(tune))!.track.sections[0]!.bars).toBe('I vi7 | ii7 V7 | Imaj7');
    expect(chartOf('"C9"c4 | c2 "Fsus2"c2 | c4 |]').chords).toBe('C7:4 | C7:2 F:2 | F:4');
    expect(chartOf('G | "C"c4 | "G7"B3 |]').chords).toBe('C:4 | G7:4');
    for (const none of ['c4 | "C"c4 |]', '"C"c4 | "N.C."c4 |]']) expect(chartOf(none).chords).toBeUndefined();
    expect(chartOf(tune, { meta: { chords: 'F | F | F' } }).chords).toBe('F | F | F');
  });

  it('tell a section the chord it begins in', () => {
    expect(names(sliceChart(chartOf('"C"c4 | c2 "G"d2 | "F"c4 |]'), 1, 1))).toEqual([[0, 'C'], [960, 'G']]);
    expect(names(sliceChart(chartOf('"C"c4 | "G"d4 |]'), 1, 1))).toEqual([[0, 'G']]);
  });

  it('go out as ABC, over a rest and in the other hand too, and come back the same', () => {
    const again = (chart: Chart, hands: string[]) => {
      const out = chartToAbc(chart);
      if (!out.ok) throw new Error(out.reason);
      return { warnings: out.warnings, names: names(compilePiece({ abc: out.abc, meta: JSON.stringify({ id: 'x', title: 'X', level: 7, status: 'draft', hands, phrases: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } }) }).chart!) };
    };
    const rests = chartOf('"C"c2 "F"z2 | z "G"z z2 | "C"c4 |]');
    expect(again(rests, ['RH'])).toEqual({ warnings: [], names: names(rests) });
    const two = chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nc4 |]\nV:LH\n"C"C,2 "F"F,2 |]', { hands: ['RH', 'LH'] });
    const onTop = { ...two, directions: two.directions!.map((d) => ({ ...d, track: two.tracks.find((t) => t.hand === 'RH')!.id })) };
    expect(again(onTop, ['RH', 'LH'])).toEqual({ warnings: [], names: names(two) });
    const held = chartOf('"C"c4 |]');
    expect(again({ ...held, directions: [...held.directions!, { ...held.directions![0]!, text: 'F', startTick: 960, endTick: 960 }] }, ['RH']).warnings).toEqual(["a chord symbol inside a held note or a tuplet's rest left out"]);
  });

  it('come in from MusicXML', () => {
    const harmony = (root: string, alter: number, kind: string, rest = '') => `<harmony><root><root-step>${root}</root-step><root-alter>${alter}</root-alter></root><kind>${kind}</kind>${rest}</harmony>`;
    const half = '<note><pitch><step>C</step><octave>5</octave></pitch><duration>2</duration><type>half</type></note>';
    const out = musicXmlToChart(`<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>x</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>${harmony('B', -1, 'major-seventh')}${harmony('F', 1, 'half-diminished', '<offset>1</offset>')}${half}${harmony('C', 0, 'major', '<bass><bass-step>E</bass-step></bass>')}${half}</measure><measure number="2">${harmony('C', 0, 'Neapolitan')}${half}${half}</measure></part></score-partwise>`, 'x');
    if (!out.ok) throw new Error(out.reason);
    expect(names(out.chart)).toEqual([[0, 'Bbmaj7'], [480, 'F#m7b5'], [960, 'C/E']]);
    expect(out.warnings.join()).toContain('chord symbols the game does not know left out');
    expect(out.chart.chords).toBe('Bbmaj7:1 F#m7b5:1 C/E:2 | C/E:4');
  });

  it('are not printed over a line that moved to another key or mode', () => {
    const chart = chartOf('"C"c d e f | g f e d | c e d f | "G"e d c2 |]');
    const phrase: KnownPhrase = { chart, bars: { from: 0, to: 3 } };
    for (const change of [{ kind: 'mode', arg: MODE_COLOURS.minor }, { kind: 'key', arg: 2 }] as const) {
      const made = variation(change, phrase, 'x');
      if (!made.ok) throw new Error(JSON.stringify(made));
      expect(chordSymbols(made.phrase.chart)).toEqual([]);
    }
    const page = transposePage({ written: chart, moved: chart, asked: [], starts: [] });
    expect(drawn(page.chart)).toEqual([]);
  });

  it('stand over a song whose parts all have them, and over none of it where one has not', () => {
    const parts: Record<string, Chart> = { a: chartOf('"C"c4 | "G"d4 |]'), b: chartOf('c d e f | c4 |]', { meta: { chords: 'F | C' } }) };
    const song = (...of: string[]) => songChart({ schemaVersion: 1 as const, id: 's', title: 'S', nodes: of.map((piece, k) => ({ kind: 'piece' as const, id: `n${k}`, piece, name: piece })) } as never, (id) => parts[id])!.chart;
    expect(names(song('a', 'a'))).toEqual([[0, 'C'], [1920, 'G'], [3840, 'C'], [5760, 'G']]);
    expect(names(song('a', 'b'))).toEqual([]);
    expect(song('a', 'b').chords).toBe('C:4 | G:4 | F | C');
  });

  it('on a rest a tuplet begins with are written back, and one on a later rest of it is counted as left out', () => {
    const chart = chartOf('"C"c2 "F"(3z/d/e/ f | c4 |]'), out = chartToAbc(chart);
    expect(out.ok && out.abc).toContain('"F"');
    const inside = chartToAbc(chartOf('"C"(3c/"F"z/d/ c3 | c4 |]'));
    expect(inside.ok && inside.warnings).toEqual(["a chord symbol inside a held note or a tuplet's rest left out"]);
  });

  it('are refused where they are none, and named where they cannot be kept', () => {
    expect(refusals('"Cx"c4 |]')).toEqual([expect.stringContaining('"Cx" is no chord symbol the game knows')]);
    expect(refusals('c4 | c4 "C"|]')).toEqual([expect.stringContaining('the chord symbol "C" needs a note after')]);
    const chart = chartOf(tune);
    expect(chartSchema.safeParse({ ...chart, directions: [{ ...chart.directions![0]!, text: 'Cmin' }] }).success).toBe(false);
    expect(JSON.stringify(fromChart(chart))).toContain('5 chord symbols the piece maker cannot write yet left out');
  });
});
