// Covers ft_Y_04.AC9, ft_Y_04.AC10, ft_Y_04.AC11, ft_Y_04.AC31, ft_Y_04.AC32, ft_Y_04.AC33.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart/schema';
import { compilePiece } from '../piece/compile';
import { musicXmlToChart } from './musicxml';
import { chartToAbc, type ChartAbcOptions } from './toAbc';

const meta = (hands: readonly string[]) =>
  JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands, phrases: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'test' } });

/** synthetic: a piece compiled from ABC, as the game would load it. */
function compile(abc: string, hands: readonly string[] = ['RH']): Chart {
  const r = compilePiece({ abc, meta: meta(hands) });
  if (!r.chart) throw new Error(`${r.diagnostics.map((d) => `${d.line}:${d.column} ${d.message}`).join('\n')}\n${abc}`);
  return r.chart;
}

function write(chart: Chart, options?: ChartAbcOptions) {
  const r = chartToAbc(chart, options);
  if (!r.ok) throw new Error(`${r.reason}: ${JSON.stringify(r.problems)}`);
  return r;
}

/** What a piece plays and shows, without the ids the two paths name differently. */
const music = (c: Chart) => ({
  notes: c.notes.map((n) => [n.tick, n.dur, n.midi, n.spelling.alter, n.track, n.voice, n.finger, n.tieNext, n.dynamic]),
  graces: (c.graces ?? []).map((g) => [g.tick, g.track, g.pitch.midi, g.slash]),
  slurs: (c.slurs ?? []).map((s) => [s.track, s.startTick, s.endTick]),
  repeats: c.repeats ?? [],
  bars: c.bars.map((b) => [b.startTick, b.endTick]),
  meter: c.meterMap,
  key: c.keyMap,
  tempo: c.tempoMap,
  tracks: c.tracks.map((t) => [t.id, t.hand, t.clef]),
});

/** The chart written as ABC and compiled again plays the same notes. */
function roundTrip(abc: string, hands: readonly string[] = ['RH']) {
  const chart = compile(abc, hands);
  const out = write(chart);
  expect(music(compile(out.abc, out.hands))).toEqual(music(chart));
  return out;
}

const head = (extra = '', meter = '4/4', key = 'C') => `X:1\nT:T\nM:${meter}\nL:1/8\nQ:1/4=90\nK:${key}\n${extra}`;
const twoHands = (rh: string, lh: string, h = head()) => `${h}V:RH clef=treble\nV:LH clef=bass\nV:RH\n${rh}\nV:LH\n${lh}\n`;

