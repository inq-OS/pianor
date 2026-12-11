// A meter change inside a piece (core_09.AC78): an M: line in the music, at a bar line, written by every hand.
import { describe, expect, it } from 'vitest';
import { parseAbc } from './abc';
import { compilePiece } from './compile';

const HEADER = 'X:1\nT:Meters\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n';
const META = (hands: string[]) => JSON.stringify({ id: 'meters', title: 'Meters', level: 5, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'hand' } });

const errors = (body: string) => parseAbc(HEADER + body).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
const compile = (body: string, hands = ['RH']) => {
  const out = compilePiece({ abc: HEADER + body, meta: META(hands) });
  expect(out.diagnostics.filter((d) => d.severity === 'error'), JSON.stringify(out.diagnostics)).toEqual([]);
  return out.chart!;
};

describe('a meter change inside a piece (core_09.AC78)', () => {
  it('core_09.AC78 an M: line at a bar line changes the bar length from that bar on', () => {
    const chart = compile('c d e f |\nM:3/4\ng a b | c\'3 |\nM:4/4\nc4 |]');
    expect(chart.meterMap).toEqual([{ tick: 0, num: 4, den: 4 }, { tick: 1920, num: 3, den: 4 }, { tick: 4800, num: 4, den: 4 }]);
    expect(chart.bars.map((b) => [b.startTick, b.endTick])).toEqual([[0, 1920], [1920, 3360], [3360, 4800], [4800, 6720]]);
    expect(chart.notes.map((n) => n.bar)).toEqual([0, 0, 0, 0, 1, 1, 1, 2, 3]);
  });

  it('core_09.AC78 a bar is measured against the meter it is in', () => {
    expect(errors('c4 |\nM:3/4\nc4 |]')).toEqual([expect.stringMatching(/runs past the end of bar 2/)]);
    expect(errors('c4 |\nM:3/4\nc2 | c3 |]')).toEqual([expect.stringMatching(/bar 2 has 2 beats but 3\/4 needs 3/)]);
  });

  it('core_09.AC78 a whole-bar rest fills the bar of the meter it is in', () => {
    const chart = compile('c4 |\nM:2/4\nZ | c2 |]');
    expect(chart.rests).toEqual([expect.objectContaining({ tick: 1920, dur: 960 })]);
  });

  it('core_09.AC78 every hand writes the change at the same bar', () => {
    const two = (lh: string) => `V:RH clef=treble\nc4 |\nM:3/4\nB3 |]\nV:LH clef=bass\n${lh}\n`;
    const chart = compile(two('C,4 |\nM:3/4\nG,,3 |]'), ['RH', 'LH']);
    expect(chart.meterMap.map((m) => m.num)).toEqual([4, 3]);
    expect(errors(two('C,4 | G,,4 |]'))).toEqual([expect.stringMatching(/every voice changes meter at the same bar: voice LH has no M:3\/4 at bar 2/)]);
  });

  it('core_09.AC78 refuses a change inside a bar, before the music, with no music after it, or an unknown meter', () => {
    expect(errors('c d\nM:3/4\ne f |]')).toEqual([expect.stringMatching(/meter change must stand at a bar line/)]);
    expect(errors('M:3/4\nc3 |]')[0]).toMatch(/the first meter goes in the header/);
    expect(errors('c4 |]\nM:3/4\n')).toEqual([expect.stringMatching(/needs music after it/)]);
    expect(errors('c4 |\nM:5/4\nc4 c |]')[0]).toMatch(/meter "5\/4" is not supported/);
  });

  it('core_09.AC78 a change to the meter already in force adds nothing', () => {
    expect(compile('c4 |\nM:4/4\nc4 |\nM:C\nc4 |]').meterMap).toHaveLength(1);
  });

  it('core_09.AC78 with a pick-up the last bar completes it in the last bar\'s meter', () => {
    const chart = compile('c |\nM:3/4\nc3 | c2 |]');
    expect(chart.bars.map((b) => b.endTick - b.startTick)).toEqual([480, 1440, 960]);
    expect(errors('c |\nM:3/4\nc3 | c3 |]')).toEqual([expect.stringMatching(/last bar needs 2 beats/), expect.stringMatching(/bar 1 has 1 beat/)]);
  });

  it('core_09.AC78 a meter change goes with a key change and with repeats at the same bar line', () => {
    const chart = compile('c4 |\nM:3/4\nK:G\n|: f3 :|\nM:2/4\nc2 |]');
    expect(chart.meterMap.map((m) => [m.tick, m.num])).toEqual([[0, 4], [1920, 3], [3360, 2]]);
    expect(chart.keyMap.map((k) => [k.tick, k.fifths])).toEqual([[0, 0], [1920, 1]]);
    expect(chart.repeats).toEqual([expect.objectContaining({ startBar: 1, endBar: 1 })]);
    expect(chart.bars.map((b) => b.endTick - b.startTick)).toEqual([1920, 1440, 960]);
  });

  it('core_09.AC78 a triplet starts on a beat of its own bar', () => {
    expect(compile('c4 |\nM:6/8\n(3c/2d/2e/2 z2 |]').tuplets).toHaveLength(1);
    expect(errors('c4 |\nM:6/8\nz/2 (3c/2d/2e/2 z3/2 |]')).toEqual([expect.stringMatching(/triplet must start on a beat/)]);
  });
});
