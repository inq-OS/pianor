// Covers ft_1_02g.AC14, ft_1_02g.AC15. A note over a bar line is tied notes, and one note again off it; lines go with copied notes.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { barStartTick, emptyPiece, LENGTH_TICKS, ordered, refKey, type EditorNote, type EditorPiece } from './model';
import { EIGHTH, shiftNotes, toOtherHand } from './movePick';
import { copyNotes, pasteNotes } from './noteClip';
import type { NotesEdit } from './noteEdits';
import { setLengths, stepLengths } from './pick';
import { scaleNotes } from './scalePick';
import { tieWritten } from './ties';

const note = (over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'LH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 3, alter: 0, ...over });
const piece = (notes: EditorNote[], over: Partial<EditorPiece> = {}): EditorPiece => ({ ...emptyPiece({ title: 'Test', hands: 'both', beats: 4, bars: 4 }), notes, ...over });
const at = (p: EditorPiece) => p.notes.map((n) => `${n.bar}:${n.start}${n.step} ${n.length}${n.tieNext ? '~' : ''}`);
const made = (edit: NotesEdit) => { if (!edit.ok) throw new Error(edit.reason); return edit; };

describe('ft_1_02g.AC14 a note over a bar line', () => {
  it('ft_1_02g.AC14 moved over it is two tied notes, and moved back one note again', () => {
    const p = piece([note({ start: 1440, finger: 2, marks: ['accent'], dynamic: 'f' })]);
    const over = made(shiftNotes(p, p.notes, EIGHTH));
    expect(at(over.piece)).toEqual(['0:1680C eighth~', '1:0C eighth']);
    expect(over.notes).toHaveLength(2);
    // what is written on the note stands on its first part alone
    expect(over.piece.notes[0]).toMatchObject({ finger: 2, marks: ['accent'], dynamic: 'f' });
    expect(Object.keys(over.piece.notes[1]!).sort()).toEqual(['alter', 'bar', 'hand', 'length', 'octave', 'start', 'step']);
    expect(made(shiftNotes(over.piece, over.notes, -EIGHTH)).piece.notes).toEqual(p.notes);
  });

  it('ft_1_02g.AC14 a chord goes over it together, and a tie out of the note leaves from its last part', () => {
    const p = piece([note({ start: 960, tieNext: true }), note({ start: 960, step: 'E' }), note({ start: 1440 })]);
    const next = made(shiftNotes(p, p.notes, EIGHTH * 3)).piece;
    expect(at(next)).toEqual(['0:1680C eighth~', '0:1680E eighth~', '1:0C eighth~', '1:0E eighth', '1:240C quarter']);
  });

  it('ft_1_02g.AC14 made longer it goes on over the bar line, step by step, and shorter it comes back', () => {
    let p = piece([note({ start: 1440 })]), refs = made({ ok: true, piece: p, notes: p.notes });
    const seen: string[][] = [];
    for (const way of [1, 1, 1, -1, -1, -1] as const) {
      refs = made(stepLengths(p, refs.notes, way));
      p = refs.piece;
      seen.push(at(p));
    }
    expect(seen.slice(0, 3)).toEqual([['0:1440C quarter~', '1:0C quarter'], ['0:1440C quarter~', '1:0C half'], ['0:1440C quarter~', '1:0C dottedHalf']]);
    expect(seen[5]).toEqual(['0:1440C quarter']);
    expect(at(made(setLengths(p, p.notes, 'half')).piece)).toEqual(['0:1440C quarter~', '1:0C quarter']);
  });

  it('ft_1_02g.AC14 a tie inside a bar was written so and stays', () => {
    const p = piece([note({ tieNext: true }), note({ start: 480, length: 'eighth' })]);
    expect(at(made(shiftNotes(p, p.notes, EIGHTH)).piece)).toEqual(['0:240C quarter~', '0:720C eighth']);
  });

  it('ft_1_02g.AC14 made longer it is refused by a rest or a note after the bar line, as before it', () => {
    const last = note({ start: 1440 });
    expect(setLengths(piece([last], { rests: [{ hand: 'LH', bar: 1, start: 0, length: 'quarter' }] }), [last], 'half')).toMatchObject({ ok: false, reason: 'no-room' });
    expect(setLengths(piece([last, note({ bar: 1, step: 'E' })]), [last], 'half')).toMatchObject({ ok: false, reason: 'no-room', at: [{ bar: 1 }] });
    const two = [note(), note({ start: 480, step: 'D' })];
    expect(setLengths(piece(two), two, 'half')).toMatchObject({ ok: false, reason: 'no-room' });
  });

  it('ft_1_02g.AC14 at twice its length a whole note is two tied ones, in 3/4 a half on beat 2 lies over the bar line', () => {
    const whole = piece([note({ length: 'whole' })]);
    expect(at(made(scaleNotes(whole, whole.notes, 2)).piece)).toEqual(['0:0C whole~', '1:0C whole']);
    const three = piece([note({ start: 480 }), note({ start: 960, step: 'D' })], { beats: 3 });
    expect(at(made(scaleNotes(three, three.notes, 2)).piece)).toEqual(['0:480C half', '1:0D half']);
    expect(at(made(scaleNotes(three, [three.notes[1]!], 2)).piece)).toEqual(['0:480C quarter', '0:960D quarter~', '1:0D quarter']);
  });

  it('ft_1_02g.AC14 a slur, an octave line and a wedge that end on the note end on its last part', () => {
    const span = { hand: 'LH' as const, from: { bar: 0, start: 960 }, to: { bar: 0, start: 1440 } };
    const p = piece([note({ start: 960 }), note({ start: 1440, step: 'D', length: 'quarter' })], { slurs: [span], octaves: [{ ...span, kind: '8vb' }], wedges: [{ ...span, kind: 'crescendo' }] });
    const over = made(shiftNotes(p, p.notes, EIGHTH));
    expect([over.piece.slurs, over.piece.octaves, over.piece.wedges].map((l) => l?.map(({ from, to }) => [from, to]))).toEqual(Array(3).fill([[{ bar: 0, start: 1200 }, { bar: 1, start: 0 }]]));
    expect(made(shiftNotes(over.piece, over.notes, -EIGHTH)).piece).toEqual(p);
  });

  it('ft_1_02g.AC14 no note lies over a repeat sign, which cuts its tie: refused, the note named', () => {
    const p = piece([note({ start: 1440 })], { repeats: [{ startBar: 0, endBar: 0 }] });
    expect(shiftNotes(p, p.notes, EIGHTH)).toMatchObject({ ok: false, reason: 'bar-cross', at: [{ bar: 0, start: 1440 }] });
    const q = piece([note({ bar: 2 })], { repeats: [{ startBar: 0, endBar: 0 }] });
    expect(pasteNotes(q, { hand: 'LH', bar: 0, start: 1680 }, copyNotes(q, q.notes)!)).toMatchObject({ ok: false, reason: 'bar-cross' });
  });

  it('ft_1_02g.AC14 wherever notes go, they sound as long as before, every tie is written, and back they are as they were', async () => {
    const p = piece(ordered([0, 1, 2].flatMap((bar) => [note({ bar, length: 'dottedQuarter' }), note({ bar, step: 'E', length: 'dottedQuarter' }), note({ bar, start: 960, step: 'G', length: 'eighth' }), note({ bar, start: 1440, step: 'A' }), note({ bar, hand: 'RH', octave: 5, start: 480, length: 'half' })])));
    const ticks = (q: EditorPiece) => q.notes.reduce((sum, n) => sum + LENGTH_TICKS[n.length], 0);
    let over = 0;
    await fc.assert(fc.property(fc.subarray(p.notes, { minLength: 1 }), fc.integer({ min: -12, max: 12 }), (refs, sixteenths) => {
      const edit = sixteenths === 0 ? toOtherHand(p, refs) : shiftNotes(p, refs, sixteenths * 120);
      if (!edit.ok) return;
      if (edit.piece.notes.length > p.notes.length) over++;
      expect(ticks(edit.piece)).toBe(ticks(p));
      expect(edit.piece.notes.filter((n) => n.tieNext && !tieWritten(edit.piece, n))).toEqual([]);
      const back = made(sixteenths === 0 ? toOtherHand(edit.piece, edit.notes) : shiftNotes(edit.piece, edit.notes, -sixteenths * 120));
      expect(back.piece.notes).toEqual(p.notes);
    }), { numRuns: 500 });
    expect(over).toBeGreaterThan(20);
  });
});

describe('ft_1_02g.AC15 copied notes', () => {
  const span = { hand: 'LH' as const, from: { bar: 0, start: 0 }, to: { bar: 0, start: 480 } };
  const p = piece([note(), note({ start: 480, step: 'D' }), note({ start: 960, step: 'E' })], { octaves: [{ ...span, kind: '8vb' }], wedges: [{ ...span, kind: 'crescendo' }] });

  it('ft_1_02g.AC15 take the octave line and the wedge that begin and end among them along, to the hand of the place', () => {
    const next = made(pasteNotes(p, { hand: 'RH', bar: 2, start: 480 }, copyNotes(p, p.notes)!)).piece;
    const there = { hand: 'RH', from: { bar: 2, start: 480 }, to: { bar: 2, start: 960 } };
    expect(next.octaves).toEqual([...p.octaves!, { ...there, kind: '8vb' }]);
    expect(next.wedges).toEqual([...p.wedges!, { ...there, kind: 'crescendo' }]);
    // without both its ends a line stays where it is
    expect(copyNotes(p, p.notes.slice(1))).toMatchObject({ octaves: [], wedges: [] });
  });

  it('ft_1_02g.AC15 under a line that is there they get no second one', () => {
    const over = { hand: 'LH' as const, from: { bar: 1, start: 0 }, to: { bar: 1, start: 1440 }, kind: '8vb' as const };
    const q = piece([...p.notes, note({ bar: 1 }), note({ bar: 1, start: 1440 })], { octaves: [...p.octaves!, over] });
    expect(made(pasteNotes(q, { hand: 'LH', bar: 1, start: 480 }, copyNotes(q, p.notes.slice(0, 2))!)).piece.octaves).toEqual(q.octaves);
  });

  it('ft_1_02g.AC14 ft_1_02g.AC15 over a bar line they are tied notes, their lines to the last part, and a copied tied pair is one note', () => {
    const next = made(pasteNotes(p, { hand: 'LH', bar: 1, start: 1200 }, copyNotes(p, p.notes.slice(0, 2))!)).piece;
    expect(at(next).slice(3)).toEqual(['1:1200C quarter', '1:1680D eighth~', '2:0D eighth']);
    expect(next.octaves![1]).toMatchObject({ from: { bar: 1, start: 1200 }, to: { bar: 2, start: 0 } });
    const pair = next.notes.filter((n) => n.step === 'D' && n.bar > 0);
    const again = made(pasteNotes(next, { hand: 'RH', bar: 3, start: 0 }, copyNotes(next, pair)!));
    expect(again.notes.map(refKey)).toHaveLength(1);
    expect(again.piece.notes.at(-1)).toMatchObject({ hand: 'RH', bar: 3, length: 'quarter' });
    expect(barStartTick(next, 3)).toBe(3 * 1920);
  });
});
