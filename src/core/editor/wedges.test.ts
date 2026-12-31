// Covers core_09.AC111: loudness wedges in a piece of the piece maker, and core_09.AC112: the marks of how a note is played.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { fermataHolds } from '../chart/fermata';
import { toAbc } from './abc';
import { arcInto } from './arcs';
import { copyBars, cutBars, changedBar, insertBars, replaceBars } from './bars';
import { toChart } from './chart';
import { fromChart } from './fromChart';
import { markOverBars, marksWritten, toggleMark, toggleMarkBars } from './marks';
import { editorPieceSchema, emptyPiece, placeNote, removeNote, type Edit, type EditorNote, type EditorPiece } from './model';
import { rebar } from './rebar';
import { toggleTie } from './ties';
import { removeWedge, toggleWedgeBars, wedgeAt, wedgeInto, wedgeOverBars, wedgesOf } from './wedges';

const ok = (edit: Edit): EditorPiece => {
  if (!edit.ok) throw new Error(edit.reason);
  return edit.piece;
};
const STEPS = ['C', 'D', 'E', 'F'] as const;
/** Four quarters a bar, C D E F from C5, in each of `bars` bars. */
const scale = (bars: number): EditorPiece => {
  let piece = emptyPiece({ title: 'T', hands: 'both', beats: 4, bars });
  for (let bar = 0; bar < bars; bar++) for (let i = 0; i < 4; i++) piece = ok(placeNote(piece, { hand: 'RH', bar, start: i * 480, length: 'quarter', step: STEPS[i]!, octave: 5 }));
  return piece;
};
const lines = (piece: EditorPiece) => wedgesOf(piece).map((o) => `${o.hand} ${o.kind} ${o.from.bar}:${o.from.start}-${o.to.bar}:${o.to.start}`);
const ref = (piece: EditorPiece, i: number): EditorNote => piece.notes[i]!;
const bars = (from: number, to: number) => ({ from, to });

