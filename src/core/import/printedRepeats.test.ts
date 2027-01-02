// Covers ft_1_59.AC7: a book number's printed repeats, where it enters the game.
import { describe, expect, it } from 'vitest';
import { parseChart, printedNumbers, unrollRepeats } from '../chart';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { withPrintedFine, withPrintedRepeats, type PrintedRepeats } from './printedRepeats';

const chart = (abc: string) => chartFromAbc(abc, { length: '1/4' });
const done = (r: PrintedRepeats) => {
  if (!r.ok) throw new Error(r.reason);
  expect(parseChart(r.chart).ok).toBe(true);
  return r;
};
const heard = (r: PrintedRepeats) => unrollRepeats(done(r).chart).chart.notes.map((n) => n.spelling.step).join('');
const reason = (r: PrintedRepeats) => (r.ok ? 'taken' : r.reason);

describe('the printed repeats of a book number (ft_1_59 rule 2)', () => {
  it('ft_1_59.AC7 puts the repeat signs back at the bar lines, so the page is as printed and the bars are played twice', () => {
    const r = done(withPrintedRepeats(chart('C4 | D4 | E4 | F4 |'), '1-2,3-4'));
    expect(r.chart.repeats).toEqual([{ startBar: 0, endBar: 1 }, { startBar: 2, endBar: 3 }]);
    expect(r.chart.bars).toHaveLength(4);
    expect(heard(r)).toBe('CDCDEFEF');
  });

  it('ft_1_59.AC7 counts bars as the print does, from 1 after a pick-up', () => {
    const r = done(withPrintedRepeats(chart('G | C4 | D4 | E3 |'), '1-2'));
    expect(r.chart.repeats).toEqual([{ startBar: 1, endBar: 2 }]);
  });

  it('ft_1_59.AC7 reads a second ending, the first being as many bars before the sign', () => {
    expect(heard(withPrintedRepeats(chart('C4 | D4 | E4 | F4 |'), '1-2|3'))).toBe('CDCEF');
    expect(heard(withPrintedRepeats(chart('C4 | D4 | E4 | F4 | G4 |'), '1-3|4-5'))).toBe('CDECFG');
  });

  it('ft_1_59.AC7 reads endings that are not as long as each other when both are written out', () => {
    const r = done(withPrintedRepeats(chart('G | C4 | D4 | E4 | F4 | A4 | B3 |'), '1-2|3-4|5'));
    expect(r.chart.repeats).toEqual([{ startBar: 1, endBar: 4, endings: { first: { startBar: 3, endBar: 4 }, second: { startBar: 5, endBar: 5 } } }]);
    expect(heard(r)).toBe('GCDEFCDAB');
    expect(reason(withPrintedRepeats(chart('C4 | D4 | E4 | F4 |'), '1-1|3|4'))).toContain('right after');
  });

  it('ft_1_59.AC7 starts the only repeat inside its bar where the last bar lacks the pick-up', () => {
    expect(heard(withPrintedRepeats(chart('G | C4 | D3 A | E4 | F3 |'), '2-4'))).toBe('GCDAEFAEF');
    expect(heard(withPrintedRepeats(chart('C4 | D4 | E4 | F4 |'), '3-4'))).toBe('CDEFEF');
  });

  it('ft_1_59.AC7 cuts a bar in two where the repeat signs stand inside it, and plays both parts twice', () => {
    // a beat before the first bar, and before the second half: the signs stand after the third beat of bars 2 and 4
    const r = done(withPrintedRepeats(chart('G | C4 | D3 A | E4 | F3 |'), '0-2,2-4'));
    expect(r.chart.repeats).toEqual([{ startBar: 0, endBar: 2 }, { startBar: 3, endBar: 5 }]);
    expect(printedNumbers(r.chart)).toEqual([0, 1, 2, 2, 3, 4]);
    expect(heard(r)).toBe('GCDGCDAEFAEF');
    expect(r.chart.bars.map((b) => (b.endTick - b.startTick) / 480)).toEqual([1, 4, 3, 1, 4, 3]);
    expect(r.chart.notes.every((n) => n.tick >= r.chart.bars[n.bar]!.startTick && n.tick < r.chart.bars[n.bar]!.endTick)).toBe(true);
  });

  it('ft_1_59.AC7 puts the signs where the bar of a number is already cut at them, a pick-up on each side of it', () => {
    const whole = chart('G | C4 | D3 A | E4 | F3 |'), at = whole.bars[2]!.endTick - 480;
    const bars = whole.bars.flatMap((b, i) => (i === 2 ? [{ ...b, endTick: at }, { ...b, startTick: at }] : [b])).map((b, index) => ({ ...b, index }));
    const notes = whole.notes.map((n) => ({ ...n, bar: n.tick >= at ? n.bar + 1 : n.bar }));
    const cut = done(withPrintedRepeats({ ...whole, bars, notes }, '0-2,2-4'));
    expect(heard(cut)).toBe('GCDGCDAEFAEF');
    expect(cut.chart.bars.map((b) => (b.endTick - b.startTick) / 480)).toEqual([1, 4, 3, 1, 4, 3]);
  });

  it('ft_1_59.AC7 reads endings that are the first half of their bar, before the pick-up of the next part', () => {
    // 2/4 after a beat's pick-up: bar 2 is the first ending, a beat long, bar 3 the second, cut before the next part's pick-up
    const base = chart('C4 | D4 | E4 | F4 | G4 | A4 | B4 |');
    const length = [1, 2, 1, 1, 1, 2, 1], notes = ['C', 'DD', 'E', 'F', 'G', 'AA', 'B'];
    let at = 0;
    const bars = length.map((beats, index) => ({ index, startTick: at, endTick: (at += beats * 480) }));
    const cut = { ...base, meterMap: [{ tick: 0, num: 2, den: 4 }], bars, notes: notes.map((name, i) => ({ ...base.notes[i]!, tick: bars[i]!.startTick, dur: length[i]! * 480, bar: i, spelling: { step: name[0] as 'C', alter: 0, octave: 4 }, midi: 60 + [0, 2, 4, 5, 7, 9, 11][i]! })) };
    const r = done(withPrintedRepeats(cut, '0-2|3,3-5'));
    expect(r.chart.repeats).toEqual([{ startBar: 0, endBar: 2, endings: { first: { startBar: 2, endBar: 2 }, second: { startBar: 3, endBar: 3 } } }, { startBar: 4, endBar: 6 }]);
    expect(heard(r)).toBe('CDECDFGABGAB');
    // no bar is left for a second ending
    expect(reason(withPrintedRepeats(cut, '3-5|6'))).toContain('does not fit');
  });

  it('ft_1_59.AC7 cuts a rest that lies over a sign inside a bar, and refuses a note that does', () => {
    const rest = withPrintedRepeats(chart('G | C4 | D2 z2 | E4 | F3 |'), '0-2,2-4');
    expect(heard(rest)).toBe('GCDGCDEFEF');
    expect(reason(withPrintedRepeats(chart('G | C4 | D2 E2 | E4 | F3 |'), '0-2,2-4'))).toMatch(/a note sounds over the repeat sign inside bar 2/);
  });

  it('ft_1_59.AC7 refuses repeats that do not fit the number, with the reason, never guessing', () => {
    const four = chart('C4 | D4 | E4 | F4 |');
    expect(reason(withPrintedRepeats(four, '1-8'))).toMatch(/"1-8".*4 bars/);
    expect(reason(withPrintedRepeats(four, '3-2'))).toMatch(/"3-2"/);
    expect(reason(withPrintedRepeats(four, '1-3,2-4'))).toMatch(/overlap/);
    expect(reason(withPrintedRepeats(chart('C4 | D4 | E4 | F4 | G4 |'), '1-3|4-2|3'))).toMatch(/ends before it starts/);
    expect(reason(withPrintedRepeats(four, '3-1|2-5|6'))).toMatch(/ends before it starts/);
    expect(reason(withPrintedRepeats(four, 'twice'))).toMatch(/"twice"/);
    expect(reason(withPrintedRepeats(four, '1-2|4'))).toMatch(/right after/);
    expect(reason(withPrintedRepeats(four, '1-1|2'))).toMatch(/first ending/);
    expect(reason(withPrintedRepeats(four, '0-2'))).toMatch(/no pick-up/);
  });

  it('ft_1_59.AC7 plays a D.C. al Fine: the repeats, the rest, then from the start to the Fine with no repeat', () => {
    const repeated = done(withPrintedRepeats(chart('C4 | D4 | E4 | F4 |'), '1-2'));
    const r = done(withPrintedFine(repeated.chart, 2));
    expect(r.chart.roadMap).toEqual([{ sign: 'fine', bar: 1 }, { sign: 'D.C. al Fine', bar: 3 }]);
    expect(r.chart.bars).toHaveLength(4);
    expect(heard(r)).toBe('CDCDEFCD');
  });

  it('ft_1_59.AC7 refuses a Fine that does not fit the number, with the reason', () => {
    const four = chart('C4 | D4 | E4 | F4 |');
    expect(reason(withPrintedFine(four, 9))).toMatch(/bar 9/);
    expect(reason(withPrintedFine(four, 0))).toMatch(/bar 0/);
    expect(reason(withPrintedFine(four, 4))).toMatch(/bar 4/);
    expect(reason(withPrintedFine(chart('G | C4 | D4 | E3 |'), 1))).toMatch(/a note sounds over/);
    expect(reason(withPrintedRepeats(chart('G | C4 | D3 A | E4 | F3 |'), '0-2,2-4', 4))).toMatch(/Fine at bar 4/);
  });

  it('core_09.AC115 plays a D.C. al Fine after a pick-up: the Fine stands inside its bar, before the next part\'s pick-up', () => {
    const r = done(withPrintedFine(done(withPrintedRepeats(chart('G | C4 | D3 A | E4 | F3 |'), '3-3')).chart, 2));
    expect(r.chart.roadMap).toEqual([{ sign: 'fine', bar: 2, upbeat: 480 }, { sign: 'D.C. al Fine', bar: 4 }]);
    expect(heard(r)).toBe('GCDAEEFGCD');
  });

  it('core_09.AC116 plays a minuet and trio whose repeat signs stand inside bars, and the minuet once more', () => {
    const r = done(withPrintedRepeats(chart('G | C4 | D3 A | E4 | F3 |'), '0-2,2-4', 2));
    expect(r.chart.roadMap).toEqual([{ sign: 'fine', bar: 2 }, { sign: 'D.C. al Fine', bar: 5 }]);
    expect(heard(r)).toBe('GCDGCDAEFAEFGCD');
    expect(r.chart.bars.map((b) => (b.endTick - b.startTick) / 480)).toEqual([1, 4, 3, 1, 4, 3]);
  });

  it('ft_1_59.AC7 plays a D.S. al Fine: from the end back to the sign after the pick-up, and on to the Fine', () => {
    const whole = chart('G | C4 | D3 A | E4 | F3 |'), bars = whole.bars.map((b, i) => (i === 4 ? { ...b, endTick: b.endTick + 480 } : b));
    const r = done(withPrintedFine({ ...whole, bars }, 2, 1));
    expect(r.chart.roadMap).toEqual([{ sign: 'segno', bar: 1 }, { sign: 'fine', bar: 2, upbeat: 480 }, { sign: 'D.S. al Fine', bar: 4 }]);
    expect(heard(r)).toBe('GCDAEFCD');
  });

  it('ft_1_59.AC7 plays a D.S. al Fine back to a sign inside a bar, where the first part takes up its pick-up after the introduction', () => {
    const whole = chart('C4 | D3 G | E4 | F3 A | B4 | c4 |'), cuts = [1, 3];
    const bars = whole.bars.flatMap((b, i) => (cuts.includes(i) ? [{ ...b, endTick: b.endTick - 480 }, { ...b, startTick: b.endTick - 480 }] : [b])).map((b, index) => ({ ...b, index }));
    const cut = { ...whole, bars: bars.map((b, i) => (i === 7 ? { ...b, endTick: b.endTick - 480 } : b)), notes: whole.notes.map((n) => ({ ...n, bar: bars.findIndex((b) => n.tick >= b.startTick && n.tick < b.endTick), dur: Math.min(n.dur, 1440) })) };
    const r = done(withPrintedFine(cut, 4, 2));
    expect(r.chart.roadMap).toEqual([{ sign: 'segno', bar: 2 }, { sign: 'fine', bar: 4 }, { sign: 'D.S. al Fine', bar: 7 }]);
    expect(heard(r)).toBe('CDGEFABCGEF');
  });

  it('ft_1_59.AC7 refuses a sign that stands after the Fine or in no bar, with the reason', () => {
    const four = chart('C4 | D4 | E4 | F4 |');
    expect(reason(withPrintedFine(four, 2, 3))).toMatch(/segno at bar 3/);
    expect(reason(withPrintedFine(four, 2, 9))).toMatch(/segno at bar 9/);
  });

  it('core_09.AC116 repeats the parts after a first one that is played once, from inside its last bar', () => {
    const r = done(withPrintedRepeats(chart('G | C4 | D3 A | E4 | F3 B | c4 | d3 |'), '2-4,4-6', 2));
    expect(heard(r)).toBe('GCDAEFAEFBCDBCDGCD');
  });
});
