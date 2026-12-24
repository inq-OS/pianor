// Covers core_09.AC93, core_09.AC94: bar repeat signs and rests of many bars are read, drawn, played and written back.
import { describe, expect, it } from 'vitest';
import { passageChart } from '../difficulty';
import { fromChart } from '../editor/fromChart';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { barNumberPlaces, barNumbersToShow } from '../layout/barNumbers';
import { laneDots } from '../layout/beatLane';
import { playheadAt } from '../layout/playhead';
import { layoutStaff } from '../layout/staff';
import type { StaffLayoutOptions } from '../layout/staffTypes';
import { DEFAULT_STAFF_SETTINGS, layoutForSettings, layoutSection, type StaffSettings } from '../layout/staffSettings';
import { compilePiece } from '../piece/compile';
import type { Song } from '../song/schema';
import { songChart } from '../song/songChart';
import { repeatedBars } from './barSigns';
import { unrollRepeats } from './repeats';
import type { Chart } from './schema';
import { sliceChart } from './section';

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

describe('the bar repeat sign (core_09.AC93)', () => {
  it('stands for a bar of one hand that is written out and like the one before; its notes stay to be played', () => {
    const chart = both('C D (E F) | !simile! C D (E F) | !simile! C D (E F) | G4 |]', 'C,4 | D,4 | E,4 | C,4 |]');
    expect(chart.barRepeats).toEqual([{ track: 'rh', bar: 1 }, { track: 'rh', bar: 2 }]);
    expect(chart.notes.filter((n) => n.track === 'rh')).toHaveLength(13);
    const layout = staffOf(chart), sign = layout.barRepeats![0]!, bar = layout.bars[1]!;
    expect(layout.barRepeats).toHaveLength(2);
    expect([sign.staff, sign.bar, sign.x]).toEqual([0, 1, bar.x + bar.width / 2]);
    expect(sign.notes.map((i) => chart.notes[i]!.midi)).toEqual([60, 62, 64, 65]);
    expect(layout.notes).toHaveLength(chart.notes.length);
    expect(staffOf(chart, { trackId: 'lh' }).barRepeats).toBeUndefined();
  });

  it.each([
    ['other notes', 'C4 | !simile! D4 |]', 'must hold the same notes'],
    ['the first bar', '!simile! C4 | C4 |]', 'needs a bar before it'],
    ['a bar of rests', 'Z | !simile! Z | C4 |]', 'needs notes to repeat'],
    ['the middle of a bar', 'C4 | C2 !simile! C2 |]', 'right after the bar line'],
    ['a tie into it', 'C4- | !simile! C4 |]', 'a tie cannot go'],
    ['a slur into it', 'C2 (D2 | !simile! C2) D2 |]', 'must hold the same notes'],
    ['a loudness mark', 'C4 | !simile! !p!C4 |]', 'a loudness mark cannot stand'],
    ['the start of a repeat', 'C4 |: !simile! C4 :|', 'cannot stand where a repeat'],
    ['a new key', 'F4 |\nK:G\n!simile! =F4 |]', 'where the key or the meter changes'],
    ['other fingers', '!1!C4 | !simile! !2!C4 |]', 'other finger numbers'],
    ['a second ending', '|: D4 |1 C4 :|2 !simile! C4 |]', 'cannot stand where a repeat'],
  ])('cannot stand for %s', (_, body, message) => {
    expect(errorsOf(body)).toContain(message);
  });

  it('is drawn written out when the chart was changed under it', () => {
    const chart = chartOf('C D E F | !simile! C D E F |]');
    const changed: Chart = { ...chart, notes: chart.notes.map((n, i) => (i === 5 ? { ...n, midi: 64, spelling: { step: 'E', alter: 0, octave: 4 } } : n)) };
    expect([repeatedBars(chart).length, repeatedBars(changed).length, staffOf(changed).barRepeats]).toEqual([1, 0, undefined]);
  });

  it('stays when a quest keeps the notes of a bar in another order', () => {
    const chart = chartOf('C D E F | !simile! C D E F |]');
    expect(repeatedBars({ ...chart, notes: [chart.notes[2]!, ...chart.notes.filter((_, i) => i !== 2)] })).toHaveLength(1);
  });

  it('goes with its bar into a section and a song, never as the first bar of a section', () => {
    const chart = chartOf('G4 | C4 | !simile! C4 | !simile! C4 |]');
    expect(sliceChart(chart, 1, 3).barRepeats).toEqual([{ track: 'rh', bar: 1 }, { track: 'rh', bar: 2 }]);
    expect(sliceChart(chart, 2, 3).barRepeats).toEqual([{ track: 'rh', bar: 1 }]);
    expect(sliceChart(chart, 3, 3).barRepeats).toBeUndefined();
    const song = { id: 's', title: 'S', contentVersion: 1, nodes: [0, 1].map((i) => ({ kind: 'piece', id: `p${i}`, piece: 'x' })) } as unknown as Song;
    expect(songChart(song, () => chart)!.chart.barRepeats!.map((r) => r.bar)).toEqual([2, 3, 6, 7]);
    expect(passageChart(chart, [{ first: 0, last: 1 }]).barRepeats).toBeUndefined();
    const played = unrollRepeats(chartOf('|: C4 | !simile! C4 :|')).chart;
    expect([played.notes.length, 'barRepeats' in played]).toEqual([4, false]);
  });

  it('comes back when the chart is written as ABC, and the piece maker says that it writes the bar out', () => {
    const chart = both('C D E F | !simile! C D E F |]', 'C,4 | !simile! C,4 |]');
    expect(rewritten(chart).chart.barRepeats).toEqual(chart.barRepeats);
    const piece = fromChart(chart);
    expect(piece.ok && piece.warnings.join()).toContain('bar repeat signs');
  });
});

