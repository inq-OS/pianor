// Covers core_09.AC97, core_09.AC98: long appoggiaturas and glissandos are read, drawn, played, judged and written back.
import { describe, expect, it } from 'vitest';
import { timingTruthRun } from '../autoplay/timingTruth';
import { fromChart } from '../editor/fromChart';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { TempoMode, WaitMode, type JudgeEvent, type PlayMode } from '../judge';
import { slidePoints } from '../layout/rolls';
import { layoutStaff } from '../layout/staff';
import type { StaffLayoutOptions } from '../layout/staffTypes';
import { compilePiece } from '../piece/compile';
import { Transport } from '../transport';
import { GLISS_KEY_MS, glissandosOf } from './glissando';
import { leaningOf } from './leaning';
import { playbackNotes } from './playback';
import { unrollRepeats } from './repeats';
import type { Chart } from './schema';

const meta = (hands: string[]) => JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands, phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const head = 'X:1\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n';
const compile = (abc: string, hands: string[] = ['RH']) => compilePiece({ abc, meta: meta(hands) });
const made = ({ chart, diagnostics }: ReturnType<typeof compile>): Chart => {
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const chartOf = (body: string) => made(compile(`${head}${body}\n`));
const both = (rh: string, lh: string) => made(compile(`${head}V:RH clef=treble\nV:LH clef=bass\nV:RH\n${rh}\nV:LH\n${lh}\n`, ['RH', 'LH']));
const errorsOf = (body: string) => compile(`${head}${body}\n`).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message).join('; ');
const staffOf = (chart: Chart, options: Partial<StaffLayoutOptions> = {}) => layoutStaff(chart, { viewport: { width: 1920, height: 1080 }, ...options });
const rewritten = (chart: Chart): { abc: string; chart: Chart } => {
  const written = chartToAbc(chart);
  if (!written.ok) throw new Error(written.reason);
  return { abc: written.abc, chart: made(compile(written.abc, written.hands)) };
};

const press = (mode: PlayMode, midi: number, timeMs: number): JudgeEvent[] => mode.handle({ kind: 'on', midi, velocity: 80, timeMs, source: 'virtual' });

const wrongs = (events: readonly JudgeEvent[]) => events.filter((e) => e.type === 'NoteJudged' && e.verdict === 'wrong').length;

describe('a long appoggiatura (core_09.AC97)', () => {
  it('takes its written length from the note after it, and the two are slurred', () => {
    const chart = chartOf('{d1}c2 B A | {e2}d4 |]');
    expect(chart.notes.map((n) => [n.tick, n.dur, n.midi, n.leaning ?? false])).toEqual([
      [0, 480, 74, true], [480, 480, 72, false], [960, 480, 71, false], [1440, 480, 69, false], [1920, 960, 76, true], [2880, 960, 74, false],
    ]);
    expect(chart.slurs!.map((s) => [s.startTick, s.endTick])).toEqual([[0, 480], [1920, 2880]]);
  });

  it('is written small, its main note with the length of both', () => {
    const { notes } = staffOf(chartOf('{d1}c2 B A | {^c/2}d G/2A/2 G2 |]'));
    expect(notes[0]).toMatchObject({ value: 'quarter', scale: 0.6 });
    expect(notes[0]!.headRx).toBeCloseTo(notes[2]!.headRx * 0.6);
    expect(notes[0]!.stem!.up).toBe(true);
    expect(notes[1]!.value).toBe('half');
    expect(notes[1]!.scale).toBeUndefined();
    expect(notes[4]).toMatchObject({ value: 'eighth', flags: 1, beamed: false, scale: 0.6 });
    expect(notes[5]!.value).toBe('quarter');
  });

  it('leaves its main note in the beam of the notes after it', () => {
    const layout = staffOf(chartOf('{d/4}c/2B/2 A G2 |]'));
    expect(layout.beams.map((b) => b.notes)).toEqual([[1, 2]]);
  });

  it('carries the loudness mark before it, and stands inside a longer slur', () => {
    const chart = chartOf('!p!{d1}c2 B2 | ({d1}c2 B A) |]');
    expect(chart.notes.map((n) => n.dynamic)).toEqual(['p', ...Array(6).fill(undefined)]);
    expect(chart.slurs!.filter((s) => s.startTick >= 1920)).toHaveLength(1);
  });

  it('is written back as it was read, with its accidentals', () => {
    for (const body of ['{d1}c2 B A | {^c/2}d c/2=c/2 !f!{A1}G2 |]', '({d1}c2 B A) | {e2}d4- | d4 |]', '!p!{d1}c2 !trill!B2 | C4 |]', 'C2 {^d1}!trill!c2 | d4 |]']) {
      const chart = chartOf(body), again = rewritten(chart).chart;
      expect(again.notes).toEqual(chart.notes);
      expect(again.slurs).toEqual(chart.slurs);
      expect(again.ornaments).toEqual(chart.ornaments);
    }
  });

  it('is refused where it has no note to take its time from', () => {
    expect(errorsOf('{d2}c2 B2 |]')).toContain('shorter than the note it leans on');
    expect(errorsOf('{/d1}c2 B2 |]')).toContain('single grace with no slash');
    expect(errorsOf('{d1e1}c2 B2 |]')).toContain('single grace with no slash');
    expect(errorsOf('(3{d/2}cBA z2 |]')).toContain('cannot stand in a tuplet');
    expect(errorsOf('{d1}[ce]2 B2 |]')).toContain('before a chord');
    expect(errorsOf('c2- {d1}c2 |]')).toContain('second note of a tie');
  });

  it('is an ordinary note once its main note is gone', () => {
    const chart = chartOf('{d1}c2 B2 |]');
    const alone: Chart = { ...chart, notes: chart.notes.filter((_, i) => i !== 1), slurs: [] };
    expect(leaningOf(alone).small.size).toBe(0);
    expect(staffOf(alone).notes[0]!.scale).toBeUndefined();
    expect(staffOf(alone).notes[0]!.stem!.up).toBe(false);
  });

  it('asks for both notes, in time, like any others', () => {
    const chart = both('{d1}c2 B2 | {c2}B4 |]', 'C,4 | D,4 |]');
    expect(timingTruthRun('leaning', chart).findings).toEqual([]);
    const mode = new WaitMode(chart);
    expect(wrongs([48, 74, 72, 71].flatMap((midi, i) => press(mode, midi, i * 500)))).toBe(0);
    expect(playbackNotes(chart).filter((n) => n.noteIndexes.length > 0)).toHaveLength(chart.notes.length);
  });

  it('comes into the piece maker as two notes, and it says so', () => {
    expect(JSON.stringify(fromChart(chartOf('{d1}c2 B2 |]')))).toContain('1 long appoggiatura taken as two plain notes');
  });
});

