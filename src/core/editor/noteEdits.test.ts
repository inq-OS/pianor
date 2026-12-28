// Covers ft_1_02d.AC65. Edits of chosen notes: all or none, and nothing else in the piece changes.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { notesIn } from './bars';
import { emptyPiece, pieceProblem, refKey, type EditorHand, type EditorNote, type EditorPiece, type NoteRef } from './model';
import { changeNotes, moveNotes, removeNotes, setAlters, type NotesEdit } from './noteEdits';

const note = (over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'LH', bar: 0, start: 0, length: 'eighth', step: 'B', octave: 2, alter: 0, ...over });
const piece = (notes: EditorNote[], over: Partial<EditorPiece> = {}): EditorPiece => ({ ...emptyPiece({ title: 'Test', hands: 'both', beats: 3, bars: 8 }), notes, ...over });
const ok = (edit: NotesEdit) => {
  if (!edit.ok) throw new Error(`refused: ${edit.reason}`);
  return edit;
};
const ref = (n: EditorNote): NoteRef => ({ hand: n.hand, bar: n.bar, start: n.start, step: n.step, octave: n.octave });

/** A left hand that rocks B flat and D flat, with naturals on the second pair, and an A in the last bar; a tune over it. */
const rocking = piece([0, 1, 2].flatMap((bar) => [
  note({ hand: 'RH', bar, step: 'B', octave: 4, length: 'quarter' }),
  note({ bar, alter: -1 }), note({ bar, start: 240, step: 'D', octave: 3, alter: -1 }),
  note({ bar, start: 480 }), note({ bar, start: 720, step: 'D', octave: 3 }),
  note({ bar, start: 960, step: bar === 2 ? 'A' : 'B' }), note({ bar, start: 1200, step: 'D', octave: 3 }),
]));

describe('a sharp, flat or natural on chosen notes', () => {
  it('ft_1_02d.AC65 flattens every B of the left hand in the bars and leaves the A, the D and the right hand alone', () => {
    const { piece: after } = ok(setAlters(rocking, notesIn(rocking, { from: 0, to: 2, hands: ['LH'] }, 'B'), -1));
    expect(after.notes.filter((n) => n.hand === 'LH' && n.step === 'B').map((n) => n.alter)).toEqual(Array(8).fill(-1));
    const rest = (p: EditorPiece) => p.notes.filter((n) => n.hand === 'RH' || n.step !== 'B');
    expect(rest(after)).toEqual(rest(rocking));
  });

  it('ft_1_02d.AC65 changes none when one cannot take it, and names the note in the way', () => {
    const c = note({ step: 'C', octave: 3 }), b = note(), later = note({ bar: 1, step: 'C', octave: 3 });
    const refused = setAlters(piece([b, c, later]), [ref(c), ref(later)], -1);
    expect(refused).toEqual({ ok: false, reason: 'duplicate', at: [ref(b)] });
  });
});

describe('moving chosen notes', () => {
  it('ft_1_02d.AC65 moves them together, so one never stands in the way of the next', () => {
    const p = piece([note({ step: 'C', octave: 3 }), note({ step: 'D', octave: 3 })]);
    const up = ok(moveNotes(p, p.notes.map(ref), 1, 'step'));
    expect(up.piece.notes.map((n) => n.step)).toEqual(['D', 'E']);
    // the same notes go on, by their new places, and back
    expect(ok(moveNotes(up.piece, up.notes, -1, 'step')).piece).toEqual(p);
  });

  it('ft_1_02d.AC65 is refused by a note that stays, or by the end of the keyboard', () => {
    const c = note({ step: 'C', octave: 2 }), d = note({ step: 'D', octave: 2 });
    expect(moveNotes(piece([c, d]), [ref(c)], 1, 'step')).toEqual({ ok: false, reason: 'duplicate', at: [ref(d)] });
    expect(moveNotes(piece([c, d]), [ref(c), ref(d)], -1, 'octave')).toEqual({ ok: false, reason: 'range', at: [ref(c)] });
  });

  it('ft_1_02d.AC65 two chosen notes that would become one are refused', () => {
    const c = note({ step: 'C', octave: 3 }), d = note({ step: 'D', octave: 3 });
    expect(changeNotes(piece([c, d]), [ref(c), ref(d)], (n) => ({ ...n, step: 'E' }))).toEqual({ ok: false, reason: 'duplicate', at: [ref(d)] });
  });
});