describe('a rest of many bars (core_09.AC94)', () => {
  it('is drawn as one rest with its number where every hand rests, in the room of one bar', () => {
    const chart = both('C4 | Z4 | E4 |]', 'C,4 | Z4 | E,4 |]');
    expect(chart.restRuns).toEqual([{ startBar: 1, endBar: 4 }]);
    expect(chart.bars).toHaveLength(6);
    const layout = staffOf(chart, { barsPerLine: 3 }), S = layout.staffSpace;
    expect(layout.rests).toEqual([]);
    expect(layout.restRuns!.map((r) => [r.staff, r.count, r.number !== undefined])).toEqual([[0, 4, true], [1, 4, false]]);
    expect(layout.barlines.filter((b) => b.kind !== 'start')).toHaveLength(3);
    const width = (i: number) => layout.bars[i]!.width;
    expect(width(1) + width(2) + width(3) + width(4)).toBeCloseTo(width(0));
    const [run] = layout.restRuns!;
    expect(run!.x1).toBeGreaterThan(layout.bars[1]!.x + S);
    expect(run!.x2).toBeLessThan(layout.bars[5]!.x - S);
    const beats = laneDots(layout, chart, 'above').filter((d) => d.tick >= 1920 && d.tick < 5 * 1920);
    expect(beats).toHaveLength(16);
  });

  it('counts as one bar of its line, so it never goes on to the next; lines that hold the same bars write it out', () => {
    const chart = chartOf('C4 | D4 | E4 | Z4 | E4 | F4 |]'), layout = staffOf(chart, { barsPerLine: 4 });
    expect(layout.restRuns!.map((r) => [r.system, r.firstBar, r.count])).toEqual([[0, 3, 4]]);
    expect(layout.systems.map((s) => [s.firstBar, s.barCount])).toEqual([[0, 7], [7, 2]]);
    expect(layout.bars.map((b) => b.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const aligned = staffOf(chart, { barsPerLine: 4, aligned: true });
    expect([aligned.restRuns, aligned.rests.length]).toEqual([undefined, 4]);
    for (const s of layout.systems) expect(layout.barlines.some((b) => b.system === s.index && Math.abs(b.x - s.right) < 0.01)).toBe(true);
  });

  it('is written out when a hand plays, or a key, a repeat or a sign of the road stands inside it', () => {
    expect(both('C4 | Z2 | E4 |]', 'C,4 | D,4 | Z | E,4 |]').restRuns).toBeUndefined();
    expect(staffOf(chartOf('C4 | Z2 | E4 |]')).restRuns).toHaveLength(1);
    const chart = chartOf('C4 | Z4 | E4 |]');
    expect(staffOf({ ...chart, repeats: [{ startBar: 2, endBar: 5 }] }).restRuns).toBeUndefined();
    expect(staffOf({ ...chart, keyMap: [...chart.keyMap, { tick: 2 * 1920, fifths: 1, mode: 'major' }] }).restRuns).toBeUndefined();
    expect(staffOf(chart, {}).rests).toEqual([]);
  });

  it('keeps the time running forward over it, with a key, a meter or a clef at its sides, and clear of them', () => {
    for (const body of ['C4 | D4 |\nK:Eb\nZ8 | E4 | F4 |]', 'C4 | D4 |\nM:3/4\nZ8 | E3 | F3 |]', 'C4 | D4 | Z4 | [K:clef=bass]E,4 | F,4 |]', 'C4 | Z12 | E4 |]', 'C4 | D4 |\nM:3/4\nK:Eb\nZ8 | [K:clef=bass]E,3 | F,3 |]']) {
      const chart = chartOf(body), layout = staffOf(chart, { barsPerLine: 4 }), run = layout.restRuns![0]!;
      const right = layout.barlines.find((b) => b.system === 0 && b.x > run.x2)!.x;
      let before = -1;
      for (let tick = 0; tick < chart.bars.at(-1)!.endTick; tick += 120) {
        const { system, x } = playheadAt(layout, chart, tick);
        if (system !== 0) break;
        expect(x, `${body} at ${tick}`).toBeGreaterThanOrEqual(before);
        before = x;
      }
      const dots = laneDots(layout, chart, 'above').filter((d) => d.tick >= chart.bars[run.firstBar]!.startTick && d.tick < chart.bars[run.firstBar + run.count]!.startTick).sort((a, b) => a.tick - b.tick);
      dots.forEach((d, i) => { if (i > 0) expect(d.x, `${body} dot ${d.tick}`).toBeGreaterThan(dots[i - 1]!.x); });
      expect([dots[0]!.x > run.x1 - 1.3 * layout.staffSpace, dots.at(-1)!.x < right], body).toEqual([true, true]);
      for (const clef of layout.clefChanges ?? []) expect(clef.x).toBeGreaterThan(run.x2);
    }
  });

  it('is written out around a clef that changes inside it, and prints the bar number of its first bar alone', () => {
    const chart = chartOf('C4 | Z8 | E4 |]');
    expect(staffOf({ ...chart, clefChanges: [{ track: 'rh', tick: 3 * 1920, clef: 'bass' }] }).restRuns).toBeUndefined();
    expect(barNumberPlaces(staffOf(chart), barNumbersToShow('every', 10)).map((n) => n.number)).toEqual([1, 2, 10]);
  });

  it('leaves a section the bars per line of the whole piece', () => {
    const chart = chartOf('C4 | Z4 | E4 | F4 | G4 | A4 |]'), options = { viewport: { width: 1920, height: 1080 } }, settings: StaffSettings = { ...DEFAULT_STAFF_SETTINGS, barsPerLine: 2 };
    const part = layoutSection(sliceChart(chart, 5, 8), layoutForSettings(chart, options, settings), options, settings);
    expect(part.systems.map((s) => s.barCount)).toEqual([2, 2]);
  });

  it('is cut to its bars in a section, and comes back when the chart is written as ABC', () => {
    const chart = chartOf('C4 | Z4 | E4 |]');
    expect(sliceChart(chart, 0, 2).restRuns).toEqual([{ startBar: 1, endBar: 2 }]);
    expect(sliceChart(chart, 0, 1).restRuns).toBeUndefined();
    const again = rewritten(chart);
    expect(again.abc).toContain('Z4');
    expect([again.chart.restRuns, again.chart.bars, again.chart.rests]).toEqual([chart.restRuns, chart.bars, chart.rests]);
    const signed = rewritten(chartOf('C4 | Z2 !fine! | E4 !D.C.alfine! |]')).chart;
    expect([signed.bars.length, signed.roadMap]).toEqual([4, [{ sign: 'fine', bar: 2 }, { sign: 'D.C. al Fine', bar: 3 }]]);
  });
});

describe('the bar signs in a MusicXML score (core_09.AC93, AC94)', () => {
  const note = (step: string) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>half</type></note>`;
  const rest = '<note><rest measure="yes"/><duration>4</duration><voice>1</voice></note>';
  const style = (inner: string) => `<attributes><measure-style>${inner}</measure-style></attributes>`;
  const read = (...bars: string[]) => {
    const measures = bars.map((bar, i) => `<measure number="${i + 1}">${i === 0 ? '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign></clef></attributes>' : ''}${bar}</measure>`).join('');
    const result = musicXmlToChart(`<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measures}</part></score-partwise>`, 'x');
    if (!result.ok) throw new Error(result.reason);
    return result;
  };
  const start = style('<measure-repeat type="start">1</measure-repeat>'), stop = style('<measure-repeat type="stop"/>');

  it('fills a bar under the sign with the notes before it, and keeps the sign over a bar that has them', () => {
    for (const under of ['', rest, note('C') + note('D')]) {
      const { chart, warnings } = read(note('C') + note('D'), start + under, under, stop + note('E') + note('F'));
      expect(chart.barRepeats?.map((r) => r.bar), under).toEqual([1, 2]);
      expect(chart.notes.map((n) => n.spelling.step).join('')).toBe('CDCDCDEF');
      expect(chart.rests).toEqual([]);
      expect(warnings.join()).not.toContain('repeat sign');
    }
  });

  it('writes out the bars of a sign for two bars', () => {
    const { chart, warnings } = read(note('C') + note('D'), note('E') + note('F'), style('<measure-repeat type="start">2</measure-repeat>'), '', stop + note('G') + note('G'));
    expect(chart.notes.map((n) => n.spelling.step).join('')).toBe('CDEFCDEFGG');
    expect(chart.barRepeats).toBeUndefined();
    expect(warnings).toContain('bars printed as a repeat sign written out (2)');
  });

  it('reads a rest of many bars', () => {
    expect(read(note('C') + note('D'), style('<multiple-rest>3</multiple-rest>') + rest, rest, rest, note('E') + note('F')).chart.restRuns).toEqual([{ startBar: 1, endBar: 3 }]);
  });
});