describe('loudness wedges in the piece maker (core_09.AC111)', () => {
  it('core_09.AC111 over the bars, written round their notes to where the last one ends; again it goes', () => {
    const piece = scale(3), louder = ok(toggleWedgeBars(piece, 'RH', bars(1, 1), 'crescendo'));
    expect(lines(louder)).toEqual(['RH crescendo 1:0-1:1440']);
    expect(toAbc(louder)).toContain("!<(!c2 d2 e2 f2!<)!");
    expect(toChart(louder, { id: 't' }).directions).toEqual([{ track: 'rh', kind: 'crescendo', startTick: 1920, endTick: 3840 }]);
    expect(wedgeOverBars(louder, 'RH', bars(1, 1))).toBe('crescendo');
    expect(wedgeOverBars(louder, 'RH', bars(0, 1))).toBeNull();
    expect(ok(toggleWedgeBars(louder, 'RH', bars(1, 1), 'crescendo'))).toEqual(piece);
    expect(toggleWedgeBars(piece, 'LH', bars(0, 0), 'crescendo')).toEqual({ ok: false, reason: 'wedge-target' });
  });

  it('core_09.AC111 a wedge pressed off in some of its bars goes whole, never leaving pieces of itself', () => {
    const long = ok(toggleWedgeBars(scale(3), 'RH', bars(0, 2), 'diminuendo'));
    expect(lines(ok(toggleWedgeBars(long, 'RH', bars(1, 1), 'diminuendo')))).toEqual([]);
  });

  it('core_09.AC111 from one note to another, either first; drawn again it takes its new length; from any note under it it goes', () => {
    const piece = scale(2), made = ok(wedgeInto(piece, ref(piece, 5), ref(piece, 2), 'crescendo'));
    expect(lines(made)).toEqual(['RH crescendo 0:960-1:480']);
    expect(lines(ok(wedgeInto(made, ref(made, 2), ref(made, 3), 'crescendo')))).toEqual(['RH crescendo 0:960-0:1440']);
    expect(wedgeAt(made, ref(made, 4))?.kind).toBe('crescendo');
    expect(ok(removeWedge(made, ref(made, 4)))).toEqual(piece);
  });

  it('core_09.AC111 a wedge of the other kind takes its notes from the one there: louder, then softer', () => {
    const louder = ok(toggleWedgeBars(scale(4), 'RH', bars(0, 3), 'crescendo'));
    expect(lines(ok(toggleWedgeBars(louder, 'RH', bars(2, 3), 'diminuendo')))).toEqual(['RH crescendo 0:0-1:1440', 'RH diminuendo 2:0-3:1440']);
  });

  it('core_09.AC111 it shrinks and goes with its notes, and bars take it along', () => {
    const piece = ok(toggleWedgeBars(scale(4), 'RH', bars(1, 2), 'crescendo'));
    expect(lines(ok(removeNote(piece, ref(piece, 11))))).toEqual(['RH crescendo 1:0-2:960']);
    const clip = copyBars(piece, bars(2, 3));
    expect(clip.wedges).toEqual([{ hand: 'RH', kind: 'crescendo', from: { bar: 0, start: 0 }, to: { bar: 0, start: 1440 } }]);
    expect(lines(ok(insertBars(piece, 0, clip, 2)))).toEqual(['RH crescendo 0:0-0:1440', 'RH crescendo 2:0-2:1440', 'RH crescendo 5:0-6:1440']);
    expect(lines(cutBars(piece, bars(1, 1)).piece)).toEqual(['RH crescendo 1:0-1:1440']);
    expect(lines(ok(replaceBars(piece, bars(1, 2), copyBars(piece, bars(1, 2)))))).toEqual(lines(piece));
    expect(changedBar(scale(4), piece)).toBe(1);
  });

  it('core_09.AC111 copied bars pasted under a longer wedge keep their own where it says otherwise, and join it where it says the same', () => {
    const softer = copyBars(ok(toggleWedgeBars(scale(1), 'RH', bars(0, 0), 'diminuendo')), bars(0, 0));
    const louder = copyBars(ok(toggleWedgeBars(scale(1), 'RH', bars(0, 0), 'crescendo')), bars(0, 0));
    const long = ok(toggleWedgeBars(scale(3), 'RH', bars(0, 2), 'crescendo'));
    const parts = ['RH crescendo 0:0-0:1440', 'RH diminuendo 1:0-1:1440'];
    expect(lines(ok(insertBars(long, 1, softer)))).toEqual([...parts, 'RH crescendo 2:0-3:1440']);
    expect(lines(ok(replaceBars(long, bars(1, 1), softer)))).toEqual([...parts, 'RH crescendo 2:0-2:1440']);
    expect(lines(ok(insertBars(long, 1, louder)))).toEqual(['RH crescendo 0:0-3:1440']);
  });

  it('core_09.AC111 another time keeps it over the same notes, a split last note whole', () => {
    let piece = emptyPiece({ title: 'T', hands: 'both', beats: 4, bars: 1 });
    piece = ok(placeNote(piece, { hand: 'RH', bar: 0, start: 0, length: 'half', step: 'C', octave: 5 }));
    piece = ok(placeNote(piece, { hand: 'RH', bar: 0, start: 960, length: 'half', step: 'D', octave: 5 }));
    expect(lines(rebar(ok(toggleWedgeBars(piece, 'RH', bars(0, 0), 'crescendo')), { beats: 3 }).piece)).toEqual(['RH crescendo 0:0-1:0']);
  });

  it('core_09.AC111 opened from a chart the wedges are kept; two that share notes stand one after the other, and it is said', () => {
    const piece = ok(toggleWedgeBars(ok(toggleWedgeBars(scale(3), 'RH', bars(0, 0), 'crescendo')), 'RH', bars(1, 2), 'diminuendo'));
    const chart = toChart(piece, { id: 't' }), back = fromChart(chart);
    expect(back.ok && [lines(back.piece), back.warnings]).toEqual([lines(piece), []]);
    expect(editorPieceSchema.parse(JSON.parse(JSON.stringify(piece)))).toEqual(piece);
    const over = fromChart({ ...chart, directions: [{ track: 'rh', kind: 'crescendo', startTick: 0, endTick: 1920 }, { track: 'rh', kind: 'diminuendo', startTick: 960, endTick: 3840 }] });
    expect(over.ok && [lines(over.piece), over.warnings]).toEqual([['RH crescendo 0:0-0:1440', 'RH diminuendo 1:0-1:1440'], ['a diminuendo wedge over the notes of another one starts after it']]);
  });
});

