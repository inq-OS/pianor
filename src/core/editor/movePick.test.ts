// Covers ft_1_02g.AC7, ft_1_02g.AC8, ft_1_02g.AC9. Picked notes to the other hand and earlier or later in time.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { emptyPiece, refKey, type EditorNote, type EditorPiece } from './model';
import { marksWritten } from './marks';
import { beatTicks, EIGHTH, restsGone, shiftBeat, shiftNotes, toOtherHand } from './movePick';
import { octavesOf } from './octaves';
import { slursOf } from './slurRules';
import { tieTargetOf } from './ties';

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
    expect(restsGone(p, over.piece)).toMatchObject([{ hand: 'LH', bar: 0, start: 480 }]);
    expect(shiftBeat(p, [note()], -1)).toMatchObject({ ok: false, reason: 'piece-start' });
    expect(shiftNotes(p, [note({ start: 1440, step: 'E' })], EIGHTH)).toMatchObject({ ok: false, reason: 'bar-cross' });
    expect(shiftNotes(p, [note()], EIGHTH * 5)).toMatchObject({ ok: false, reason: 'no-room', at: [{ start: 1440 }] });
  });

  it('ft_1_02g.AC8 a beat back from the start of a bar is the beat of the bar before', () => {
    const p = piece([note({ bar: 1, length: 'eighth' })], { meters: [{ bar: 1, beats: 6, unit: 8 }] });
    expect(at(made(shiftBeat(p, p.notes, -1)).piece)).toEqual(['LH0:1440C']);
  });
});

describe('ft_1_02g.AC9 what is written on and over the notes', () => {
  const rh = (over: Partial<EditorNote> = {}) => note({ hand: 'RH', octave: 5, ...over });
  const span = (from: number, to: number, hand: 'RH' | 'LH' = 'LH') => ({ hand, from: { bar: 0, start: from }, to: { bar: 0, start: to } });

  it('ft_1_02g.AC9 a note that joins a chord takes its loudness and marks, and changes none of them', () => {
    const p = piece([note({ dynamic: 'f', marks: ['staccato'] }), rh({ dynamic: 'p' })]);
    const next = made(toOtherHand(p, [p.notes[0]!])).piece;
    expect(next.notes).toContainEqual(rh({ dynamic: 'p' }));
    expect(next.notes.filter((n) => n.dynamic === 'f' || n.marks)).toEqual([]);
    const marked = piece([note(), rh({ marks: ['accent'] })]);
    expect(made(toOtherHand(marked, [note()])).piece.notes.map((n) => n.marks)).toEqual([['accent'], ['accent']]);
  });

  it('ft_1_02g.AC9 no chord is made with a grace note or an ornament', () => {
    const grace = { step: 'D' as const, octave: 5, alter: 0 as const, slash: true };
    const at0 = [{ hand: 'RH', bar: 0, start: 0 }];
    expect(toOtherHand(piece([note(), rh({ grace })]), [note()])).toMatchObject({ ok: false, reason: 'grace-chord', at: at0 });
    expect(toOtherHand(piece([note({ ornament: 'trill' }), rh()]), [note()])).toMatchObject({ ok: false, reason: 'ornament-chord', at: at0 });
  });

  it('ft_1_02g.AC9 the loudness of a chord stays with the notes that stay', () => {
    const p = piece([note({ dynamic: 'f' }), note({ step: 'E' })]);
    const next = made(shiftNotes(p, [p.notes[0]!], EIGHTH * 4)).piece;
    expect(next.notes.map((n) => [n.step, n.start, n.dynamic])).toEqual([['E', 0, 'f'], ['C', 960, undefined]]);
  });

  it('ft_1_02g.AC9 a line follows the end that moves', () => {
    const p = piece([note(), note({ start: 480, step: 'D' })], { slurs: [span(0, 480)], octaves: [{ ...span(0, 480), kind: '8vb' }] });
    const next = made(shiftBeat(p, [p.notes[1]!], 1)).piece;
    expect([next.slurs, next.octaves].map((l) => l?.[0]?.to)).toEqual([{ bar: 0, start: 960 }, { bar: 0, start: 960 }]);
  });

  it('ft_1_02g.AC9 a line that would go over a note that stays, or meet another, refuses the move', () => {
    const slurred = [note(), note({ start: 960, step: 'D' })];
    expect(toOtherHand(piece([...slurred, rh({ start: 480 })], { slurs: [span(0, 960)] }), slurred)).toMatchObject({ ok: false, reason: 'line-over' });
    expect(toOtherHand(piece([...slurred, rh({ start: 480 })], { octaves: [{ ...span(0, 960), kind: '8vb' }] }), slurred)).toMatchObject({ ok: false, reason: 'line-over' });
    const met = piece([...slurred, rh({ start: 480 }), rh({ start: 1440, step: 'E' })], { slurs: [span(0, 960), span(480, 1440, 'RH')] });
    expect(toOtherHand(met, slurred)).toMatchObject({ ok: false, reason: 'line-way' });
  });

  it('ft_1_02g.AC9 a tie with no note to go to does not begin when one lands there', () => {
    const p = piece([note({ tieNext: true }), note({ bar: 1 })]);
    const next = made(shiftNotes(p, [p.notes[1]!], -EIGHTH * 6)).piece;
    expect(next.notes.filter((n) => tieTargetOf(next, n) && n.tieNext)).toEqual([]);
  });

  it('ft_1_02g.AC9 whatever moves, what is written for the notes that stay is the same, and no line goes from a move in time', async () => {
    const marked = piece([0, 1].flatMap((bar) => [
      note({ bar, dynamic: 'f', marks: ['accent'] }), note({ bar, step: 'E', marks: ['accent'] }), note({ bar, start: 960, step: 'G' }), note({ bar, start: 1440, step: 'A', ornament: 'trill' }),
      rh({ bar, dynamic: 'p' }), rh({ bar, start: 480, step: 'D', marks: ['staccato'] }), rh({ bar, start: 1440, step: 'E' }),
    ]), { slurs: [span(0, 960), span(480, 1440, 'RH')], octaves: [{ ...span(960, 1440), kind: '8vb' }] });
    const written = (p: EditorPiece, n: EditorNote) => {
      const chord = p.notes.filter((x) => x.hand === n.hand && x.bar === n.bar && x.start === n.start);
      return { dynamic: chord.find((x) => x.dynamic)?.dynamic, marks: marksWritten(p, n), ornament: n.ornament };
    };
    let moves = 0;
    await fc.assert(fc.property(fc.subarray(marked.notes, { minLength: 1 }), fc.constantFrom(0, 1, 2, -1, -2, 4), (refs, eighths) => {
      const edit = eighths === 0 ? toOtherHand(marked, refs) : shiftNotes(marked, refs, eighths * EIGHTH);
      if (!edit.ok) return;
      moves++;
      const picked = new Set(refs.map(refKey));
      for (const n of marked.notes.filter((x) => !picked.has(refKey(x)))) {
        const same = edit.piece.notes.find((x) => refKey(x) === refKey(n))!;
        expect(written(edit.piece, same)).toEqual(written(marked, n));
      }
      if (eighths !== 0) expect([slursOf(edit.piece).length, octavesOf(edit.piece).length]).toEqual([2, 1]);
    }), { numRuns: 1000 });
    expect(moves).toBeGreaterThan(50);
  });
});

describe('any pick', () => {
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
