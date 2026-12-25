// Covers core_09.AC95, core_09.AC96: rolled chords and courtesy accidentals are read, drawn, played, judged and written back.
import { describe, expect, it } from 'vitest';
import { timingTruthRun } from '../autoplay/timingTruth';
import { fromChart } from '../editor/fromChart';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { DEFAULT_FOLLOW_RULES, TempoMode, WaitMode, type JudgeEvent, type PlayMode } from '../judge';
import { rollPoints } from '../layout/rolls';
import { layoutStaff } from '../layout/staff';
import type { StaffLayoutOptions } from '../layout/staffTypes';
import { compilePiece } from '../piece/compile';
import { Transport } from '../transport';
import { playbackNotes } from './playback';
import { ROLL_ALLOWANCE_MS, ROLL_STEP_MS, rollError, rollPlaces } from './rolled';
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

describe('a rolled chord (core_09.AC95)', () => {
  it('marks every note of the chord it stands before, and is written back', () => {
    const chart = chartOf('!arpeggio![CEG]2 [CE]2 |]');
    expect(chart.notes.map((n) => n.rolled ?? false)).toEqual([true, true, true, false, false]);
    expect(rewritten(chart).chart.notes).toEqual(chart.notes);
    expect(rewritten(chart).abc).toContain('!arpeggio![CEG]4');
  });

  it('is refused where there is no chord to roll', () => {
    expect(errorsOf('!arpeggio!C4 |]')).toContain('goes on a chord');
    expect(errorsOf('!arpeggio!z4 |]')).toContain('cannot go on a rest');
    expect(errorsOf('C4 !arpeggio!| D4 |]')).toContain('needs a chord');
    expect(errorsOf('[CE]2- !arpeggio![CE]2 |]')).toContain('second chord of a tie');
  });

  it('is written once on a chord held longer than one note is', () => {
    const chart = chartOf('!arpeggio![CEG]4 | C4 |]');
    const long: Chart = { ...chart, notes: chart.notes.map((n) => (n.bar === 0 ? { ...n, dur: 1200 } : n)) };
    const { abc } = rewritten({ ...long, rests: [{ tick: 1200, dur: 720, track: 'RH', voice: 1, bar: 0 }] });
    expect(abc.match(/!arpeggio!/g)).toHaveLength(1);
  });

  it('stands left of all the ink of its chord, from the lowest head to the highest, clear of the note before', () => {
    const layout = staffOf(chartOf('C2 !arpeggio![^CE^G]2 |]'));
    const [roll] = layout.rolls!, chord = layout.notes.slice(1), S = layout.staffSpace;
    expect(roll!.notes).toEqual([1, 2, 3]);
    expect(roll!.x + 0.25 * S).toBeLessThan(Math.min(...chord.flatMap((n) => (n.accidental ? [n.accidental.x - 0.55 * S] : []))));
    expect(roll!.x - 0.25 * S).toBeGreaterThan(layout.notes[0]!.x + layout.notes[0]!.headRx);
    expect(roll!.top).toBeLessThan(Math.min(...chord.map((n) => n.y)));
    expect(roll!.bottom).toBeGreaterThan(Math.max(...chord.map((n) => n.y)));
    expect(chord[0]!.accidentalLeft).toBeLessThanOrEqual(roll!.x - 0.25 * S + 1e-6);
    const line = rollPoints(roll!, S);
    expect([line[0]!.y, line.at(-1)!.y]).toEqual([roll!.top, roll!.bottom]);
    expect(staffOf(chartOf('[CEG]4 |]')).rolls).toBeUndefined();
  });

  it('is one line over the two voices of a hand, and one for each hand', () => {
    expect(staffOf(chartOf('!arpeggio![eg]4 & !arpeggio![CE]4 |]')).rolls!.map((r) => r.notes.length)).toEqual([4]);
    expect(staffOf(both('!arpeggio![EG]4 |]', '!arpeggio![C,G,]4 |]')).rolls!.map((r) => [r.staff, r.notes.length])).toEqual([[0, 2], [1, 2]]);
  });

  it('leaves a chord cut down to one note alone', () => {
    const chart = chartOf('!arpeggio![CEG]4 |]');
    const cut: Chart = { ...chart, notes: chart.notes.slice(0, 1) };
    expect(rollPlaces(cut).size).toBe(0);
    expect(staffOf(cut).rolls).toBeUndefined();
    expect(rewritten(cut).abc).not.toContain('!arpeggio!');
  });

  it('sounds from the lowest note up, each held to the end of the chord, faster in a short one', () => {
    const heard = (body: string) => playbackNotes(chartOf(body));
    const slow = heard('!arpeggio![CEG]4 |]');
    expect(slow.map((n) => [n.midi, Math.round(n.startMs)])).toEqual([[60, 0], [64, ROLL_STEP_MS], [67, 2 * ROLL_STEP_MS]]);
    expect(new Set(slow.map((n) => n.endMs)).size).toBe(1);
    const quick = heard('!arpeggio![CEG]/4 z/4 z/2 z3 |]');
    expect(quick.at(-1)!.startMs).toBeCloseTo((quick[0]!.endMs - quick[0]!.startMs) / 3);
  });

  it('is on time in Tempo mode whether the roll starts on the beat or ends on it; struck together too', () => {
    const chart = chartOf('C2 !arpeggio![CEG]2 |]');
    const verdicts = (offsets: number[]) => {
      const transport = new Transport(chart, { countInBars: 0 });
      transport.start(0);
      const mode = new TempoMode(chart, transport);
      press(mode, 60, 0);
      mode.handle({ kind: 'off', midi: 60, velocity: 0, timeMs: 700, source: 'virtual' });
      const at = transport.timeOfTick(960)!;
      return [60, 64, 67].flatMap((midi, i) => press(mode, midi, at + offsets[i]!)).flatMap((e) => (e.type === 'NoteJudged' && e.verdict === 'correct' ? [e.timing!.score] : []));
    };
    expect(verdicts([0, 80, 160])).toEqual([100, 100, 100]);
    expect(verdicts([-160, -80, 0])).toEqual([100, 100, 100]);
    expect(verdicts([0, 0, 0])).toEqual([100, 100, 100]);
    // the lowest key is not excused for being late, nor the highest for being early
    expect(verdicts([160, 160, 160])[0]).toBeLessThan(100);
    expect(rollError(-100, { place: 2, count: 3 })).toBe(-100);
    expect(rollError(3 * ROLL_ALLOWANCE_MS, { place: 2, count: 3 })).toBe(ROLL_ALLOWANCE_MS);
  });

  it('leaves a clock that follows the student on the beat, wherever the roll stands against it', () => {
    const chart = chartOf('C !arpeggio![CEG] F G |]');
    // struck together 150 ms late, the chord sets the beat of what follows, as a plain chord does
    for (const [roll, next, late] of [[[600, 680, 760], 1200, 0], [[440, 520, 600], 1200, 0], [[750, 750, 750], 1350, 40]] as const) {
      const transport = new Transport(chart, { countInBars: 0 });
      transport.start(0);
      const mode = new TempoMode(chart, transport, { follow: DEFAULT_FOLLOW_RULES });
      const keys: [number, number][] = [[60, 0], [60, roll[0]!], [64, roll[1]!], [67, roll[2]!], [65, next], [67, next + 600]];
      const errors = keys.flatMap(([midi, at]) => {
        mode.advance(at);
        const events = press(mode, midi, at);
        mode.handle({ kind: 'off', midi, velocity: 0, timeMs: at + 70, source: 'virtual' });
        return events.flatMap((e) => (e.type === 'NoteJudged' && e.verdict === 'correct' ? [Math.round(Math.abs(e.timing!.errorMs))] : []));
      });
      expect(Math.max(...errors.slice(4))).toBeLessThanOrEqual(late);
      if (late === 0) expect(errors).toEqual([0, 0, 0, 0, 0, 0]);
    }
  });

  it('sounds from the lowest up over two voices of unlike length, and none of it past its end', () => {
    const notes = playbackNotes(chartOf('!arpeggio![eg]/4z/4 z/2 z3 & !arpeggio![CE]4 |]'));
    expect(notes.map((n) => n.midi)).toEqual([60, 64, 76, 79]);
    const short = playbackNotes(chartOf('!wedge!!arpeggio![CEG]4 |]'), { touch: 'staccatissimo' });
    expect(short.every((n) => n.endMs > n.startMs)).toBe(true);
  });

  it('is on the whole chord when the score marks one note of it, and on none alone', () => {
    const note = (step: string, extra = '', notations = '<notations><arpeggiate/></notations>') => `<note>${extra}<pitch><step>${step}</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>half</type>${notations}</note>`;
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${note('C')}${note('E', '<chord/>', '')}${note('D')}</measure></part></score-partwise>`;
    const read = musicXmlToChart(xml, 'x');
    if (!read.ok) throw new Error(read.reason);
    expect(read.chart.notes.map((n) => n.rolled ?? false)).toEqual([true, true, false]);
  });

  it('agrees with the timing truth at every offset', () => {
    const run = timingTruthRun('rolled', both('!arpeggio![EGc]2 E2 | !arpeggio![EG]4 |]', '!arpeggio![C,G,]2 C,2 | C,4 |]'));
    expect(run.findings).toEqual([]);
    expect(run.checked).toBeGreaterThan(50);
  });

  it('gives two hands time for the roll before they count as apart', () => {
    const together = (rh: string) => {
      const mode = new WaitMode(both(rh, 'C,4 |]'));
      const events = [48, 64, 67, 72].flatMap((midi, i) => press(mode, midi, 1000 + i * 130));
      const done = events.find((e) => e.type === 'PieceCompleted');
      return JSON.stringify(done);
    };
    expect(together('!arpeggio![EGc]4 |]')).not.toBe(together('[EGc]4 |]'));
  });

  it('is read from MusicXML, and the piece maker says it leaves the line out', () => {
    const note = (step: string, extra = '', notations = '<notations><arpeggiate/></notations>') => `<note>${extra}<pitch><step>${step}</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type>${notations}</note>`;
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${note('C')}${note('E', '<chord/>')}</measure></part></score-partwise>`;
    const read = musicXmlToChart(xml, 'x');
    if (!read.ok) throw new Error(read.reason);
    expect(read.chart.notes.map((n) => n.rolled)).toEqual([true, true]);
    const made2 = fromChart(chartOf('!arpeggio![CEG]4 |]'));
    expect(JSON.stringify(made2)).toContain('1 rolled chord taken without the wavy line');
  });
});