describe('taking chosen notes away', () => {
  it('ft_1_02d.AC65 a slur shrinks to the notes that stay, and nothing chosen is refused', () => {
    const p = piece([note(), note({ start: 240 }), note({ start: 480 })], { slurs: [{ hand: 'LH', from: { bar: 0, start: 0 }, to: { bar: 0, start: 480 } }] });
    expect(ok(removeNotes(p, [ref(p.notes[2]!)])).piece.slurs).toEqual([{ hand: 'LH', from: { bar: 0, start: 0 }, to: { bar: 0, start: 240 } }]);
    expect(removeNotes(p, [])).toEqual({ ok: false, reason: 'no-note', at: [] });
    expect(setAlters(p, [ref(note({ bar: 5 }))], 1)).toEqual({ ok: false, reason: 'no-note', at: [] });
  });
});

describe('any edit of any notes', () => {
  const slot = fc.record({ hand: fc.constantFrom<EditorHand>('RH', 'LH'), bar: fc.nat(3), start: fc.constantFrom(0, 240, 480, 720, 960, 1200), step: fc.constantFrom('A', 'B', 'C', 'D', 'E'), octave: fc.constantFrom(2, 3, 4), alter: fc.constantFrom(-1, 0, 1), chosen: fc.boolean(), tieNext: fc.boolean() });
  const edits = fc.constantFrom<(p: EditorPiece, refs: NoteRef[]) => NotesEdit>(
    (p, refs) => setAlters(p, refs, -1), (p, refs) => setAlters(p, refs, 1), (p, refs) => moveNotes(p, refs, 1, 'step'), (p, refs) => moveNotes(p, refs, -1, 'step'), (p, refs) => moveNotes(p, refs, 1, 'octave'), removeNotes,
  );

  it('ft_1_02d.AC65 leaves every other note and the rest of the piece as they were, and the piece sound', async () => {
    await fc.assert(fc.property(fc.array(slot, { maxLength: 40 }), fc.integer({ min: -3, max: 3 }), edits, (slots, fifths, edit) => {
      const chosen: NoteRef[] = [];
      let p = piece([], { fifths, repeats: [{ startBar: 1, endBar: 2 }], keys: [{ bar: 2, fifths: 1, mode: 'major' }] });
      for (const { chosen: pick, tieNext, ...at } of slots) {
        const n = note({ ...at, ...(tieNext ? { tieNext } : {}) } as Partial<EditorNote>);
        const next = { ...p, notes: [...p.notes, n] };
        if (pieceProblem(next)) continue;
        p = next;
        if (pick) chosen.push(ref(n));
      }
      const before = structuredClone(p);
      const out = edit(p, chosen);
      expect(p).toEqual(before);
      const names = new Set(chosen.map(refKey));
      if (!out.ok) {
        // every note named is in the piece as it is
        const all = new Set(p.notes.map(refKey));
        expect(out.at.every((r) => all.has(refKey(r)))).toBe(true);
        expect(chosen.length === 0 || out.at.length > 0).toBe(true);
        return;
      }
      expect(pieceProblem(out.piece)).toBeNull();
      const made = new Set(out.notes.map(refKey));
      const byKey = (notes: EditorNote[]) => [...notes].sort((a, b) => refKey(a).localeCompare(refKey(b)));
      expect(byKey(out.piece.notes.filter((n) => !made.has(refKey(n))))).toEqual(byKey(p.notes.filter((n) => !names.has(refKey(n)))));
      expect({ ...out.piece, notes: [] }).toEqual({ ...p, notes: [] });
    }));
  });
});
