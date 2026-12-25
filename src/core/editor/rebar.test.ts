// Covers ft_1_02d.AC56: the time of a written piece changes, its notes re-barred.
import { describe, expect, it } from 'vitest';
import { emptyPiece, pieceProblem, tickOf, LENGTH_TICKS, type EditorNote, type EditorPiece } from './model';
import { rebar } from './rebar';

const q = (bar: number, start: number, step: EditorNote['step'], length: EditorNote['length'] = 'quarter', octave = 4): EditorNote => ({ hand: 'RH', bar, start, length, step, octave, alter: 0 });
const piece = (beats: 2 | 3 | 4, bars: number, notes: EditorNote[]): EditorPiece => ({ ...emptyPiece({ title: 'Re-bar', hands: 'both', beats, bars }), notes });

/** Each note's absolute onset, pitch and length, tied chains joined into one sounding note. */
function sounding(p: EditorPiece): string[] {
  const out: string[] = [];
  const sorted = [...p.notes].sort((a, b) => tickOf(p, a.bar, a.start) - tickOf(p, b.bar, b.start));
  const open = new Map<string, { at: number; ticks: number }>();
  for (const n of sorted) {
    const key = `${n.hand}${n.step}${n.octave}${n.alter}`;
    const at = tickOf(p, n.bar, n.start);
    const held = open.get(key);
    const chain = held && held.at + held.ticks === at ? held : { at, ticks: 0 };
    chain.ticks += LENGTH_TICKS[n.length];
    if (n.tieNext) open.set(key, chain);
    else {
      open.delete(key);
      out.push(`${chain.at}:${key}:${chain.ticks}`);
    }
  }
  return out.sort();
}