describe('a courtesy accidental (core_09.AC96)', () => {
  it('prints the sign in brackets where none is needed, and changes no note', () => {
    const plain = chartOf('^F2 G2 | =F4 | F4 |]'), marked = chartOf('^F2 G2 | !courtesy!=F4 | F4 |]');
    expect(marked.notes.map((n) => n.midi)).toEqual(plain.notes.map((n) => n.midi));
    const signs = staffOf(marked).notes.map((n) => (n.accidental ? [n.accidental.alter, n.accidental.courtesy ?? false] : null));
    expect(signs).toEqual([[1, false], null, [0, true], null]);
    expect(staffOf(plain).notes[2]!.accidental).toBeNull();
  });

  it('is a plain sign where the note needs one', () => {
    expect(staffOf(chartOf('!courtesy!^F4 |]')).notes[0]!.accidental).not.toHaveProperty('courtesy');
  });

  it('keeps its brackets clear of the head, of the other signs of its chord and of the note before', () => {
    const { notes, staffSpace: S } = staffOf(chartOf('C2 [!courtesy!=E^F]2 |]'));
    const e = notes[1]!, f = notes[2]!;
    const half = 0.4 + 0.45;
    expect(e.accidental!.x + half * S).toBeLessThan(e.x - e.headRx);
    expect(Math.abs(e.accidental!.x - f.accidental!.x)).toBeGreaterThanOrEqual((half + 0.55) * S - 1e-6);
    expect(e.accidentalLeft).toBeLessThanOrEqual(e.accidental!.x - half * S + 1e-6);
    expect(e.accidentalLeft).toBeGreaterThan(notes[0]!.x + notes[0]!.headRx);
  });

  it('is written back with its sign, and refused away from its note', () => {
    const chart = chartOf('^F2 G2 | !courtesy!=F2 [!2!!courtesy!=FA]2 |]');
    expect(rewritten(chart).chart.notes).toEqual(chart.notes);
    expect(rewritten(chart).abc).toContain('!courtesy!=F');
    expect(errorsOf('!courtesy![CE]4 |]')).toContain('right before its note');
    expect(errorsOf('!courtesy!z4 |]')).toContain('right before its note');
  });

  it('is read from a cautionary or bracketed accidental of MusicXML', () => {
    const note = (attrs: string) => `<note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>half</type><accidental${attrs}>natural</accidental></note>`;
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${note(' cautionary="yes"')}${note('')}</measure></part></score-partwise>`;
    const read = musicXmlToChart(xml, 'x');
    if (!read.ok) throw new Error(read.reason);
    expect(read.chart.notes.map((n) => n.courtesy ?? false)).toEqual([true, false]);
  });
});
