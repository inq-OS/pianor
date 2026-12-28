// Covers core_09.AC110: octave lines (8va, 8vb, 15ma, 15mb) in a piece of the piece maker.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { asPrinted, OCTAVE_LINES } from '../chart/octaveLines';
import { copyBars, cutBars, insertBars, replaceBars } from './bars';
import { toAbc } from './abc';
import { toChart } from './chart';
import { fromChart } from './fromChart';
import { hitTest } from './hitTest';
import { editorStaff } from './staff';
import { editorPieceSchema, emptyPiece, placeNote, removeNote, type Edit, type EditorNote, type EditorPiece } from './model';
import { octaveAt, octaveInto, octaveOverBars, octavesOf, removeOctave, toggleOctaveBars } from './octaves';
import { moveBar, moveInTime, otherStaff } from './keyCursor';
import { eraseBefore, vimMotion } from './vim';
import { rebar } from './rebar';
import { toggleTie } from './ties';

const ok = (edit: Edit): EditorPiece => {
  if (!edit.ok) throw new Error(edit.reason);
  return edit.piece;
};
const STEPS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
/** Four quarters a bar, C D E F from C5, in each of `bars` bars. */
const scale = (bars: number, hand: 'RH' | 'LH' = 'RH', octave = 5): EditorPiece => {
  let piece = emptyPiece({ title: 'T', hands: 'both', beats: 4, bars });
  for (let bar = 0; bar < bars; bar++) for (let i = 0; i < 4; i++) piece = ok(placeNote(piece, { hand, bar, start: i * 480, length: 'quarter', step: STEPS[i]!, octave }));
  return piece;
};
const pitches = (piece: EditorPiece) => piece.notes.map((n) => `${n.step}${n.octave}`).join(' ');
const printed = (piece: EditorPiece) => asPrinted(toChart(piece, { id: 't' })).notes.map((n) => `${n.spelling.step}${n.spelling.octave}`).join(' ');
const lines = (piece: EditorPiece) => octavesOf(piece).map((o) => `${o.hand} ${o.kind} ${o.from.bar}:${o.from.start}-${o.to.bar}:${o.to.start}`);
const ref = (piece: EditorPiece, i: number): EditorNote => piece.notes[i]!;