describe('changing the time of a written piece (ft_1_02d.AC56)', () => {
  it('ft_1_02d.AC56 4/4 quarters become 3/4 bars with every note where it sounds and nothing split', () => {
    const notes = ['C', 'D', 'E', 'F', 'G', 'A'].map((s, i) => q(Math.floor(i / 4), (i % 4) * 480, s as EditorNote['step']));
    const before = piece(4, 4, notes);
    const result = rebar(before, { beats: 3 });
    expect(result.piece.beats).toBe(3);
    expect(result.report).toEqual({ notes: 6, kept: 6, split: 0, lost: 0 });
    expect(result.piece.notes.map((n) => `${n.bar}:${n.start}:${n.step}`)).toEqual(['0:0:C', '0:480:D', '0:960:E', '1:0:F', '1:480:G', '1:960:A']);
    expect(pieceProblem(result.piece)).toBeNull();
    expect(sounding(result.piece)).toEqual(sounding(before));
  });

  it('ft_1_02d.AC56 a note across a new bar line is split and tied, and still sounds as long', () => {
    // a half note on beat 3 of 4/4 crosses the 3/4 bar line after one beat
    const before = piece(4, 4, [q(0, 0, 'C', 'half'), q(0, 960, 'E', 'half')]);
    const result = rebar(before, { beats: 3 });
    expect(result.report).toEqual({ notes: 2, kept: 1, split: 1, lost: 0 });
    const e = result.piece.notes.filter((n) => n.step === 'E');
    expect(e.map((n) => `${n.bar}:${n.start}:${n.length}:${!!n.tieNext}`)).toEqual(['0:960:quarter:true', '1:0:quarter:false']);
    expect(pieceProblem(result.piece)).toBeNull();
    expect(sounding(result.piece)).toEqual(sounding(before));
  });

  it('ft_1_02d.AC56 a whole note in 2/4 is split, a chord splits as one, and the finger, dynamic and tie end stay', () => {
    const c: EditorNote = { ...q(0, 0, 'C', 'whole'), finger: 1, dynamic: 'p' };
    const g: EditorNote = { ...q(0, 0, 'G', 'whole'), finger: 5 };
    const before = piece(4, 4, [c, g, { ...q(1, 0, 'C', 'whole'), tieNext: true }, q(2, 0, 'C', 'whole')]);
    const result = rebar(before, { beats: 2 });
    expect(result.report).toEqual({ notes: 4, kept: 0, split: 4, lost: 0 });
    const first = result.piece.notes.filter((n) => n.bar === 0);
    expect(first.map((n) => `${n.step}:${n.length}:${n.finger}:${!!n.tieNext}`).sort()).toEqual(['C:half:1:true', 'G:half:5:true']);
    expect(result.piece.notes.filter((n) => n.bar === 1).every((n) => n.finger === undefined && n.dynamic === undefined)).toBe(true);
    expect(pieceProblem(result.piece)).toBeNull();
    expect(sounding(result.piece)).toEqual(sounding(before));
  });

  it('ft_1_02d.AC56 what goes past the longest piece is lost and counted', () => {
    const notes = Array.from({ length: 32 }, (_, bar) => q(bar, 0, 'C', 'whole'));
    const result = rebar(piece(4, 32, notes), { beats: 2 });
    expect(result.piece.bars).toBe(32);
    expect(result.report).toEqual({ notes: 32, kept: 0, split: 16, lost: 16 });
    expect(pieceProblem(result.piece)).toBeNull();
  });

  it('ft_1_02d.AC56 a note cut at the last bar keeps no tie into the lost note', () => {
    // in 3/4 the 32 bars end on beat 96: the tied half note on beat 95 is cut there and its tie's note is lost
    const before = piece(4, 32, [{ ...q(23, 1440, 'C', 'half'), tieNext: true }, q(24, 0, 'C', 'half')]);
    const result = rebar(before, { beats: 3 });
    expect(result.report).toEqual({ notes: 2, kept: 0, split: 1, lost: 1 });
    expect(result.piece.notes.map((n) => `${n.bar}:${n.start}:${n.length}:${!!n.tieNext}`)).toEqual(['31:960:quarter:false']);
  });

  it('ft_1_02d.AC56 the piece keeps its length in bars of the new time, a pick-up stays where it sounds', () => {
    const before = { ...piece(4, 8, [q(0, 0, 'G'), q(1, 0, 'C', 'whole')]), pickup: 1 };
    const result = rebar(before, { beats: 3 });
    expect(result.piece.pickup).toBe(1);
    expect(result.piece.bars).toBeGreaterThanOrEqual(10);
    expect(sounding(result.piece)).toEqual(sounding(before));
    expect(pieceProblem(result.piece)).toBeNull();
  });

  it('ft_1_02d.AC56 a piece with a pick-up that grows past the longest piece loses only what lies past its short last bar', () => {
    // quarters all through 18 bars of 4/4 after a pick-up of one: 69 beats; in 2/4 the 32 bars hold 1 + 30 * 2 + 1 of them
    const beats = Array.from({ length: 1 + 17 * 4 }, (_, i) => (i === 0 ? q(0, 0, 'G') : q(1 + Math.floor((i - 1) / 4), ((i - 1) % 4) * 480, 'C')));
    const before = { ...piece(4, 19, beats), pickup: 1 };
    const result = rebar(before, { beats: 2 });
    expect(result.piece.bars).toBe(32);
    expect(result.report).toEqual({ notes: 69, kept: 62, split: 0, lost: 7 });
    expect(pieceProblem(result.piece)).toBeNull();
    expect(sounding(result.piece)).toEqual(sounding({ ...before, notes: beats.slice(0, 62) }));
  });

  it('ft_1_02d.AC56 slurs follow their notes, and repeats move to the bars their signs fall in', () => {
    const notes = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'].map((s, i) => q(Math.floor(i / 4), (i % 4) * 480, s as EditorNote['step']));
    const before: EditorPiece = { ...piece(4, 4, notes), slurs: [{ hand: 'RH', from: { bar: 0, start: 480 }, to: { bar: 1, start: 480 } }], repeats: [{ startBar: 2, endBar: 3 }] };
    const result = rebar(before, { beats: 2 });
    expect(result.piece.slurs).toEqual([{ hand: 'RH', from: { bar: 0, start: 480 }, to: { bar: 2, start: 480 } }]);
    expect(result.piece.repeats).toEqual([{ startBar: 4, endBar: 7 }]);
    expect(pieceProblem(result.piece)).toBeNull();
  });

  it('ft_1_02d.AC56 the same time again changes nothing', () => {
    const before = piece(3, 4, [q(0, 0, 'C')]);
    expect(rebar(before, { beats: 3 })).toEqual({ piece: before, report: { notes: 1, kept: 1, split: 0, lost: 0 } });
  });
});