describe('a glissando (core_09.AC98)', () => {
  it('goes from one note to the next, and is written back', () => {
    const chart = chartOf('!~(!C2 !~)!c2 | C4 |]');
    expect(glissandosOf(chart)).toEqual([{ from: 0, to: 1, keys: [62, 64, 65, 67, 69, 71] }]);
    const again = rewritten(chart);
    expect(again.chart.notes).toEqual(chart.notes);
    expect(again.abc).toContain('!~(!C4 !~)!c4');
  });

  it('goes over a bar line, and down', () => {
    expect(glissandosOf(chartOf('C2 !~(!c2 | !~)!E4 |]'))).toEqual([{ from: 1, to: 2, keys: [71, 69, 67, 65] }]);
  });

  it('is refused where it does not go from one single note right to the next', () => {
    expect(errorsOf('!~(!C2 c2 |]')).toContain('ends on the next note');
    expect(errorsOf('!~(!C2 z2 | !~)!c4 |]')).toContain('no rest between');
    expect(errorsOf('C2 !~)!c2 |]')).toContain('no start');
    expect(errorsOf('C2 !~(!c2 |]')).toContain('has no end');
    expect(errorsOf('!~(![CE]2 !~)!c2 |]')).toContain('not from or to a chord');
    expect(errorsOf('!~(!C2 !~)!D2 |]')).toContain('keys between');
    expect(errorsOf('!~(!C2 !~)!{d1}c2 |]')).toContain('long appoggiatura');
  });

  it('is a wavy line from head to head, clear of both and of an accidental', () => {
    const layout = staffOf(chartOf('!~(!C2 !~)!^c2 |]')), [slide] = layout.slides!, [a, b] = layout.notes;
    expect(slide!.x1).toBeGreaterThan(a!.x + a!.headRx);
    expect(slide!.x2).toBeLessThan(b!.accidentalLeft!);
    expect([slide!.y1, slide!.y2]).toEqual([a!.y, b!.y]);
    const line = slidePoints(slide!, layout.staffSpace);
    expect(line[0]).toEqual({ x: slide!.x1, y: slide!.y1 });
    expect(line.at(-1)!.x).toBeCloseTo(slide!.x2);
  });

  it('holds its first note, then runs over the white keys right up to the last', () => {
    const notes = playbackNotes(chartOf('!~(!C2 !~)!c2 |]'));
    expect(notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    const [first, ...rest] = notes;
    expect(first!.endMs).toBeCloseTo(1200 - 6 * GLISS_KEY_MS);
    expect(rest[0]!.startMs).toBeCloseTo(first!.endMs);
    expect(rest.at(-2)!.endMs).toBeCloseTo(rest.at(-1)!.startMs);
    const quick = playbackNotes(chartOf('!~(!C/4!~)!c/4 z/2 z3 |]'));
    expect(quick.every((n) => n.endMs > n.startMs)).toBe(true);
  });

  it('asks for its two notes only: the keys between are no mistake, others are', () => {
    const chart = both('!~(!C2 !~)!c2 |]', 'C,G,D,2 |]');
    const wait = new WaitMode(chart);
    expect(wrongs([48, 60, 62, 64, 55, 65, 66, 67, 69, 50, 72].flatMap((midi, i) => press(wait, midi, i * 60)))).toBe(0);
    expect(wrongs(press(new WaitMode(chart), 64, 0))).toBe(1);
    const second = new WaitMode(chart);
    press(second, 48, 0);
    press(second, 60, 0);
    expect(wrongs(press(second, 76, 60))).toBe(1);
  });

  it('is on time in Tempo mode though the hand leaves the first key at once', () => {
    const chart = chartOf('!~(!C2 !~)!c2 |]');
    const transport = new Transport(chart, { countInBars: 0 });
    transport.start(0);
    const mode = new TempoMode(chart, transport);
    const events = [60, 62, 64, 65, 67, 69, 71, 72].flatMap((midi, i, all) => {
      const at = midi === 60 ? 0 : 1200 - (all.length - 1 - i) * 60;
      mode.advance(at);
      return [...press(mode, midi, at), ...mode.handle({ kind: 'off', midi, velocity: 0, timeMs: at + 55, source: 'virtual' })];
    });
    expect(wrongs(events)).toBe(0);
    expect(mode.getState().timings![0]).toMatchObject({ score: 100, hold: 100 });
    expect(timingTruthRun('slide', both('!~(!C2 !~)!c2 | c4 |]', 'C,4 | D,4 |]')).findings).toEqual([]);
  });

  it('is held no longer though a tie leads into its first note', () => {
    const chart = chartOf('C4- | !~(!C2 !~)!c2 |]');
    const transport = new Transport(chart, { countInBars: 0 });
    transport.start(0);
    const mode = new TempoMode(chart, transport);
    press(mode, 60, 0);
    mode.handle({ kind: 'off', midi: 60, velocity: 0, timeMs: 2500, source: 'virtual' });
    mode.advance(2600);
    expect(mode.getState().timings![0]).toMatchObject({ hold: 100 });
    expect(rewritten(chart).chart.notes).toEqual(chart.notes);
  });

  it('forgives the keys while the other hand is still awaited, but not before its first note', () => {
    const chart = both('G2 G2 |]', '!~(!C2 !~)!c2 |]');
    const mode = new WaitMode(chart);
    expect(wrongs([60, 62, 64, 67, 72].flatMap((midi, i) => press(mode, midi, i * 60)))).toBe(0);
    expect(wrongs(press(new WaitMode(chart), 62, 0))).toBe(1);
  });

  it('forgives nothing when the computer plays it', () => {
    const chart = both('G2 G2 |]', '!~(!C2 !~)!c2 |]');
    const mode = new WaitMode({ ...chart, tracks: chart.tracks.map((t) => (t.hand === 'LH' ? { ...t, role: 'accompaniment' as const } : t)) });
    press(mode, 67, 0);
    expect(wrongs(press(mode, 64, 200))).toBe(1);
  });

  it('is left out of the pass that a repeat sends elsewhere', () => {
    for (const first of ['E2', 'B2', 'c2', 'd2']) {
      const { chart } = unrollRepeats(chartOf(`|: ${first} D2 | A2 !~(!C2 :| !~)!c4 |]`));
      expect(glissandosOf(chart).map(({ from, to }) => [chart.notes[from]!.bar, chart.notes[to]!.midi])).toEqual([[3, 72]]);
    }
  });

  it('is played plain under an ornament sign', () => {
    const notes = playbackNotes(chartOf('!~(!!trill!C2 !~)!c2 |]'));
    expect(notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
  });

  it('stops at the grace notes of its last note, and has room between two short notes', () => {
    const graced = staffOf(chartOf('!~(!C2 !~)!{ab}c2 |]'));
    expect(graced.slides![0]!.x2).toBeLessThan(Math.min(...graced.graces.map((g) => g.left)));
    const tight = staffOf(chartOf('c/4!~(!C/4!~)!^c/4!~(!C/4 !~)!^c z2 |]'), { viewport: { width: 600, height: 400 } });
    expect(tight.slides).toHaveLength(2);
    for (const s of tight.slides!) expect(s.x2 - s.x1).toBeGreaterThan(tight.staffSpace);
  });

  it('is read from MusicXML, and one with nowhere to go is left out with a warning', () => {
    const note = (step: string, octave: number, notations = '') => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>2</duration><voice>1</voice><type>half</type>${notations}</note>`;
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${note('C', 4, '<notations><glissando type="start"/></notations>')}${note('C', 5, '<notations><glissando type="stop"/><slide type="start"/></notations>')}</measure></part></score-partwise>`;
    const read = musicXmlToChart(xml, 'x');
    if (!read.ok) throw new Error(read.reason);
    expect(read.chart.notes.map((n) => n.gliss)).toEqual([12, undefined]);
    expect(read.warnings.join()).toContain('glissando');
    expect(rewritten(read.chart).abc).toContain('!~(!');
  });

  it('is left out by the piece maker, which says so', () => {
    expect(JSON.stringify(fromChart(chartOf('!~(!C2 !~)!c2 |]')))).toContain('1 glissando the piece maker cannot write yet');
  });
});