describe('the marks of how a note is played (core_09.AC112)', () => {
  it('core_09.AC112 a mark on and off; one that says the opposite gives way, others stand together', () => {
    const piece = scale(1);
    let made = ok(toggleMark(piece, ref(piece, 0), 'staccato'));
    expect(toAbc(made)).toContain('.c2 d2');
    made = ok(toggleMark(made, ref(made, 0), 'accent'));
    expect(marksWritten(made, ref(made, 0))).toEqual(['staccato', 'accent']);
    expect(marksWritten(ok(toggleMark(made, ref(made, 0), 'marcato')), ref(made, 0))).toEqual(['staccato', 'marcato']);
    expect(ok(toggleMark(ok(toggleMark(made, ref(made, 0), 'accent')), ref(made, 0), 'staccato'))).toEqual(piece);
  });

  it('core_09.AC112 a chord has its marks on every note, also on one added later, and they go from all of them', () => {
    let piece = scale(1);
    piece = ok(toggleMark(piece, ref(piece, 0), 'accent'));
    piece = ok(placeNote(piece, { hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'G', octave: 5 }));
    expect(toChart(piece, { id: 't' }).notes.slice(0, 2).map((n) => n.articulations)).toEqual([['accent'], ['accent']]);
    expect(ok(toggleMark(piece, ref(piece, 1), 'accent')).notes.some((n) => n.marks)).toBe(false);
  });

  it('core_09.AC112 the marks stay on a chord whose first note is taken away', () => {
    const struck = ok(toggleMark(scale(1), ref(scale(1), 0), 'accent'));
    const chord = ok(placeNote(struck, { hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'G', octave: 5 }));
    expect(marksWritten(ok(removeNote(chord, ref(struck, 0))), ref(struck, 0))).toEqual(['accent']);
  });

  it('core_09.AC112 a staccato on the first note of a slur is written so that the piece opens again', () => {
    const slurred = ok(arcInto(scale(1), ref(scale(1), 0), ref(scale(1), 2)));
    expect(toAbc(ok(toggleMark(slurred, ref(slurred, 0), 'staccato')))).toContain('(.c2');
  });

  it('core_09.AC112 none on the second note of a tie; one there before the tie is kept, not written', () => {
    let piece = ok(placeNote({ ...scale(1), bars: 2 }, { hand: 'RH', bar: 1, start: 0, length: 'quarter', step: 'F', octave: 5 }));
    piece = ok(toggleMark(piece, ref(piece, 4), 'staccato'));
    const tied = ok(toggleTie(piece, ref(piece, 3)));
    expect(marksWritten(tied, ref(tied, 4))).toEqual([]);
    expect(toggleMark(tied, ref(tied, 4), 'accent')).toEqual({ ok: false, reason: 'mark-tie' });
    expect(marksWritten(ok(toggleTie(tied, ref(tied, 3))), ref(piece, 4))).toEqual(['staccato']);
  });

  it('core_09.AC112 a chord that holds one key over a tie and strikes another takes a mark, and keeps it when the piece is opened and written again', () => {
    const chart = chartFromAbc('C2 D2- | .[DF]4 | E4 |'), back = fromChart(chart);
    if (!back.ok) throw new Error('not opened');
    expect(toChart(back.piece, { id: 't' }).notes.map((n) => n.articulations ?? [])).toEqual([[], [], [], ['staccato'], []]);
    const held = back.piece.notes.find((n) => n.marks)!;
    expect(marksWritten(ok(toggleMark(back.piece, held, 'accent')), held)).toEqual(['staccato', 'accent']);
  });

  it('core_09.AC113 a fermata on the second note of a tie stays when a piece is opened and written again, and can be taken away', () => {
    const chart = chartFromAbc('C2 D2- | !fermata!D4 | E4 |'), back = fromChart(chart);
    if (!back.ok) throw new Error('not opened');
    const again = toChart(back.piece, { id: 't' });
    expect(again.notes.map((n) => [n.tieNext ?? false, n.articulations ?? []])).toEqual([[false, []], [true, []], [false, ['fermata']], [false, []]]);
    expect(fermataHolds(again)).toEqual(fermataHolds(chart));
    expect(toAbc(back.piece)).toContain('!fermata!');
    const held = back.piece.notes.find((n) => n.marks)!;
    expect(marksWritten(ok(toggleMark(back.piece, held, 'fermata')), held)).toEqual([]);
    expect(toggleMark(ok(toggleMark(back.piece, held, 'fermata')), held, 'fermata')).toEqual({ ok: false, reason: 'mark-tie' });
  });

  it('core_09.AC112 over the bars: on every note of the hand, and off again only when all of them have it', () => {
    const piece = scale(2), one = ok(toggleMark(piece, ref(piece, 1), 'staccato'));
    const all = ok(toggleMarkBars(one, 'RH', bars(0, 0), 'staccato'));
    expect(all.notes.map((n) => n.marks?.length ?? 0)).toEqual([1, 1, 1, 1, 0, 0, 0, 0]);
    expect([markOverBars(one, 'RH', bars(0, 0), 'staccato'), markOverBars(all, 'RH', bars(0, 0), 'staccato')]).toEqual([false, true]);
    expect(ok(toggleMarkBars(all, 'RH', bars(0, 0), 'staccato'))).toEqual(piece);
  });

  it('core_09.AC112 opened from a chart the marks are kept with nothing left out', () => {
    const piece = ok(toggleMark(scale(1), ref(scale(1), 2), 'fermata')), back = fromChart(toChart(piece, { id: 't' }));
    expect(back.ok && [back.piece.notes[2]!.marks, back.warnings]).toEqual([['fermata'], []]);
  });
});