describe('a chart written as a game piece (ft_Y_04.AC9)', () => {
  it('ft_Y_04.AC9 keeps lengths from a whole note to a sixteenth, dotted ones, rests and chords in both hands', () => {
    const out = roundTrip(twoHands('C8 | D6 E2 | F4 G3 A | B2 c3/2 d/2 e/2 f/2 g z2 | [CEG]4 z4 |]', 'C,8 | Z | z2 G,,2 [C,E,]4 | C,6 z2 | C,8 |]'), ['RH', 'LH']);
    expect(out.hands).toEqual(['RH', 'LH']);
    expect(out.warnings).toEqual([]);
    expect(out.abc).toContain('V:RH clef=treble\nV:LH clef=bass');
  });

  it('core_09.AC73 keeps a piece in 2/2, 3/8, 6/8, 9/8 or 12/8, a pick-up of one eighth included', () => {
    expect(roundTrip(head('', '6/8') + 'G | c2 B A2 G | F3- F2 E | D3 C3 | E3 z2 |]').abc).toContain('M:6/8');
    roundTrip(head('', '3/8') + 'C D E | F/ G/ A/ B/ c | C3 |]');
    roundTrip(head('', '9/8') + 'C3 D3 E3 | F2 G A3 B3 | c6- c3 |]');
    roundTrip(head('', '12/8') + 'C3 D3 E3 F3 | G6- G6 |]');
    roundTrip(head('', '2/2') + 'C4 D4 | E2 F2 G4 | c8 |]');
  });

  it('ft_Y_04.AC9 keeps accidentals to the bar line, double ones, and an accidental carried by a tie', () => {
    roundTrip(head('', '4/4', 'G') + '^^F2 F2 =F2 _B2 | __B2 ^c2- c4 | F2 ^G2- G2 g2 |]');
    roundTrip(head('', '3/4', 'Bb') + '=B2 B2 _B2 | ^A6- | A2 =E2 E2 |]');
  });

  it('ft_Y_04.AC9 keeps meter, key, tempo, fingerings, dynamics, ties, slurs, grace notes and repeats', () => {
    roundTrip(head('', '3/4', 'Dm') + '!p!!1!D2 (!2!E2 F2 | {/^G}A6- | A2) !f!{B}c2 (d2 | e2 d2) c2 |: [D^F]6- | [DF]6 :|: A2 G2 F2 | E6 :|]');
    expect(roundTrip(head('', '4/4', 'Gdor') + 'G2 B2 d2 e2 |\nK:Cmix\nc2 B2 c4 |]').abc).toContain('K:Gdor');
  });

  it('ft_Y_04.AC9 keeps first and second endings (core_09.AC45)', () => {
    const of = (rh: string) => roundTrip(head() + rh);
    const out = of('C8 |: D8 |1 E8 | F8 :|2 G8 | A8 || B8 |: c8 |1 d8 :|2 e8 |: f8 :| g8 |]');
    expect(out.warnings).toEqual([]);
    expect(out.abc).toMatch(/\|1\s[^|]*\|[^|]*:\|2\s[^|]*\|[^|]*\|\|/);
    of('C8 |1 D8 :|2 E8 |]');
    of('|: C8 |1 D8 :|2 E8 || F8 | G8 |]');
    // two hands write the same bar lines
    roundTrip(twoHands('C8 |1 D8 :|2 E8 || F8 |]', 'C,8 |1 D,8 :|2 E,8 || F,8 |]'), ['RH', 'LH']);
  });

  it('ft_Y_04.AC9 keeps a pick-up, and breaks long voices into lines of four bars', () => {
    const out = roundTrip(head('', '3/4') + 'G2 | c4 e2 | d6 | c2 d2 e2 | f6 | g6 | e4 |]');
    expect(out.abc).toContain('V:RH\nG2 | c4 e2 | d6 | c2 d2 e2 |\nf6 | g6 | e4 |]');
  });

  it('ft_Y_04.AC9 the pick-up of a score whose last bar is whole: cut when nothing is played past the beats the pick-up lacks', () => {
    const chart = compile(head() + 'G2 c2 | d8 | c4 |]');
    const out = write({ ...chart, bars: chart.bars.map((b, i) => (i === 2 ? { ...b, endTick: b.endTick + 960 } : b)) });
    expect(out.abc).toContain('G2 c2 | d8 | c4 |]');
    expect(compile(out.abc).bars.map((b) => b.endTick - b.startTick)).toEqual([960, 1920, 960]);
  });

  it('ft_Y_04.AC9 makes the pick-up a whole bar with rests in front when the last bar is whole too', () => {
    const r = musicXmlToChart(xml([`${attrs()}${note('G', 4, 1)}`, note('C', 5, 4), note('D', 5, 4)], true), 'x');
    if (!r.ok) throw new Error(r.reason);
    const out = write(r.chart);
    expect(out.abc).toContain('z6 G2 | c8 | d8 |]');
    expect(out.warnings).toEqual(['the pick-up is written as a whole bar with rests in front, because the last bar is whole']);
    const back = compile(out.abc);
    expect(back.notes.map((n) => [n.tick, n.midi])).toEqual([[1440, 67], [1920, 72], [3840, 74]]);
  });

  it('ft_Y_04.AC9 fills a short last bar with rests, and a one-bar piece too', () => {
    const one = compile(head() + 'C2 D2 E2 F2 |]');
    expect(write({ ...one, bars: [{ index: 0, startTick: 0, endTick: 1920 }] }).abc).toContain('C2 D2 E2 F2 |]');
    const short = { ...one, notes: one.notes.slice(0, 2), bars: [{ index: 0, startTick: 0, endTick: 960 }] };
    expect(write(short).abc).toContain('C2 D2 z4 |]');
  });

  it('ft_Y_04.AC9 two voices of one hand that move together become chords; voices in unison are played once', () => {
    const r = musicXmlToChart(xml([`${attrs()}${note('E', 4, 2, '<voice>1</voice>')}${note('F', 4, 2, '<voice>1</voice>')}<backup><duration>4</duration></backup>${note('C', 4, 2, '<voice>2</voice>')}${note('F', 4, 2, '<voice>2</voice>')}`]), 'x');
    if (!r.ok) throw new Error(r.reason);
    const out = write(r.chart);
    expect(out.abc).toContain('[CE]4 F4 |]');
    expect(out.warnings).toEqual(['the right hand has the same note twice at once (two voices in unison): it is played once']);
  });

  it('ft_Y_04.AC9 two voices of one hand that move apart are voice 1 and voice 2 of their bar (&), the upper voice first', () => {
    // synthetic: the lower voice comes first in the score, as converters often write a left hand
    const lower = `${note('C', 4, 16, '<voice>1</voice>')}<backup><duration>16</duration></backup>`;
    const upper = `<note><rest/><duration>4</duration><voice>2</voice></note>${note('E', 4, 4, '<voice>2</voice>')}${note('G', 4, 8, '<voice>2</voice>')}`;
    const r = musicXmlToChart(xml([`${attrs(4)}${lower}${upper}`, `${note('C', 4, 8)}${note('E', 4, 8)}`]), 'x');
    if (!r.ok) throw new Error(r.reason);
    const out = write(r.chart);
    expect(out.abc).toContain('z2 E2 G4 & C8 | C4 E4 |]');
    expect(compile(out.abc).notes.map((n) => [n.tick, n.midi, n.voice])).toEqual([[0, 60, 2], [480, 64, 1], [960, 67, 1], [1920, 60, 1], [2880, 64, 1]]);
  });

  it('ft_Y_04.AC9 two voices keep their own ties, accidentals, slurs and grace notes; a tie of voice 2 makes its next bar two voices too', () => {
    roundTrip(head() + '(e2 d2) ^c4- & ^F8- | c4 {d}e4 & F4 G4 | e8 & z2 (G2 A4) |]');
    roundTrip(twoHands('c8 | e2 d2 ^c4 & A8 |]', 'z2 G,2 C,4 & C,,8 | C,8 |]'), ['RH', 'LH']);
  });

  it('core_09.AC78 a meter change at a bar line is an M: line in every voice, with a key change too, a pick-up and a whole-bar rest', () => {
    const out = roundTrip(twoHands('c8 |\nM:6/8\nc3 d3 | e6 |]', 'C,8 |\nM:6/8\nZ | C,6 |]'), ['RH', 'LH']);
    expect(out.abc).toContain('V:RH\nc8 |\nM:6/8\nc3 d3 | e6 |]');
    expect(out.abc).toContain('V:LH\nC,8 |\nM:6/8\nZ | C,6 |]');
    roundTrip(head('', '3/4') + 'G2 | c6 |\nM:2/4\nK:G\nf4 | g2 |]');
    expect(write(compile(head() + 'c8 |\nM:2/4\nZ | c4 |]')).abc).toContain('c8 |\nM:2/4\nZ | c4 |]');
  });

  it('core_09.AC78 a short middle bar is padded to its own meter, and a change inside a bar is refused', () => {
    const chart = compile(head() + 'c8 |\nM:3/4\nd6 | e6 | f6 |]');
    // the middle 3/4 bar read short (two beats): padded with rests to a whole 3/4 bar, warned
    const short = { ...chart, bars: chart.bars.map((b, i) => (i === 2 ? { ...b, endTick: b.endTick - 480 } : i === 3 ? { ...b, startTick: b.startTick - 480, endTick: b.endTick - 480 } : b)), notes: chart.notes.map((n) => (n.bar === 2 ? { ...n, dur: 960 } : n.bar === 3 ? { ...n, tick: n.tick - 480 } : n)) };
    const out = write(short);
    expect(out.abc).toContain('M:3/4\nd6 | e4 z2 | f6 |]');
    expect(out.warnings).toContainEqual(expect.stringMatching(/bar 3 is shorter than the others/));
    expect(chartToAbc({ ...chart, meterMap: [chart.meterMap[0]!, { tick: 2400, num: 3, den: 4 }] })).toMatchObject({ ok: false, reason: 'the meter changes inside bar 2: the game changes meter at a bar line' });
  });

  it('ft_Y_04.AC9 a key change at a bar line is a K: line in every voice', () => {
    const out = roundTrip(twoHands('c8 | d8 |\nK:G\nf8 | g8 |]', 'C,8 | D,8 |\nK:G\n=F,8 | G,8 |]'), ['RH', 'LH']);
    expect(out.abc).toContain('V:RH\nc8 | d8 |\nK:G\nf8 | g8 |]');
    expect(out.abc).toContain('V:LH\nC,8 | D,8 |\nK:G\n=F,8 | G,8 |]');
    roundTrip(head('', '3/4', 'Eb') + 'G2 | e6 | d6 |:\nK:E\ne6 | f6 :| e4 |]');
    const r = musicXmlToChart(xml([`${attrs()}${note('F', 4, 4)}`, `<attributes><key><fifths>1</fifths></key></attributes>${note('F', 4, 4, '<accidental>sharp</accidental>').replace('<step>F</step>', '<step>F</step><alter>1</alter>')}`]), 'x');
    if (!r.ok) throw new Error(r.reason);
    expect(write(r.chart).abc).toContain('V:RH\nF8 |\nK:G\nF8 |]');
  });

  it('ft_Y_04.AC9 the title from the options, cleaned for ABC; a tempo change at a bar line gets its own Q: line', () => {
    const chart = compile(head() + 'C8 | D8 |]');
    const out = write({ ...chart, tempoMap: [{ tick: 0, bpm: 72.4 }, { tick: 1920, bpm: 100 }] }, { title: 'Song % one\nline' });
    expect(out.abc).toContain('T:Song one line\n');
    expect(out.abc).toContain('Q:1/4=72\n');
    expect(out.abc).toContain('Q:1/4=100\nD8');
    expect(out.warnings).toEqual([]);
  });
});

