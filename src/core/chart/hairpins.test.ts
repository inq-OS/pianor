// Covers core_09.AC86 and core_09.AC87: hairpins and sudden accents are read, heard, drawn and written back.
import { describe, expect, it } from 'vitest';
import { chartToAbc } from '../import/toAbc';
import { layoutStaff } from '../layout/staff';
import type { StaffLayoutOptions } from '../layout/staffTypes';
import { parseAbc } from '../piece/abc';
import { compilePiece } from '../piece/compile';
import { playbackNotes } from './playback';
import { unrollRepeats } from './repeats';
import type { Chart } from './schema';
import { sliceChart } from './section';

const meta = (hands: string[]) => JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands, phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const compiled = (abc: string, hands = ['RH']) => {
  const { chart, diagnostics } = compilePiece({ abc, meta: meta(hands) });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const HEAD = 'X:1\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n';
const chartOf = (body: string) => compiled(`${HEAD}${body}\n`);
const bothHands = (rh: string, lh: string) => compiled(`X:1\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nV:RH clef=treble\n${rh}\nV:LH clef=bass\n${lh}\n`, ['RH', 'LH']);
const errorsOf = (body: string) => parseAbc(`${HEAD}${body}\n`).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
const loud = (chart: Chart, track = chart.tracks[0]!.id) => playbackNotes(chart).filter((n) => chart.notes[n.noteIndexes[0]!]!.track === track).map((n) => n.velocity);
const staffOf = (chart: Chart, options: Partial<StaffLayoutOptions> = {}) => layoutStaff(chart, { viewport: { width: 1920, height: 1080 }, ...options });

describe('hairpins (core_09.AC86)', () => {
  it.each(['!<(!C D E F!<)! | G4 |]', '!crescendo(!C D E F!crescendo)! | G4 |]'])('core_09.AC86 reads %s from its first note to where its last one ends', (body) => {
    expect(chartOf(body).directions).toEqual([{ track: 'rh', kind: 'crescendo', startTick: 0, endTick: 1920 }]);
  });

  it('core_09.AC86 refuses a hairpin left open, one inside another, an end with no start and one with no note', () => {
    expect(errorsOf('!<(!C D E F |]')).toEqual([expect.stringContaining('has no end')]);
    expect(errorsOf('!<(!C !>(!D E F!<)! |]')).toEqual([expect.stringContaining('must end before the next')]);
    expect(errorsOf('C D E F!>)! |]')).toEqual([expect.stringContaining('has no start')]);
    expect(errorsOf('!<(!!<)!C D E F |]')).toEqual([expect.stringContaining('needs a note')]);
  });

  it('core_09.AC86 writes hairpins and sudden accents back as ABC that compiles to the same', () => {
    const chart = chartOf('!p!!<(!C D E F!<)! | !f!!>(!c B A2!>)! | !sf!C !sfz!D !fp![EG]2 |]');
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    const again = compiled(written.abc);
    expect(again.directions).toEqual(chart.directions);
    expect(again.notes.map((n) => [n.dynamic, n.sudden])).toEqual(chart.notes.map((n) => [n.dynamic, n.sudden]));
  });

  it('core_09.AC86 a section keeps the part of a hairpin inside it, and a repeat plays it twice', () => {
    const chart = chartOf('|: !<(!C D E F | G A B c!<)! :|');
    expect(sliceChart(chart, 1, 1).directions).toEqual([{ track: 'rh', kind: 'crescendo', startTick: 0, endTick: 1920 }]);
    expect(unrollRepeats(chart).chart.directions?.map((d) => [d.startTick, d.endTick])).toEqual([[0, 3840], [3840, 7680]]);
  });

  it('core_09.AC86 draws it from after its mark to before the next one, open at the loud end, level with both', () => {
    const layout = staffOf(chartOf('!p!!<(!C D E F!<)! !f!G4 |]'.replace('! !f!', '! | !f!')), { barsPerLine: 2 });
    const [pin] = layout.hairpins!, [p, f] = layout.notes.filter((n) => n.dynamic);
    expect(layout.hairpins).toHaveLength(1);
    expect(pin!.open1).toBe(0);
    expect(pin!.open2).toBeGreaterThan(layout.staffSpace / 2);
    expect(pin!.x1).toBeGreaterThan(p!.dynamic!.x);
    expect(pin!.x2).toBeLessThan(f!.dynamic!.x);
    expect([p!.dynamic!.y, f!.dynamic!.y]).toEqual([pin!.y, pin!.y]);
    for (const n of layout.notes) expect(pin!.y - pin!.open2 / 2).toBeGreaterThan(n.y + n.headRy);
  });

  it('core_09.AC86 two hairpins that share a mark stand level, whatever notes lie under each', () => {
    const layout = staffOf(chartOf('!p!!<(!c d e f!<)! | !f!!>(!E C A, G,!>)! | !p!c4 |]'), { barsPerLine: 3 });
    const heights = [...layout.hairpins!.map((h) => h.y), ...layout.notes.flatMap((n) => (n.dynamic ? [n.dynamic.y] : []))];
    expect(heights).toHaveLength(5);
    expect(new Set(heights).size).toBe(1);
  });

  it('core_09.AC86 over a line break goes on as wide as it was, one part on each line', () => {
    const layout = staffOf(chartOf('!>(!C D E F | G A B c!>)! |]'), { barsPerLine: 1 });
    const [one, two] = layout.hairpins!;
    expect([one!.system, two!.system]).toEqual([0, 1]);
    expect(two!.open1).toBeCloseTo(one!.open2);
    expect(one!.open1).toBeGreaterThan(one!.open2);
    expect(two!.open2).toBeCloseTo(0);
  });

  it('core_09.AC86 the right hand\'s stands between the staves, clear of the notes of both hands', () => {
    const layout = staffOf(bothHands('!p!!<(!c d e f!<)! | !f!g4 |]', 'C,4 | E,4 |]'));
    const [pin] = layout.hairpins!, [top, bottom] = layout.systems[0]!.staves;
    expect(pin!.y).toBeGreaterThan(top!.bottomLineY);
    expect(pin!.y).toBeLessThan(bottom!.topLineY);
    for (const n of layout.notes.filter((x) => x.bar === 0)) expect(Math.abs(n.y - pin!.y)).toBeGreaterThan(n.headRy);
  });
});

describe('hairpins and sudden accents heard (core_09.AC87)', () => {
  it('core_09.AC87 grows step by step from one mark to the next', () => {
    const got = loud(chartOf('!p!!<(!C D E F!<)! | !f!G4 |]'));
    expect(got[0]).toBe(48);
    expect(got[4]).toBe(96);
    for (let i = 1; i < 5; i++) expect(got[i]!).toBeGreaterThan(got[i - 1]!);
  });

  it('core_09.AC87 with no mark at its end goes one step and stays there', () => {
    const got = loud(chartOf('!>(!C D E F!>)! | G2 A2 |]'));
    expect(got.slice(4)).toEqual([64, 64]);
  });

  it('core_09.AC87 sf and sfz are loud for one note, in every key of the chord; fp goes on soft, in a section after it too', () => {
    const chart = chartOf('C !sfz![DF] E !sf!F | !fp!G A B c | d4 |]');
    expect(loud(chart)).toEqual([80, 112, 112, 80, 112, 96, 48, 48, 48, 48]);
    expect(loud(sliceChart(chart, 2, 2))).toEqual([48]);
  });

  it('core_09.AC87 the other hand grows with it until it has a mark of its own', () => {
    const chart = bothHands('!p!!<(!c d e f!<)! | !f!g4 |]', 'C, D, E, F, | !p!E,4 |]');
    expect(loud(chart, 'lh').slice(0, 4)).toEqual(loud(chart, 'rh').slice(0, 4));
    expect(loud(chart, 'lh')[4]).toBe(48);
  });

  it('core_09.AC87 a mark inside a hairpin is where it goes, and holds after it', () => {
    expect(loud(chartOf('!p!!<(!C D E !f!F!<)! | G4 | A4 |]'))).toEqual([48, 64, 80, 96, 96, 96]);
  });

  it('core_09.AC87 a hand leaves the other hand\'s hairpin at its own first mark', () => {
    const chart = bothHands('!p!!<(!c d e f!<)! | !f!g4 | a4 |]', 'C, D, !p!E, F, | G,4 | A,4 |]');
    expect(loud(chart, 'lh')).toEqual([48, 60, 48, 48, 48, 48]);
  });

  it('core_09.AC87 a hairpin under one hand goes from and to the marks of the other', () => {
    const chart = bothHands('!p!c d e f | !f!g4 |]', '!<(!C, D, E, F,!<)! | G,4 |]');
    expect(loud(chart, 'lh')).toEqual([48, 60, 72, 84, 96]);
  });

  it('core_09.AC87 a hand leaves the other hand\'s hairpin where its own starts, and goes on from there', () => {
    const chart = bothHands('!p!!<(!c d e f | g a b c!<)! | !f!g4 |]', 'C, D, E, F, | !<(!G, A, B, C!<)! | G,4 |]');
    expect(loud(chart, 'lh')).toEqual([48, 54, 60, 66, 72, 78, 84, 90, 96]);
  });

  it('core_09.AC87 a hand\'s hairpin goes to the nearest mark in force, though its own comes later', () => {
    const chart = bothHands('!p!c d e f | !f!g4 | a4 |]', '!<(!C, D, E, F,!<)! | G,4 | !p!A,4 |]');
    expect(loud(chart, 'lh')).toEqual([48, 60, 72, 84, 96, 48]);
  });

  it('core_09.AC87 a hairpin over a repeat sign rises once on the pass that goes on', () => {
    const { chart } = unrollRepeats(chartOf('|: G4 | !p!!<(!C D E F :| G A B c!<)! | !f!d4 |]'));
    expect(chart.directions?.map((d) => [d.startTick, d.endTick])).toEqual([[1920, 3840], [5760, 9600]]);
    const got = loud(chart);
    expect(Math.max(...got)).toBe(96);
    expect(got.slice(-9)).toEqual([...got.slice(-9)].sort((a, b) => a - b));
  });

  it('core_09.AC87 refuses two loudness marks on one note', () => {
    expect(errorsOf('!sf!!sfz!C D E F |]')).toEqual([expect.stringContaining('one loudness mark')]);
  });
});