describe('octave lines in the piece maker (core_09.AC110)', () => {
  it('core_09.AC110 an 8va over the bars keeps the notes where they are printed and makes them sound an octave higher; again it goes', () => {
    const piece = scale(3), under = ok(toggleOctaveBars(piece, 'RH', { from: 1, to: 1 }, '8va'));
    expect(pitches(under)).toBe('C5 D5 E5 F5 C6 D6 E6 F6 C5 D5 E5 F5');
    expect(printed(under)).toBe(printed(piece));
    expect(lines(under)).toEqual(['RH 8va 1:0-1:1440']);
    expect(octaveOverBars(under, 'RH', { from: 1, to: 1 })).toBe('8va');
    expect(octaveOverBars(under, 'RH', { from: 0, to: 1 })).toBeNull();
    expect(ok(toggleOctaveBars(under, 'RH', { from: 1, to: 1 }, '8va'))).toEqual(piece);
    expect(toAbc(under)).toContain("!8va(!c'2 d'2 e'2 f'2!8va)!");
  });

  it('core_09.AC110 the other hand is left alone, and every kind moves by its octaves', () => {
    let piece = scale(1);
    piece = ok(placeNote(piece, { hand: 'LH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 3 }));
    for (const [kind, by] of [['8va', 1], ['8vb', -1], ['15mb', -2]] as const) {
      const made = ok(toggleOctaveBars(piece, 'RH', { from: 0, to: 0 }, kind));
      expect(made.notes.filter((n) => n.hand === 'RH').map((n) => n.octave)).toEqual([5, 5, 5, 5].map((o) => o + by));
      expect(made.notes.find((n) => n.hand === 'LH')!.octave).toBe(3);
    }
  });

  it('core_09.AC110 refused where a note would sound off the keyboard, or with no note of the hand', () => {
    expect(toggleOctaveBars(scale(1), 'RH', { from: 0, to: 0 }, '15ma')).toEqual({ ok: false, reason: 'octave-range' });
    expect(toggleOctaveBars(scale(1), 'LH', { from: 0, to: 0 }, '8va')).toEqual({ ok: false, reason: 'octave-target' });
    const both = ok(placeNote(scale(1), { hand: 'LH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 3 }));
    expect(octaveInto(both, ref(both, 0), both.notes.find((n) => n.hand === 'LH')!, '8va')).toEqual({ ok: false, reason: 'octave-target' });
  });

  it('core_09.AC110 a line over part of another one takes its place there, the rest stays, and no note moves on the staff', () => {
    const piece = scale(3), long = ok(toggleOctaveBars(piece, 'RH', { from: 0, to: 2 }, '8va'));
    const cut = ok(toggleOctaveBars(long, 'RH', { from: 1, to: 1 }, '8vb'));
    expect(lines(cut)).toEqual(['RH 8va 0:0-0:1440', 'RH 8vb 1:0-1:1440', 'RH 8va 2:0-2:1440']);
    expect(printed(cut)).toBe(printed(piece));
  });

  it('core_09.AC110 from one note to another, either first; taken away whole from any note under it', () => {
    const piece = scale(2), made = ok(octaveInto(piece, ref(piece, 5), ref(piece, 2), '8va'));
    expect(lines(made)).toEqual(['RH 8va 0:960-1:480']);
    expect(ok(removeOctave(made, ref(made, 4)))).toEqual(piece);
    expect(lines(ok(octaveInto(piece, ref(piece, 1), ref(piece, 1), '8va')))).toEqual(['RH 8va 0:480-0:480']);
  });

  it('core_09.AC110 a tie out of the notes takes the tied note under the line too, so it stays a tie', () => {
    let piece = scale(1);
    piece = ok(placeNote({ ...piece, bars: 2 }, { hand: 'RH', bar: 1, start: 0, length: 'quarter', step: 'F', octave: 5 }));
    piece = ok(toggleTie(piece, ref(piece, 3)));
    const made = ok(toggleOctaveBars(piece, 'RH', { from: 0, to: 0 }, '8va'));
    expect(lines(made)).toEqual(['RH 8va 0:0-1:0']);
    expect(toChart(made, { id: 't' }).notes[3]!.tieNext).toBe(true);
  });

  it('core_09.AC110 a note written inside the stretch is under the line, and the line shrinks and goes with its notes', () => {
    let piece = ok(toggleOctaveBars(scale(2), 'RH', { from: 0, to: 1 }, '8va'));
    piece = ok(removeNote(piece, ref(piece, 7)));
    expect(lines(piece)).toEqual(['RH 8va 0:0-1:960']);
    piece = ok(removeNote(piece, ref(piece, 2)));
    piece = ok(placeNote(piece, { hand: 'RH', bar: 0, start: 960, length: 'quarter', step: 'G', octave: 6 }));
    expect(octaveAt(piece, { hand: 'RH', bar: 0, start: 960 })?.kind).toBe('8va');
    while (piece.notes.length > 0) piece = ok(removeNote(piece, ref(piece, 0)));
    expect(piece.octaves).toBeUndefined();
  });

  it('core_09.AC110 bars take their line along: copied, cut, inserted before and pasted over', () => {
    const piece = ok(toggleOctaveBars(scale(4), 'RH', { from: 1, to: 2 }, '8va')), sounds = toChart(piece, { id: 't' }).notes.map((n) => n.midi);
    // half of the line is copied with its half of the notes
    const clip = copyBars(piece, { from: 2, to: 3 });
    expect(clip.octaves).toEqual([{ hand: 'RH', kind: '8va', from: { bar: 0, start: 0 }, to: { bar: 0, start: 1440 } }]);
    const end = ok(insertBars(piece, 4, clip));
    expect(lines(end)).toEqual(['RH 8va 1:0-2:1440', 'RH 8va 4:0-4:1440']);
    expect(lines(ok(insertBars(piece, 0, clip)))).toEqual(['RH 8va 0:0-0:1440', 'RH 8va 3:0-4:1440']);
    expect(lines(cutBars(piece, { from: 1, to: 1 }).piece)).toEqual(['RH 8va 1:0-1:1440']);
    // into the middle of a line: what is pasted sounds as copied, under the line that is there
    const inside = ok(insertBars(piece, 2, copyBars(piece, { from: 0, to: 0 })));
    expect(lines(inside)).toEqual(['RH 8va 1:0-3:1440']);
    expect(inside.notes.filter((n) => n.bar === 2).map((n) => n.octave)).toEqual([5, 5, 5, 5]);
    const over = ok(replaceBars(piece, { from: 1, to: 2 }, copyBars(piece, { from: 1, to: 2 })));
    expect(toChart(over, { id: 't' }).notes.map((n) => n.midi)).toEqual(sounds);
    expect(lines(over)).toEqual(lines(piece));
  });

  it('core_09.AC110 another time keeps the line over the same notes, a split last note whole', () => {
    let piece = emptyPiece({ title: 'T', hands: 'both', beats: 4, bars: 1 });
    piece = ok(placeNote(piece, { hand: 'RH', bar: 0, start: 0, length: 'half', step: 'C', octave: 5 }));
    piece = ok(placeNote(piece, { hand: 'RH', bar: 0, start: 960, length: 'half', step: 'D', octave: 5 }));
    const made = rebar(ok(toggleOctaveBars(piece, 'RH', { from: 0, to: 0 }, '8va')), { beats: 3 }).piece;
    expect(lines(made)).toEqual(['RH 8va 0:0-1:0']);
    expect(new Set(printed(made).split(' '))).toEqual(new Set(['C5', 'D5']));
  });

  it('core_09.AC110 a press on the staff under the line is the key that sounds there', () => {
    const piece = ok(toggleOctaveBars(scale(2), 'RH', { from: 0, to: 0 }, '8va')), chart = toChart(piece, { id: 't' });
    const layout = editorStaff(piece, chart, { width: 1600, height: 700 });
    const at = (i: number) => layout.notes.find((n) => n.index === i)!, S = layout.staffSpace;
    // two staff steps over the printed C5 and D5 stand E and F
    expect(hitTest(layout, chart, { x: at(0).x, y: at(0).y - S })).toMatchObject({ kind: 'place', step: 'E', octave: 6 });
    expect(hitTest(layout, chart, { x: at(4).x, y: at(4).y - S })).toMatchObject({ kind: 'place', step: 'E', octave: 5 });
  });

  it('core_09.AC110 opened from a chart the lines are kept, and the file reads back', () => {
    const piece = ok(toggleOctaveBars(ok(toggleOctaveBars(scale(3), 'RH', { from: 0, to: 0 }, '8va')), 'RH', { from: 2, to: 2 }, '8vb'));
    const back = fromChart(toChart(piece, { id: 't' }));
    expect(back.ok && [lines(back.piece), back.warnings]).toEqual([lines(piece), []]);
    expect(editorPieceSchema.parse(JSON.parse(JSON.stringify(piece)))).toEqual(piece);
  });

  it('core_09.AC110 whatever lines are put on, no note moves on the staff (property)', async () => {
    await fc.assert(fc.property(fc.array(fc.record({ a: fc.nat(11), b: fc.nat(11), kind: fc.constantFrom(...OCTAVE_LINES) }), { maxLength: 6 }), (made) => {
      const piece = scale(3, 'RH', 4);
      let now = piece;
      for (const m of made) {
        const edit = octaveInto(now, ref(now, m.a), ref(now, m.b), m.kind);
        if (edit.ok) now = edit.piece;
      }
      expect(printed(now)).toBe(printed(piece));
    }));
  });

  it('core_09.AC110 a line can always be taken away: a note with no key without it keeps its sound', () => {
    let piece = ok(toggleOctaveBars(scale(1, 'LH', 2), 'LH', { from: 0, to: 0 }, '8va'));
    piece = { ...piece, notes: piece.notes.map((n, i) => (i === 0 ? { ...n, step: 'B', octave: 2 } : n)) };
    for (const gone of [ok(removeOctave(piece, ref(piece, 1))), ok(toggleOctaveBars(piece, 'LH', { from: 0, to: 0 }, '8va'))]) {
      expect(lines(gone)).toEqual([]);
      expect(pitches(gone)).toBe('B2 D2 E2 F2');
    }
  });

  it('core_09.AC110 the cursor keeps its line or space over the edge of an octave line, and a staff jump lands on the staff', () => {
    const piece = ok(toggleOctaveBars(scale(3), 'RH', { from: 1, to: 1 }, '8va'));
    const at = (bar: number, start: number, octave: number) => ({ hand: 'RH' as const, bar, start, step: 'C' as const, octave });
    expect(moveInTime(piece, at(0, 1440, 5), 1, 'quarter')).toEqual(at(1, 0, 6));
    expect(moveInTime(piece, at(1, 0, 6), -1, 'quarter')).toEqual(at(0, 1440, 5));
    expect(vimMotion(piece, at(1, 960, 6), 'first', 1, 'quarter')).toEqual(at(0, 0, 5));
    expect(moveBar(piece, at(1, 0, 6), 1)).toEqual(at(2, 0, 5));
    expect(otherStaff(piece, { ...at(1, 0, 3), hand: 'LH', step: 'A' }, 'quarter')).toMatchObject({ hand: 'RH', step: 'F', octave: 5 });
  });

  it('core_09.AC110 Backspace on the only note under a line leaves the cursor on its line or space', () => {
    const one = ok(placeNote(emptyPiece({ title: 'T', hands: 'both', beats: 4, bars: 1 }), { hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 5 }));
    const piece = ok(octaveInto(one, ref(one, 0), ref(one, 0), '8va'));
    expect(eraseBefore(piece, { hand: 'RH', bar: 0, start: 480, step: 'C', octave: 5 }, 'quarter').cursor).toEqual({ hand: 'RH', bar: 0, start: 0, step: 'C', octave: 5 });
  });
});
