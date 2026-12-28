// Covers ft_1_02g.AC7, ft_1_02g.AC8. Picked notes to the other hand and earlier or later in time.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { emptyPiece, refKey, type EditorNote, type EditorPiece } from './model';
import { beatTicks, EIGHTH, shiftBeat, shiftNotes, toOtherHand } from './movePick';

const note = (over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'LH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 3, alter: 0, ...over });
const piece = (notes: EditorNote[], over: Partial<EditorPiece> = {}): EditorPiece => ({ ...emptyPiece({ title: 'Test', hands: 'both', beats: 4, bars: 4 }), notes, ...over });
const at = (p: EditorPiece) => p.notes.map((n) => `${n.hand}${n.bar}:${n.start}${n.step}`).sort();
const made = (edit: ReturnType<typeof shiftNotes>) => { if (!edit.ok) throw new Error(edit.reason); return edit; };

describe('to the other hand', () => {
  it('ft_1_02g.AC7 the picked notes keep pitch and time, lose the fingers of their old hand, and stay picked', () => {
    const p = piece([note({ finger: 5 }), note({ start: 480, step: 'E' }), note({ start: 960, step: 'G' })]);
    const edit = made(toOtherHand(p, p.notes.slice(0, 2)));
    expect(at(edit.piece)).toEqual(['LH0:960G', 'RH0:0C', 'RH0:480E']);
    expect(edit.piece.notes.some((n) => n.finger)).toBe(false);
    expect(edit.notes.map((n) => n.hand)).toEqual(['RH', 'RH']);
  });

  it('ft_1_02g.AC7 they join a chord of the same length there, and are refused whole where another note is in the way', () => {
    const p = piece([note(), note({ start: 480 }), note({ hand: 'RH', octave: 5 })]);
    expect(at(made(toOtherHand(p, p.notes.filter((n) => n.hand === 'LH'))).piece)).toEqual(['RH0:0C', 'RH0:0C', 'RH0:480C']);
    const held = piece([note({ start: 480 }), note({ hand: 'RH', octave: 5, length: 'half' })]);
    expect(toOtherHand(held, [note({ start: 480 })])).toMatchObject({ ok: false, reason: 'no-room', at: [{ hand: 'RH', start: 0 }] });
  });

  it('ft_1_02g.AC7 a slur, an octave line and a wedge wholly over them go with them; a tie to a note left behind goes', () => {
    const span = { hand: 'LH' as const, from: { bar: 0, start: 0 }, to: { bar: 0, start: 480 } };
    const p = piece([note(), note({ start: 480, step: 'D', tieNext: true }), note({ start: 960, step: 'D' })], { slurs: [span], octaves: [{ ...span, kind: '8vb' }], wedges: [{ ...span, kind: 'crescendo' }] });
    const next = made(toOtherHand(p, p.notes.slice(0, 2))).piece;
    expect([next.slurs, next.octaves, next.wedges].map((l) => l?.map((x) => x.hand))).toEqual([['RH'], ['RH'], ['RH']]);
    expect(next.notes.some((n) => n.tieNext)).toBe(false);
  });
});

describe('earlier and later', () => {
  it('ft_1_02g.AC8 an eighth or a beat, over the bar line too, and a tie between them stays', () => {
    const p = piece([note({ start: 960, tieNext: true }), note({ start: 1440 })]);
    const later = made(shiftNotes(p, p.notes, EIGHTH * 2));
    expect(at(later.piece)).toEqual(['LH0:1440C', 'LH1:0C']);
    expect(later.piece.notes[0]!.tieNext).toBe(true);
    expect(at(made(shiftBeat(p, p.notes, -1)).piece)).toEqual(['LH0:480C', 'LH0:960C']);
    expect(at(made(shiftNotes(p, [p.notes[1]!], -EIGHTH * 6)).piece)).toEqual(['LH0:0C', 'LH0:960C']);
  });

  it('ft_1_02g.AC8 the beat is the dotted quarter in 6/8 and the half in cut time', () => {
    expect([piece([]), piece([], { beats: 6, unit: 8 }), piece([], { beats: 2, unit: 2 })].map((p) => beatTicks(p, 0))).toEqual([480, 720, 960]);
  });

  it('ft_1_02g.AC8 a placed rest gives way; a note, a bar line, the start or the end of the piece refuses it', () => {
    const p = piece([note(), note({ start: 1440, step: 'E' })], { rests: [{ hand: 'LH', bar: 0, start: 480, length: 'quarter' }] });
    const over = made(shiftBeat(p, [note()], 1));
    expect(at(over.piece)).toEqual(['LH0:1440E', 'LH0:480C']);
    expect(over.piece.rests ?? []).toEqual([]);
    expect(shiftBeat(p, [note()], -1)).toMatchObject({ ok: false, reason: 'bar' });
    expect(shiftNotes(p, [note({ start: 1440, step: 'E' })], EIGHTH)).toMatchObject({ ok: false, reason: 'bar-line' });
    expect(shiftNotes(p, [note()], EIGHTH * 5)).toMatchObject({ ok: false, reason: 'no-room', at: [{ start: 1440 }] });
  });

  it('ft_1_02g.AC7 ft_1_02g.AC8 no move touches a note that is not picked, and moving back gives the notes back', async () => {
    const p = piece([0, 1, 2].flatMap((bar) => [note({ bar }), note({ bar, step: 'E' }), note({ bar, start: 960, step: 'G' }), note({ bar, hand: 'RH', octave: 5, start: 480 })]));
    await fc.assert(fc.property(fc.subarray(p.notes, { minLength: 1 }), fc.constantFrom('hand', 'eighth', 'beat'), (refs, tool) => {
      const go = (q: EditorPiece, of: typeof refs | { hand: 'RH' | 'LH' }[], back = false) => (tool === 'hand' ? toOtherHand(q, of as typeof refs) : tool === 'beat' ? shiftBeat(q, of as typeof refs, back ? -1 : 1) : shiftNotes(q, of as typeof refs, back ? -EIGHTH : EIGHTH));
      const edit = go(p, refs);
      if (!edit.ok) return;
      const picked = new Set(refs.map(refKey));
      for (const n of p.notes.filter((x) => !picked.has(refKey(x)))) expect(edit.piece.notes).toContainEqual(n);
      expect(at(made(go(edit.piece, edit.notes as typeof refs, true)).piece)).toEqual(at(p));
    }));
  });
});