describe('what the game piece cannot hold (ft_Y_04.AC10)', () => {
  const base = compile(head() + 'C2 D2 E2 F2 | G8 |]');

  it('ft_Y_04.AC10 refuses the whole piece for a meter it does not read or a key change inside a bar', () => {
    expect(chartToAbc({ ...base, meterMap: [{ tick: 0, num: 7, den: 4 }] })).toMatchObject({ ok: false, reason: 'the meter 7/4: the game reads 4/4, 3/4, 2/4, 2/2, 3/8, 6/8, 9/8, 12/8, 5/4, 5/8, 7/8, 2/8, 4/8, 3/2, 1/4, 4/2, 6/4, 9/4, 6/16, 9/16 and 12/16' });
    expect(chartToAbc({ ...base, keyMap: [...base.keyMap, { tick: 2400, fifths: 1, mode: 'major' }] })).toMatchObject({ ok: false, reason: 'the key changes inside bar 2: the game changes key at a bar line' });
  });

  it('ft_Y_04.AC10 two voices in one hand the subset cannot hold: a third voice, two signs on one line', () => {
    const v = (voice: number, tick: number, dur: number, midi: number, alter = 0) => ({ ...base.notes[0]!, voice, tick, dur, midi, spelling: { step: 'F' as const, alter, octave: Math.floor(midi / 12) - 1 }, bar: Math.floor(tick / 1920) });
    const rest = v(1, 1920, 1920, 72);
    const third = chartToAbc({ ...base, notes: [v(1, 0, 1920, 72), v(2, 0, 960, 60), v(3, 480, 960, 64), rest] });
    expect(third).toMatchObject({ ok: false, problems: [{ bar: 1, beat: 2, what: 'more than two voices in one hand (the game writes two)' }] });
    const signs = chartToAbc({ ...base, notes: [v(1, 0, 960, 66, 1), v(1, 960, 960, 67), v(2, 0, 1920, 65), rest] });
    expect(signs).toMatchObject({ ok: false, problems: [{ bar: 1, beat: 1, what: 'one line of the staff with two signs at once in the two voices' }] });
  });

  it('ft_Y_04.AC71 a held chord with one key struck again by the other voice is written as tied chords, every key held as long', () => {
    const v = (voice: number, tick: number, dur: number, midi: number, step: 'D' | 'B' | 'G') => ({ ...base.notes[0]!, voice, tick, dur, midi, spelling: { step, alter: 0, octave: Math.floor(midi / 12) - 1 }, bar: Math.floor(tick / 1920) });
    const out = chartToAbc({ ...base, notes: [v(1, 0, 1920, 62, 'D'), v(1, 0, 1920, 71, 'B'), ...[0, 240, 480, 720, 1200, 1440, 1680].map((t) => v(2, t, 240, 59, 'B')), v(2, 960, 240, 62, 'D'), v(1, 1920, 1920, 67, 'G')] });
    if (!out.ok) throw new Error(out.reason);
    expect(out.abc).toContain('[DB-]4 B4 & B, B, B, B, D B, B, B, |');
    expect(out.warnings.join()).toMatch(/let go when it is struck.*ends? apart is written as tied chords/);
  });

  it('ft_Y_04.AC72 a held note that a tie takes into the voice of a triplet is no note of the triplet', () => {
    const c = compile(head() + 'C2 D2 E2 F2 | (3GAB (3GAB c4 |]');
    const held = (tick: number, dur: number, voice: number, tieNext: boolean) => ({ ...c.notes[0]!, tick, dur, midi: 52, voice, bar: Math.floor(tick / 1920), spelling: { step: 'E' as const, alter: 0, octave: 3 }, ...(tieNext ? { tieNext } : {}) });
    const first = c.notes.filter((n) => n.bar === 0), rest = c.notes.filter((n) => n.bar === 1);
    const out = chartToAbc({ ...c, range: { low: 36, high: 96 }, notes: [...first.slice(0, 3), { ...first[3]! }, held(1440, 480, 1, true), ...rest, held(1920, 1920, 2, false)] });
    if (!out.ok) throw new Error(out.reason);
    expect(out.abc).toMatch(/\(3G ?A ?B \(3G ?A ?B c4 & E,8|E,8 & \(3G ?A ?B/);
    expect(compile(out.abc).tuplets).toHaveLength(2);
  });

  it('ft_Y_04.AC72 a held note that a tie takes into the other voice, onto a note of a triplet, keeps its tie', () => {
    const c = compile(head() + 'C2 D2 E2 F2 | (3GAB (3GAB c4 |]');
    const held = (tick: number, dur: number) => ({ ...c.notes.find((n) => n.midi === 67)!, tick, dur, voice: 2, tieNext: true as const });
    for (const parts of [[held(960, 960)], [held(960, 960), held(1920, 480)]]) {
      const reached = parts.at(-1)!.tick + parts.at(-1)!.dur;
      const notes = [...c.notes.filter((n) => parts.length === 1 || n.tick !== 1920), ...parts.map((p) => ({ ...p, bar: Math.floor(p.tick / 1920) }))].sort((a, b) => a.tick - b.tick);
      const out = chartToAbc({ ...c, notes });
      if (!out.ok) throw new Error(out.reason);
      const back = compile(out.abc).notes;
      expect(back.filter((n) => n.midi === 67 && n.tieNext).map((n) => n.tick + n.dur)).toEqual(parts.map((p) => p.tick + p.dur));
      expect(back.filter((n) => n.midi === 67 && n.tick === reached)).toHaveLength(1);
    }
  });

  const heldNote = (voice: number, tick: number, dur: number, midi: number, step: 'D' | 'B' | 'G' | 'F', tieNext = false) => ({ ...base.notes[0]!, voice, tick, dur, midi, spelling: { step, alter: 0, octave: Math.floor(midi / 12) - 1 }, bar: Math.floor(tick / 1920), ...(tieNext ? { tieNext: true as const } : {}) });

  it('ft_Y_04.AC71 refuses the bar when a voice strikes a key again that it still holds, so no strike is lost', () => {
    const notes = [heldNote(1, 0, 1200, 65, 'F'), heldNote(1, 240, 1680, 65, 'F'), heldNote(1, 0, 480, 71, 'B'), heldNote(2, 0, 1920, 55, 'G'), heldNote(1, 1920, 1920, 67, 'G')];
    expect(chartToAbc({ ...base, notes: notes.sort((a, b) => a.tick - b.tick || a.midi - b.midi) }).ok).toBe(false);
    // the same where the held note is written in tied parts, one of them from the new strike on
    for (const dur of [240, 480]) {
      const parts = [heldNote(1, 0, 1200, 71, 'B'), heldNote(1, 0, 480, 67, 'G'), heldNote(1, 960, dur, 71, 'B'), heldNote(2, 0, 1920, 55, 'G'), heldNote(1, 1920, 1920, 67, 'G')];
      expect(chartToAbc({ ...base, notes: parts.sort((a, b) => a.tick - b.tick || a.midi - b.midi) }).ok).toBe(false);
    }
  });

  it('ft_Y_04.AC71 never drops a tie that comes over the bar line from the other line', () => {
    // bar 1 is packed: the upper voice's held D goes to the lower line; in bar 2 the D is in a chord that ends apart
    const notes = [
      heldNote(1, 0, 1920, 62, 'D', true), heldNote(1, 0, 960, 71, 'B'), heldNote(1, 960, 960, 67, 'G'),
      heldNote(1, 1920, 1920, 62, 'D'), heldNote(1, 1920, 1920, 71, 'B'),
      ...[0, 240, 480, 720, 1200, 1440, 1680].map((t) => heldNote(2, 1920 + t, 240, 59, 'B')), heldNote(2, 2880, 240, 62, 'D'),
    ].sort((a, b) => a.tick - b.tick || a.midi - b.midi);
    const out = chartToAbc({ ...base, notes });
    if (out.ok) expect(compile(out.abc).notes.find((n) => n.midi === 62 && n.tick === 0)).toMatchObject({ dur: 1920, tieNext: true });
    else expect(out.problems[0]).toMatchObject({ bar: 2 });
  });

  it('ft_Y_04.AC10 refuses a bar longer than the meter', () => {
    const three = compile(head() + 'C8 | D8 | E8 |]');
    const long = { ...three, bars: [{ index: 0, startTick: 0, endTick: 2400 }, { index: 1, startTick: 2400, endTick: 3840 }, { index: 2, startTick: 3840, endTick: 5760 }] };
    expect(chartToAbc(long)).toMatchObject({ ok: false, reason: 'bar 1 is longer than a 4/4 bar' });
  });

  it('ft_Y_04.AC10 lists every place by bar and beat: a quintuplet, a sixty-fourth, two voices, a bar line crossed', () => {
    const notes = (...ns: [number, number, number][]) => ns.map(([tick, dur, midi]) => ({ ...base.notes[0]!, tick, dur, midi, spelling: { step: 'C' as const, alter: 0, octave: Math.floor(midi / 12) - 1 }, bar: Math.floor(tick / 1920) }));
    const chart: Chart = {
      ...base,
      range: { low: 36, high: 96 },
      notes: notes([0, 96, 60], [96, 384, 60], [480, 30, 60], [540, 420, 60], [960, 480, 60], [960, 240, 72], [1440, 960, 60], [2400, 960, 72], [3360, 480, 60]),
    };
    const r = chartToAbc(chart);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe('5 places the game cannot write yet');
    expect(r.problems.map((p) => [p.bar, p.beat, p.hand, p.what])).toEqual([
      [1, 1, 'RH', 'a tuplet other than a sixteenth, eighth or quarter triplet'],
      [1, 1.2, 'RH', 'a tuplet other than a sixteenth, eighth or quarter triplet'],
      [1, 2, 'RH', 'a note shorter than a thirty-second'],
      [1, 3, 'RH', 'notes of one voice that start together end apart (give the score a second voice there)'],
      [1, 4, 'RH', 'a note across a bar line'],
    ]);
    const overlap = chartToAbc({ ...base, notes: notes([0, 1440, 60], [480, 960, 64], [960, 480, 67], [1920, 1920, 60]) });
    const sounds = 'a note of one voice starts while the one before still sounds (give the score a second voice there)';
    expect(overlap).toMatchObject({ ok: false, problems: [{ bar: 1, beat: 2, what: sounds }, { bar: 1, beat: 3, what: sounds }] });
    const offGrid = chartToAbc({ ...base, bars: [{ index: 0, startTick: 0, endTick: 1920 }, { index: 1, startTick: 1920, endTick: 3840 }], notes: notes([30, 240, 60], [1920, 1920, 60]) });
    expect(offGrid).toMatchObject({ ok: false, problems: [{ bar: 1, beat: 1.063, what: 'a note off the thirty-second grid (after a tuplet)' }] });
  });

  it('ft_Y_04.AC10 numbers the bars as the score prints them: a pick-up is bar 0', () => {
    const chart = compile(head() + 'G2 | c8 | d6 |]');
    const r = chartToAbc({ ...chart, notes: chart.notes.map((n, i) => (i === 1 ? { ...n, dur: 640 } : n)) });
    expect(r).toMatchObject({ ok: false, problems: [{ bar: 1, beat: 1, hand: 'RH' }] });
  });

  it('ft_Y_04.AC10 asks which part a hand plays when the score has two for it, and leaves the others out with a warning', () => {
    const two = { ...base, tracks: [...base.tracks, { id: 'p2s1', role: 'play' as const, hand: 'RH' as const, clef: 'treble' as const }], notes: [...base.notes, ...base.notes.map((n) => ({ ...n, track: 'p2s1' }))] };
    expect(chartToAbc(two)).toMatchObject({ ok: false, reason: 'more than one part for the right hand (rh, p2s1): choose the one to play' });
    const picked = write(two, { tracks: { RH: 'p2s1' } });
    expect(picked.warnings).toEqual(['the part rh is left out (only one part for each hand is played)']);
    expect(chartToAbc(two, { tracks: { RH: 'p2s1', LH: 'nope' } })).toMatchObject({ ok: false, reason: 'there is no part "nope" with notes (parts: rh, p2s1)' });
    expect(chartToAbc({ ...base, notes: [] })).toMatchObject({ ok: false, reason: 'no part has notes to play' });
  });
});

describe('marks the game piece cannot hold where they stand (ft_Y_04.AC11)', () => {
  it('ft_Y_04.AC11 leaves out a tie with no target, and a tie or slur across a repeat sign; a tie on some keys of a chord is kept', () => {
    const chart = compile(head() + '[CE]2 [CE]2 E2 F2 |: F4 G2 A2 :| c8 |]');
    const notes = chart.notes.map((n, i) => (i === 0 || i === 4 || i === 5 ? { ...n, tieNext: true } : n));
    const out = write({ ...chart, notes });
    expect(out.abc).toContain('[C-E]2 [CE]2');
    expect(out.warnings).toEqual([
      'bar 1, beat 3 (right hand): a tie with no note of the same pitch after it is left out',
      'bar 1, beat 4 (right hand): a tie across a repeat sign is left out',
    ]);
    const crossing = { ...chart, slurs: [{ track: 'rh', voice: 1, startTick: 2880, endTick: 3840 }] };
    expect(write(crossing).warnings).toEqual(['bar 2, beat 3 (right hand): a slur across a repeat sign is left out']);
  });

  it('ft_Y_04.AC11 leaves out a grace note on a tied note, of its own pitch, or one of the pitch before it', () => {
    const chart = compile(head() + 'E2 D2- D2 F2 | G8 |]');
    const grace = (tick: number, midi: number) => ({ track: 'rh', voice: 1, tick, pitch: { midi, spelling: { step: 'B' as const, alter: 0, octave: 3 } }, slash: false });
    const out = write({ ...chart, graces: [grace(480, 59), grace(960, 59), grace(1440, 65), grace(1920, 59), grace(1920, 59)] });
    expect(out.warnings).toEqual([
      'bar 1, beat 3 (right hand): a grace note on the second note of a tie is left out',
      "bar 1, beat 4 (right hand): a grace note of its main note's pitch is left out",
      'bar 2, beat 1 (right hand): a grace note of the pitch of the grace before it is left out',
    ]);
    expect(out.abc).toContain('E2 {B,}D2- D2 F2 | {B,}G8 |]');
  });

  it('core_09.AC125 writes grace notes before a chord, also one where a tie holds some of its keys, and they compile back the same', () => {
    const chart = compile(head() + '{/B}[Ec]2 {AB}[C-Ec]2 {d}[Ce]4 | C8 |]');
    const out = write(chart);
    expect(out.warnings).toEqual([]);
    expect(out.abc).toContain('{/B}[Ec]2 {AB}[C-Ec]2 {d}[Ce]4');
    expect(chart.graces).toHaveLength(4);
    expect(compile(out.abc).graces).toEqual(chart.graces);
  });

  it('core_09.AC66 writes a grace group in its order and an ornament sign, and they compile back the same', () => {
    const chart = compile(head() + '{/^FE}D2 !turn!E2 !trill!F2 !mordent!G2 | C8 |]');
    const out = write(chart);
    expect(out.warnings).toEqual([]);
    expect(out.abc).toContain('{/^FE}D2 !turn!E2 !trill!F2 !lowermordent!G2');
    const back = compile(out.abc);
    expect(back.graces).toEqual(chart.graces);
    expect(back.ornaments).toEqual(chart.ornaments);
  });

  it('core_09.AC125 the small notes of two voices before one chord are not made one group: the second voice\'s are left out, and said so', () => {
    const chart = compile('X:1\nT:T\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\n[CE] z z2 |]\n');
    const grace = (voice: 1 | 2, midi: number, step: 'F' | 'D', slash: boolean) => ({ track: chart.notes[0]!.track, voice, tick: 0, pitch: { midi, spelling: { step, alter: 0, octave: 4 } }, slash });
    const notes = chart.notes.map((n, i) => ({ ...n, voice: i === 0 ? 2 as const : 1 as const }));
    const out = chartToAbc({ ...chart, notes, graces: [grace(1, 65, 'F', true), grace(2, 62, 'D', false)] });
    expect(out.ok && out.warnings.join()).toContain("other voice's");
  });

  it('ft_Y_04.AC11 keeps one dynamic on a chord whose voices bring two', () => {
    const chart = compile(head() + '[CE]8 |]');
    const out = write({ ...chart, notes: chart.notes.map((n, i) => ({ ...n, dynamic: i === 0 ? 'p' as const : 'f' as const })) });
    expect(out.warnings).toEqual(['bar 1, beat 1 (right hand): a second dynamic on one chord is left out (the first is kept)']);
    expect(out.abc).toContain('!p![CE]8 |]');
  });

  it('ft_Y_04.AC11 leaves out a slur of voice 2 that ends in a bar written as one line of chords', () => {
    const out = write(compile(head() + 'e2 d2 c4 & C4 (D4 | c8 & E8) |]'));
    expect(out.warnings).toEqual(['bar 1, beat 3 (right hand): a slur from one voice to the other is left out']);
    expect(out.abc).toContain('e2 d2 c4 & C4 D4 | [Ec]8 |]');
  });

  it('core_09.AC128 keeps a slur that starts on the note where another ends', () => {
    const out = roundTrip(head() + '(C2 D2 (E2) F2) | c8 |]');
    expect(out.warnings).toEqual([]);
    expect(out.abc).toContain('(C2 D2 (E2) F2)');
  });

  it('core_09.AC128 a slur that meets another on a note with a long appoggiatura is left out, as the file would not open', () => {
    const chart = compile(head() + 'C2 {d1}c2 F2 G2 | c8 |]'), slur = (startTick: number, endTick: number) => ({ track: 'rh', voice: 1, startTick, endTick });
    const out = write({ ...chart, slurs: [slur(0, 720), slur(720, 960)] });
    expect(out.warnings).toEqual([expect.stringContaining('long appoggiatura is left out')]);
    expect(() => compile(out.abc, out.hands)).not.toThrow();
  });

  it('core_09.AC130 keeps a slur over one pitch whose notes have dots', () => {
    const out = roundTrip(head() + '(.C2 .C2 .C2) F2 | c8 |]');
    expect(out.warnings).toEqual([]);
    expect(out.abc).toContain('(.C2 .C2 .C2) F2');
  });

  it('ft_Y_04.AC11 leaves out a slur over another, or over one pitch', () => {
    const chart = compile(head() + 'C2 D2 E2 F2 | G2 G2 G2 G2 |]');
    const slur = (startTick: number, endTick: number) => ({ track: 'rh', voice: 1, startTick, endTick });
    const out = write({ ...chart, slurs: [slur(0, 960), slur(480, 1440), slur(1920, 2880)] });
    expect(out.warnings).toEqual([
      'bar 1, beat 2 (right hand): a slur over another slur is left out',
      'bar 2, beat 1 (right hand): a slur over one pitch is left out (it reads as a tie)',
    ]);
    expect(out.abc).toContain('(C2 D2 E2) F2');
  });
});

/** synthetic MusicXML of one part in 4/4, one division to the quarter. */
function xml(measures: string[], implicitFirst = false): string {
  return `<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${measures
    .map((m, i) => `<measure number="${i + 1}"${i === 0 && implicitFirst ? ' implicit="yes"' : ''}>${m}</measure>`)
    .join('')}</part></score-partwise>`;
}
const attrs = (divisions = 1) => `<attributes><divisions>${divisions}</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>`;
const note = (step: string, octave: number, dur: number, extra = '') => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${dur}</duration>${extra}</note>`;

describe('what a piano plays where the subset has no sign (ft_Y_04.AC31)', () => {
  const base = compile(head() + 'C2 D2 E2 F2 | G8 |]');
  const steps = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' } as const;
  const v = (voice: number, tick: number, dur: number, midi: number) => ({ ...base.notes[0]!, voice, tick, dur, midi, spelling: { step: steps[(midi % 12) as keyof typeof steps], alter: 0, octave: Math.floor(midi / 12) - 1 }, bar: Math.floor(tick / 1920) });
  const played = (c: Chart) => c.notes.map((n) => [n.tick, n.dur, n.midi, n.tieNext ?? false]);

  it('ft_Y_04.AC31 one key struck by both voices at once is written once, in the voice that holds it longer', () => {
    const chart = { ...base, notes: [v(1, 0, 480, 72), v(1, 480, 480, 76), v(1, 960, 960, 79), v(2, 0, 1920, 72), v(1, 1920, 1920, 72)] };
    const out = write(chart);
    expect(out.abc).toContain('z2 e2 g4 & c8 | c8 |]');
    expect(out.warnings).toEqual(['bar 1, beat 1 (right hand): one key struck by both voices at once is written once, in the voice that holds it longer (and more such places)']);
    expect(played(compile(out.abc))).toEqual([[0, 1920, 72, false], [480, 480, 76, false], [960, 960, 79, false], [1920, 1920, 72, false]]);
  });

  it('ft_Y_04.AC31 a held key struck again by the other voice is let go when it is struck, as tied notes when no one note is that long', () => {
    const chart = { ...base, notes: [v(1, 0, 1920, 72), v(2, 0, 480, 60), v(2, 480, 480, 64), v(2, 960, 240, 67), v(2, 1200, 720, 72), v(1, 1920, 1920, 72)] };
    const out = write(chart);
    expect(out.warnings).toContain('bar 1, beat 1 (right hand): a held key struck again by the other voice is let go when it is struck (and more such places)');
    expect(out.abc).toContain('c4- c z3 & C2 E2 G c3 |');
    expect(compile(out.abc).notes.filter((n) => n.midi === 72).map((n) => [n.tick, n.dur])).toEqual([[0, 960], [960, 240], [1200, 720], [1920, 1920]]);
  });

  it('ft_Y_04.AC31 a length no one note has is written as tied notes; an eighth or quarter triplet as a triplet', () => {
    roundTrip(head() + 'C4 z2 (3DEF | (3G2A2B2 z2 (3c z e |]');
    const odd = write({ ...base, notes: [v(1, 0, 1200, 60), v(1, 1920, 1920, 60)] });
    expect(odd.abc).toContain('C4- C z3 | C8 |]');
  });

  it('ft_Y_04.AC31 a short bar inside the piece is a whole bar with rests: in front when it is half a bar or less', () => {
    const four = compile(head() + 'C8 | D8 | E8 | F8 |]');
    const bars = [{ index: 0, startTick: 0, endTick: 1920 }, { index: 1, startTick: 1920, endTick: 2400 }, { index: 2, startTick: 2400, endTick: 3840 }, { index: 3, startTick: 3840, endTick: 5760 }];
    const notes = [v(1, 0, 1920, 60), v(1, 1920, 480, 62), v(1, 2400, 1440, 64), v(1, 3840, 1920, 65)].map((n, i) => ({ ...n, bar: i }));
    const out = write({ ...four, bars, notes });
    expect(out.abc).toContain('C8 | z6 D2 | E6 z2 | F8 |]');
    expect(out.warnings).toEqual(['bar 2 is shorter than the others: it is written as a whole bar with rests in front', 'bar 2 is shorter than the others: it is written as a whole bar with rests after it']);
  });
});

describe('voices the score has more of than the game writes (ft_Y_04.AC32)', () => {
  const base = compile(head() + 'C2 D2 E2 F2 | G8 |]');
  const steps = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' } as const;
  const v = (voice: number, tick: number, dur: number, midi: number, tieNext?: true) => ({
    ...base.notes[0]!,
    voice,
    tick,
    dur,
    midi,
    spelling: { step: steps[(midi % 12) as keyof typeof steps], alter: 0, octave: Math.floor(midi / 12) - 1 },
    bar: Math.floor(tick / 1920),
    ...(tieNext ? { tieNext } : {}),
  });
  const played = (c: Chart) => c.notes.map((n) => [n.tick, n.dur, n.midi, n.tieNext ?? false]).sort((a, b) => Number(a[0]) - Number(b[0]) || Number(a[2]) - Number(b[2]));
  const packedWarning = 'bar 1, beat 1 (right hand): notes of a third voice, or of one voice ending apart, are written in the other voice (and more such places)';

  it('ft_Y_04.AC32 a third voice that sounds while the upper voice rests is written in the upper voice', () => {
    const chart = { ...base, notes: [v(1, 0, 960, 79), v(2, 0, 1920, 64), v(3, 960, 960, 72), v(1, 1920, 1920, 79)] };
    const out = write(chart);
    expect(out.abc).toContain('g4 c4 & E8 | g8 |]');
    expect(out.warnings).toContain(packedWarning);
    expect(played(compile(out.abc))).toEqual(played(chart));
  });

  it('ft_Y_04.AC32 a chord of one voice whose notes end apart is written in two voices', () => {
    const chart = { ...base, notes: [v(1, 0, 1920, 60), v(1, 0, 960, 64), v(1, 960, 960, 67), v(1, 1920, 1920, 60)] };
    const out = write(chart);
    expect(out.abc).toContain('E4 G4 & C8 | C8 |]');
    expect(out.warnings).toContain(packedWarning);
    expect(played(compile(out.abc))).toEqual(played(chart));
  });

  it('ft_Y_04.AC32 a tie the score draws from one voice into the other stays one held key, in the voice it starts in', () => {
    const chart = { ...base, notes: [v(1, 0, 960, 72), v(1, 960, 960, 74), v(2, 0, 1920, 60, true), v(1, 1920, 1920, 60)] };
    const out = write(chart);
    expect(out.abc).toContain('c4 d4 & C8- | z8 & C8 |]');
    expect(out.warnings).toContain('bar 2, beat 1 (right hand): a note a tie from the other voice ends on is written in the voice the tie starts in (and more such places)');
    expect(played(compile(out.abc))).toEqual(played(chart));
  });

  it('ft_Y_04.AC32 a tie from a bar of chords into the lower voice of the next bar is written in two voices', () => {
    const chart = { ...base, notes: [v(1, 1440, 480, 60, true), v(1, 1440, 480, 67, true), v(2, 1920, 960, 60), v(1, 1920, 480, 67), v(1, 2400, 480, 69), v(1, 2880, 960, 71)] };
    const out = write(chart);
    expect(played(compile(out.abc))).toEqual(played(chart));
  });

  it('ft_Y_04.AC32 three voices sounding at once are still refused', () => {
    const r = chartToAbc({ ...base, notes: [v(1, 0, 1920, 79), v(2, 0, 1440, 67), v(3, 0, 960, 60), v(1, 1920, 1920, 79)] });
    expect(r.ok).toBe(false);
  });
});

describe('a bar the game cannot write kept as a gap to fill (ft_Y_04.AC33)', () => {
  const chart = compile(twoHands('C2 D2 E2 F2 | G8 | c8 |]', 'C,8 | G,,8 | C,8 |]'), ['RH', 'LH']);
  const rh = chart.tracks.find((t) => t.hand === 'RH')!.id;

  it('ft_Y_04.AC33 a bar of one hand the subset refuses is written as rests and named; the rest of the piece is kept', () => {
    // synthetic: bar 2 of the right hand read as a quintuplet
    const fifth = 1920 / 5;
    const misread = { ...chart, notes: [...chart.notes.filter((n) => !(n.track === rh && n.bar === 1)), ...[0, 1, 2, 3, 4].map((k) => ({ ...chart.notes.find((n) => n.track === rh && n.bar === 1)!, tick: 1920 + k * fifth, dur: fifth }))] };
    expect(chartToAbc(misread).ok).toBe(false);
    const out = chartToAbc(misread, { gaps: true });
    if (!out.ok) throw new Error(out.reason);
    expect(out.gaps).toEqual([{ bar: 2, beat: 1, hand: 'RH', what: 'a tuplet other than a sixteenth, eighth or quarter triplet' }]);
    expect(out.warnings).toContain('bar 2, beat 1 (right hand): a tuplet other than a sixteenth, eighth or quarter triplet: the bar is left as rests to fill');
    expect(out.abc).toContain('V:RH\nC2 D2 E2 F2 | Z | c8 |]');
    expect(out.abc).toContain('V:LH\nC,8 | G,,8 | C,8 |]');
  });

  it('ft_Y_04.AC33 a tie into a gap bar is left out with a warning, never silently', () => {
    const fifth = 1920 / 5;
    const tied = chart.notes.map((n) => (n.track === rh && n.tick === 1440 ? { ...n, tieNext: true as const } : n));
    const quint = [0, 1, 2, 3, 4].map((k) => ({ ...chart.notes.find((n) => n.track === rh && n.bar === 1)!, midi: 65, spelling: { step: 'F' as const, alter: 0, octave: 4 }, tick: 1920 + k * fifth, dur: fifth }));
    const out = chartToAbc({ ...chart, notes: [...tied.filter((n) => !(n.track === rh && n.bar === 1)), ...quint] }, { gaps: true });
    if (!out.ok) throw new Error(out.reason);
    expect(out.gaps.map((g) => g.bar)).toEqual([2]);
    expect(out.warnings).toContain('bar 1, beat 4 (right hand): a tie with no note of the same pitch after it is left out');
  });

  it('ft_Y_04.AC33 a bar longer than the meter is rests in both hands, and the bars after it keep their notes', () => {
    const long = 1920 + 480;
    const shift = (t: number) => (t >= 3840 ? t + 480 : t);
    const misread: Chart = {
      ...chart,
      bars: chart.bars.map((b) => (b.index === 1 ? { ...b, endTick: b.startTick + long } : b.index === 2 ? { ...b, startTick: b.startTick + 480, endTick: b.endTick + 480 } : b)),
      notes: chart.notes.map((n) => ({ ...n, tick: shift(n.tick), ...(n.bar === 1 ? { dur: n.dur + 480 } : {}) })),
    };
    expect(chartToAbc(misread)).toMatchObject({ ok: false, reason: 'bar 2 is longer than a 4/4 bar' });
    const out = chartToAbc(misread, { gaps: true });
    if (!out.ok) throw new Error(out.reason);
    expect(out.gaps.map((g) => [g.bar, g.hand, g.what])).toEqual([[2, 'RH', 'the bar is longer than a 4/4 bar'], [2, 'LH', 'the bar is longer than a 4/4 bar']]);
    expect(out.abc).toContain('V:RH\nC2 D2 E2 F2 | Z | c8 |]');
    expect(out.abc).toContain('V:LH\nC,8 | Z | C,8 |]');
  });
});

describe('runs of five and six and mixed triplets (core_09.AC81)', () => {
  it('core_09.AC81 writes five and six sixteenths in a beat and triplets of a quarter and an eighth, and they compile back the same', () => {
    const out = roundTrip(head() + '(5:4:5C/D/E/F/G/ (6:4:6A/G/F/E/D/C/ (3:2:2E2F (3:2:2GA2 |]');
    expect(out.abc).toContain('(5:4:5C/2 D/2 E/2 F/2 G/2');
    expect(compile(out.abc).tuplets).toEqual(compile(head() + '(5:4:5C/D/E/F/G/ (6:4:6A/G/F/E/D/C/ (3:2:2E2F (3:2:2GA2 |]').tuplets);
  });

  it('core_09.AC81 writes a rest inside a run, and a run of eighths over two beats', () => {
    roundTrip(head() + '(5:4:5C/z/E/F/G/ (5:4:5ABcde c2 |]');
  });

  it('core_09.AC81 reads a MusicXML tuplet from its time modification, mixed lengths too', () => {
    const tm = (a: number, n: number) => `<time-modification><actual-notes>${a}</actual-notes><normal-notes>${n}</normal-notes></time-modification>`;
    const note = (step: string, dur: number, type: string, mod = '') => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${dur}</duration><voice>1</voice><type>${type}</type>${mod}</note>`;
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>A</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>480</divisions><time><beats>2</beats><beat-type>4</beat-type></time></attributes>${
      ['C', 'D', 'E', 'F', 'G'].map((st) => note(st, 96, '16th', tm(5, 4))).join('')}${note('A', 320, 'quarter', tm(3, 2))}${note('B', 160, 'eighth', tm(3, 2))}</measure></part></score-partwise>`;
    const read = musicXmlToChart(xml, 'x');
    if (!read.ok) throw new Error(read.reason);
    expect(read.chart.tuplets).toEqual([
      { track: 'p1s1', voice: 1, startTick: 0, endTick: 384, actual: 5, normal: 4 },
      { track: 'p1s1', voice: 1, startTick: 480, endTick: 800, actual: 3, normal: 2 },
    ]);
    expect(write(read.chart).abc).toContain('(5:4:5C/2 D/2 E/2 F/2 G/2 (3:2:2A2 B');
  });
});

describe('the short and double-dotted lengths of full scores (core_09.AC76)', () => {
  it('core_09.AC76 writes thirty-seconds, a dotted sixteenth, double dots and a sixteenth triplet, and they compile back the same', () => {
    roundTrip(head() + '(3C/D/E/ F/4G/4A/4B/4 c3/4d/4 e/2 f2 g2 z/ |]');
    roundTrip(head() + 'C7 D | E7/2 F/4 G7/4 A/4 B2 z/4 |]');
  });
});
