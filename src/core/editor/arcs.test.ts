// Covers core_09.AC13 and core_09.AC30 as one tool (ties and slurs merged into one item).
import { describe, expect, it } from 'vitest';
import { arcInto, curveOn, removeArc, toggleArc } from './arcs';
import { emptyPiece, type Edit, type EditorHand, type EditorNote, type EditorPiece, type NoteRef } from './model';
import { slursOf } from './slurRules';
import { toAbc } from './abc';
import { parseAbc } from '../piece/abc';

const n = (hand: EditorHand, bar: number, start: number, step: EditorNote['step'], octave = 4): EditorNote => ({ hand, bar, start, length: 'quarter', step, octave, alter: 0 });
/** Right hand: C C E G in bar 0. */
const piece: EditorPiece = { ...emptyPiece({ title: 'Arcs', hands: 'both', beats: 4, bars: 2 }), notes: [n('RH', 0, 0, 'C'), n('RH', 0, 480, 'C'), n('RH', 0, 960, 'E'), n('RH', 0, 1440, 'G')] };
const at = (start: number, step: NoteRef['step']): NoteRef => ({ hand: 'RH', bar: 0, start, step, octave: 4 });

function made(edit: Edit): EditorPiece {
  if (!edit.ok) throw new Error(`refused: ${edit.reason}`);
  return edit.piece;
}
const tied = (p: EditorPiece) => p.notes.filter((x) => x.tieNext).map((x) => `${x.start}:${x.step}`);

describe('one tool for ties and slurs (core_09.AC13, core_09.AC30)', () => {
  it('core_09.AC13 a press ties to the same key right after, and a second press takes the tie away', () => {
    const once = made(toggleArc(piece, at(0, 'C')));
    expect(tied(once)).toEqual(['0:C']);
    expect(slursOf(once)).toEqual([]);
    expect(tied(made(toggleArc(once, at(0, 'C'))))).toEqual([]);
  });

  it('core_09.AC30 with another key after it, a press slurs to that note, and a second press takes the slur away', () => {
    const once = made(toggleArc(piece, at(480, 'C')));
    expect(tied(once)).toEqual([]);
    expect(slursOf(once)).toHaveLength(1);
    expect(slursOf(made(toggleArc(once, at(480, 'C'))))).toEqual([]);
  });

  it('core_09.AC13 core_09.AC30 a picked end note makes a tie when it is the same key right after, else a slur', () => {
    expect(tied(made(arcInto(piece, at(0, 'C'), at(480, 'C'))))).toEqual(['0:C']);
    const slurred = made(arcInto(piece, at(0, 'C'), at(1440, 'G')));
    expect(tied(slurred)).toEqual([]);
    expect(slursOf(slurred)[0]).toMatchObject({ from: { bar: 0, start: 0 }, to: { bar: 0, start: 1440 } });
    // a note of the other hand is no end for either
    expect(arcInto({ ...piece, notes: [...piece.notes, n('LH', 0, 960, 'C', 3)] }, at(0, 'C'), { hand: 'LH', bar: 0, start: 960, step: 'C', octave: 3 }).ok).toBe(false);
  });

  it('core_09.AC75 in a chord, a press on a key that comes again ties it alone; on a key that does not, it slurs', () => {
    // RH: C+E, then C+G
    const chords: EditorPiece = { ...piece, notes: [n('RH', 0, 0, 'C'), n('RH', 0, 0, 'E'), n('RH', 0, 480, 'C'), n('RH', 0, 480, 'G')] };
    expect(tied(made(toggleArc(chords, at(0, 'C'))))).toEqual(['0:C']);
    const slurred = made(toggleArc(chords, at(0, 'E')));
    expect(tied(slurred)).toEqual([]);
    expect(slursOf(slurred)).toHaveLength(1);
    expect(tied(made(arcInto(chords, at(0, 'C'), at(480, 'C'))))).toEqual(['0:C']);
  });

  it('core_09.AC75 a curve between two notes of one key with a rest between holds the first through the rest as a tie', () => {
    // C quarter, a quarter rest, C quarter: the curve makes one C of a half tied into the second
    const gap: EditorPiece = { ...piece, notes: [n('RH', 0, 0, 'C'), n('RH', 0, 960, 'C')], rests: [{ hand: 'RH', bar: 0, start: 480, length: 'quarter' }] };
    const held = made(arcInto(gap, at(0, 'C'), at(960, 'C')));
    expect(held.notes.map((x) => `${x.start}:${x.length}:${!!x.tieNext}`)).toEqual(['0:half:true', '960:quarter:false']);
    expect(held.rests).toEqual([]);
    const abc = toAbc(held);
    expect(parseAbc(abc).diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    // across a bar line, in tied notes: C on beat 4, rest, C on beat 2 of the next bar
    const across: EditorPiece = { ...piece, notes: [n('RH', 0, 1440, 'C'), n('RH', 1, 480, 'C')] };
    expect(made(arcInto(across, { ...at(1440, 'C') }, { hand: 'RH', bar: 1, start: 480, step: 'C', octave: 4 })).notes.map((x) => `${x.bar}:${x.start}:${x.length}:${!!x.tieNext}`))
      .toEqual(['0:1440:quarter:true', '1:0:quarter:true', '1:480:quarter:false']);
  });

  it('core_09.AC75 a curve across a rest and a repeat sign stays a slur attempt: the note is not held through the sign', () => {
    const across: EditorPiece = { ...piece, notes: [n('RH', 0, 1440, 'C'), n('RH', 1, 480, 'C')], repeats: [{ startBar: 1, endBar: 1 }] };
    const r = arcInto(across, at(1440, 'C'), { hand: 'RH', bar: 1, start: 480, step: 'C', octave: 4 });
    expect(r.ok && r.piece.notes.some((x) => x.tieNext)).toBe(false);
  });

  it('ft_1_02d.AC57 a curve is taken away from either of its notes, the notes kept', () => {
    const tiedPiece = made(toggleArc(piece, at(0, 'C')));
    // from the second note of the tie
    expect(curveOn(tiedPiece, at(480, 'C'))).toBe(true);
    const untied = made(removeArc(tiedPiece, at(480, 'C')));
    expect(tied(untied)).toEqual([]);
    expect(untied.notes).toHaveLength(4);
    // a slur from its last note, and a press of the curve item there takes it away too
    const slurred = made(arcInto(piece, at(480, 'C'), at(1440, 'G')));
    expect(curveOn(slurred, at(1440, 'G'))).toBe(true);
    expect(slursOf(made(toggleArc(slurred, at(1440, 'G'))))).toEqual([]);
    // a note with no curve: nothing to take away
    expect(curveOn(piece, at(960, 'E'))).toBe(false);
    expect(removeArc(piece, at(960, 'E')).ok).toBe(false);
  });
});
