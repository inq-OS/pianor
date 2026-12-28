// Covers core_09.AC114 (clef changes in the piece maker).
import { describe, expect, it } from 'vitest';
import { toAbc } from './abc';
import { clearBars, copyBars, cutBars, insertBars, insertBlankBars, replaceBars } from './bars';
import { withMetersPerBar } from './changes';
import { toChart } from './chart';
import { changeStandsAt, clefAt, clefStart, clefsWritten, keptPiece, turnClef, turnClefBars } from './clefs';
import { fromChart } from './fromChart';
import { pasteHand } from './handBars';
import { hitTest } from './hitTest';
import { cursorAt, cursorKept, moveInTime, otherStaff } from './keyCursor';
import { editorPieceSchema, emptyPiece, fitBars, placeNote, removeNote, setLength, setPickup, wholeFirstBar, type Edit, type EditorHand, type EditorPiece } from './model';
import { shiftNotes, toOtherHand } from './movePick';
import { withFixes } from './photoFix';
import { rebar } from './rebar';
import { drawnWhileWriting, editorStaff, shadowsFor } from './staff';
import { octaveInto } from './octaves';
import { clefPreview } from '../layout/clefPreview';

const ok = (edit: Edit): EditorPiece => {
  if (!edit.ok) throw new Error(edit.reason);
  return edit.piece;
};
/** Quarters of one letter, C4 in the right hand and C3 in the left, in every bar. */
function quarters(bars: number, hand: EditorHand = 'RH'): EditorPiece {
  let piece = emptyPiece({ title: 'T', hands: 'both', beats: 4, bars });
  for (let bar = 0; bar < bars; bar++) for (let i = 0; i < 4; i++) piece = ok(placeNote(piece, { hand, bar, start: i * 480, length: 'quarter', step: 'C', octave: hand === 'RH' ? 4 : 3 }));
  return piece;
}
const rh = (bar: number, start = 0) => ({ hand: 'RH' as const, bar, start });
const list = (piece: EditorPiece) => clefsWritten(piece).map((c) => `${c.hand} ${c.bar}:${c.start} ${c.clef}`);
const chartOf = (piece: EditorPiece) => toChart(piece, { id: 'x' });
const SCREEN = { width: 1200, height: 700 };

describe('core_09.AC114 clef changes in the piece maker', () => {
  it('writes the other clef from a note on, keeps every note as it sounds, and the same press takes it away', () => {
    const piece = quarters(4), turned = turnClef(piece, rh(1, 960));
    expect(list(turned)).toEqual(['RH 1:960 bass']);
    expect(turned.notes).toEqual(piece.notes);
    expect(clefAt(turned, rh(1, 480))).toBe('treble');
    expect(clefAt(turned, rh(3))).toBe('bass');
    expect(turnClef(turned, rh(1, 960))).toEqual(piece);
  });

  it('holds to the next change, which is gone when it says the clef already in force', () => {
    const over = turnClefBars(quarters(4), 'RH', { from: 1, to: 2 });
    expect(list(over)).toEqual(['RH 1:0 bass', 'RH 3:0 treble']);
    // earlier: the bass clef joins the bars that have it
    expect(list(turnClef(over, rh(0, 960)))).toEqual(['RH 0:960 bass', 'RH 3:0 treble']);
    // the first change away takes the one back with it
    expect(turnClef(over, rh(1)).clefs).toBeUndefined();
    expect(turnClefBars(over, 'RH', { from: 1, to: 2 }).clefs).toBeUndefined();
    // a stretch inside: back in the treble clef for one bar, then on in the bass clef
    expect(list(turnClefBars(turnClef(quarters(4), rh(0)), 'RH', { from: 1, to: 1 }))).toEqual(['RH 0:0 bass', 'RH 1:0 treble', 'RH 2:0 bass']);
  });

  it('a hand may start in the other clef: it is the clef of the staff, not a change', () => {
    const piece = turnClef(quarters(2, 'LH'), { hand: 'LH', bar: 0, start: 0 });
    expect(chartOf(piece).tracks.map((t) => t.clef)).toEqual(['treble', 'treble']);
    expect(chartOf(piece).clefChanges).toBeUndefined();
    expect(toAbc(piece)).toContain('V:LH clef=treble');
    expect(clefStart(piece, { hand: 'LH', bar: 1, start: 0 })).toEqual({ hand: 'LH', bar: 0, start: 0 });
  });

  it('stands before a note or a rest: in a rest at its start, inside a note grown over it before the next one, past the end nowhere', () => {
    let piece = ok(placeNote(emptyPiece({ title: 'T', hands: 'both', beats: 4, bars: 2 }), { hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 4 }));
    expect(list(turnClef(piece, rh(1, 960)))).toEqual(['RH 1:0 bass']);
    piece = ok(placeNote(piece, { hand: 'RH', bar: 0, start: 480, length: 'quarter', step: 'D', octave: 4 }));
    const turned = turnClef(piece, rh(0, 480));
    const gone = ok(removeNote(turned, { ...rh(0, 480), step: 'D', octave: 4 }));
    const grown = ok(setLength(gone, { ...rh(0), step: 'C', octave: 4 }, 'half'));
    expect(list(grown)).toEqual(['RH 0:960 bass']);
    const whole = ok(setLength(gone, { ...rh(0), step: 'C', octave: 4 }, 'whole'));
    expect(list(whole)).toEqual(['RH 1:0 bass']);
    expect(list({ ...whole, bars: 1 })).toEqual([]);
  });

  it('goes with its bars: cut, copied, pasted, inserted and emptied', () => {
    const piece = turnClefBars(quarters(6), 'RH', { from: 2, to: 3 });
    expect(list(cutBars(piece, { from: 0, to: 0 }).piece)).toEqual(['RH 1:0 bass', 'RH 3:0 treble']);
    // the bars in the bass clef cut out: nothing changes any more
    expect(cutBars(piece, { from: 2, to: 3 }).piece.clefs).toBeUndefined();
    expect(list(ok(insertBars(piece, 0, copyBars(piece, { from: 2, to: 2 }))))).toEqual(['RH 0:0 bass', 'RH 1:0 treble', 'RH 3:0 bass', 'RH 5:0 treble']);
    // copied bars in the treble clef stay so inside the bass clef
    expect(list(ok(insertBars(piece, 3, copyBars(piece, { from: 0, to: 0 }))))).toEqual(['RH 2:0 bass', 'RH 3:0 treble', 'RH 4:0 bass', 'RH 5:0 treble']);
    expect(list(ok(replaceBars(piece, { from: 2, to: 2 }, copyBars(piece, { from: 0, to: 0 }))))).toEqual(['RH 3:0 bass', 'RH 4:0 treble']);
    // empty bars go on in the clef before them
    expect(list(ok(insertBlankBars(piece, 3, 1)))).toEqual(['RH 2:0 bass', 'RH 5:0 treble']);
    expect(list(ok(insertBlankBars(turnClef(piece, rh(0)), 0, 1)))).toEqual(['RH 0:0 bass', 'RH 5:0 treble']);
    expect(list(clearBars(piece, { from: 2, to: 3 }))).toEqual(['RH 2:0 bass', 'RH 4:0 treble']);
    // a bar with only a clef change stays for its music
    expect(fitBars(turnClef(emptyPiece({ title: 'T', hands: 'both', beats: 4, bars: 8 }), rh(6))).bars).toBe(7);
  });

  it('stays before its note in another time, and in a piece that gets or loses a pick-up; the first clef stays the first', () => {
    const piece = turnClef(turnClef(quarters(4), rh(0)), rh(1, 480));
    expect(list(rebar(piece, { beats: 3 }).piece)).toEqual(['RH 0:0 bass', 'RH 1:960 treble']);
    let late = emptyPiece({ title: 'T', hands: 'both', beats: 4, bars: 2 });
    late = ok(placeNote(late, { hand: 'RH', bar: 0, start: 1440, length: 'quarter', step: 'C', octave: 4 }));
    const up = ok(setPickup(turnClef(turnClef(late, rh(0)), rh(0, 1440)), 2));
    expect(list(up)).toEqual(['RH 0:0 bass', 'RH 0:480 treble']);
    expect(list(wholeFirstBar(up))).toEqual(['RH 0:0 bass', 'RH 0:1440 treble']);
    // bars of several times: the later changes keep their bars
    expect(list(withMetersPerBar(piece, [{ beats: 4 }, { beats: 4 }, { beats: 3 }, { beats: 3 }]))).toEqual(['RH 0:0 bass', 'RH 1:480 treble']);
  });

  it('a change stays where it is printed when the notes round it go, so a note written there keeps the line it was clicked on', () => {
    const cleared = keptPiece(clearBars(turnClef(quarters(2), rh(0, 960)), { from: 0, to: 0 }));
    expect(list(cleared)).toEqual(['RH 0:0 bass']);
    const place = { ...rh(0), step: 'D' as const, octave: 3 };
    const next = keptPiece(ok(placeNote(cleared, { ...place, length: 'quarter' })));
    expect([clefAt(cleared, place), clefAt(next, place)]).toEqual(['bass', 'bass']);
    // nothing to settle: the same piece
    expect(keptPiece(next)).toBe(next);
  });

  it('bars copied in the treble clef before the piece had a clef change stay in it when pasted into the bass clef', () => {
    const plain = quarters(4), clip = copyBars(plain, { from: 0, to: 0 });
    expect(list(ok(insertBars(turnClefBars(plain, 'RH', { from: 1, to: 2 }), 2, clip)))).toEqual(['RH 1:0 bass', 'RH 2:0 treble', 'RH 3:0 bass', 'RH 4:0 treble']);
  });

  it('one hand\'s bars take their clefs along when copied, over as many bars as they fill; the other hand and the bars after keep theirs', () => {
    const piece = turnClefBars(turnClef(quarters(6), { hand: 'LH', bar: 0, start: 0 }), 'RH', { from: 0, to: 0 });
    const clip = copyBars(piece, { from: 0, to: 0, hands: ['RH'] });
    expect(list(ok(pasteHand(piece, 2, clip, 'RH', 2)))).toEqual(['RH 0:0 bass', 'LH 0:0 treble', 'RH 1:0 treble', 'RH 2:0 bass', 'RH 4:0 treble']);
    // on the other hand the notes stand in the clef that hand has there
    expect(list(ok(pasteHand(piece, 2, clip, 'LH')))).toEqual(list(piece));
    // both hands' bars over one hand's: that hand's clefs only
    expect(list(ok(pasteHand(quarters(6), 2, copyBars(piece, { from: 0, to: 0 }), 'RH')))).toEqual(['RH 2:0 bass', 'RH 3:0 treble']);
  });

  it('bars of one hand put in between leave the other hand in its own clef', () => {
    const left = turnClefBars(quarters(4), 'LH', { from: 1, to: 2 });
    const clip = { ...copyBars(emptyPiece({ title: 'T', hands: 'RH', beats: 4, bars: 4 }), { from: 0, to: 0 }) };
    expect(list(ok(insertBars(left, 2, clip)))).toEqual(['LH 1:0 treble', 'LH 4:0 bass']);
    expect(list(ok(replaceBars(left, { from: 1, to: 1 }, clip)))).toEqual(['LH 1:0 treble', 'LH 3:0 bass']);
  });

  it('notes moved in time or to the other hand leave the clefs where they stand, and keep their sound', () => {
    const piece = turnClefBars(quarters(4), 'RH', { from: 2, to: 3 }), last = piece.notes.filter((n) => n.bar === 1 && n.start === 1440);
    const alone = { ...piece, notes: [...piece.notes.filter((n) => n.bar < 2)] };
    const later = shiftNotes(alone, last, 480), over = toOtherHand(piece, last);
    if (!later.ok || !over.ok) throw new Error('refused');
    expect(list(keptPiece(later.piece))).toEqual(['RH 2:0 bass']);
    expect(list(keptPiece(over.piece))).toEqual(['RH 2:0 bass']);
    expect(later.piece.notes.find((n) => n.bar === 2)).toMatchObject({ step: 'C', octave: 4, start: 0 });
  });

  it('the cursor on an empty place keeps its line in the other clef, or goes to the middle one where that is off the keyboard; on a note it stays on it', () => {
    const empty = emptyPiece({ title: 'T', hands: 'both', beats: 4, bars: 4 }), turned = turnClef(empty, rh(0));
    expect(cursorKept(empty, turned, { ...rh(0), step: 'B', octave: 4 })).toMatchObject({ step: 'D', octave: 3 });
    expect(cursorKept(empty, turned, { ...rh(0), step: 'F', octave: 3 })).toMatchObject({ step: 'D', octave: 3 });
    const piece = quarters(1), on = { ...rh(0), step: 'C' as const, octave: 4 };
    expect(cursorKept(piece, turnClef(piece, rh(0)), on)).toEqual(on);
    // moved with a note into a place whose clef changed
    expect(cursorKept(empty, turnClef(piece, rh(0)), on)).toEqual(on);
  });

  it('knows a change from the first clef: only a change is taken away', () => {
    const piece = turnClef(turnClef(quarters(4), rh(0)), rh(2));
    expect([changeStandsAt(piece, rh(0)), changeStandsAt(piece, rh(1)), changeStandsAt(piece, rh(2))]).toEqual([false, false, true]);
  });

  it('is saved and read back, and a chart with clefs opens with them', () => {
    const piece = turnClef(turnClefBars(quarters(4, 'LH'), 'LH', { from: 1, to: 1 }), { hand: 'LH', bar: 3, start: 960 });
    expect(editorPieceSchema.parse(JSON.parse(JSON.stringify(piece)))).toEqual(piece);
    const back = fromChart(chartOf({ ...piece, hands: 'LH' }));
    expect(back.ok && back.warnings).toEqual([]);
    expect(back.ok && back.piece.clefs).toEqual(piece.clefs);
  });

  it('a hand the photo tool moves to its right clef is shown in it', () => {
    const read = turnClef(quarters(2), rh(0));
    expect(list(read)).toEqual(['RH 0:0 bass']);
    const right = withFixes(read, { fifths: null, clefs: { RH: 1, LH: 0 } }).piece;
    expect(right.clefs).toBeUndefined();
    expect(right.notes[0]).toMatchObject({ step: 'A', octave: 5 });
  });

  it('the staff is read in the clef of each place: a click, a shadow note and the keyboard cursor', () => {
    const piece = turnClefBars(ok(removeNote(quarters(3), { ...rh(1, 960), step: 'C', octave: 4 })), 'RH', { from: 1, to: 1 });
    const chart = chartOf(piece), layout = drawnWhileWriting(editorStaff(piece, chart, SCREEN), chart, piece);
    const staff = layout.systems[0]!.staves[0]!, x = layout.bars[1]!.columns!.find((c) => c.tick === 960)!.x;
    expect(hitTest(layout, chart, { x, y: (staff.topLineY + staff.bottomLineY) / 2 })).toMatchObject({ kind: 'place', clef: 'bass', bar: 1, start: 960, step: 'D', octave: 3 });
    // the clef itself is a thing to press
    const sign = layout.clefChanges![0]!;
    expect(hitTest(layout, chart, { x: sign.x + sign.w / 2, y: sign.y + sign.h / 2 })).toEqual({ kind: 'clef', trackId: 'rh', tick: 1920 });
    // C, the tonic: position 3 or 10 in the treble clef's lines, position 3 in the bass clef's
    expect(shadowsFor(piece, layout).find((s) => s.hand === 'RH' && s.bar === 1 && s.start === 960)?.position).toBe(3);
    const line = { ...rh(0, 1440), step: 'B' as const, octave: 4 };
    expect(moveInTime(piece, line, 1, 'quarter')).toEqual({ ...rh(1), step: 'D', octave: 3 });
    expect(cursorAt(piece, line, { bar: 2, start: 0 })).toEqual({ ...rh(2), step: 'B', octave: 4 });
    expect(otherStaff(piece, { ...rh(1), step: 'D', octave: 3 }, 'quarter')).toMatchObject({ hand: 'RH', step: 'G', octave: 3 });
    expect(otherStaff(piece, { ...rh(1), step: 'D', octave: 3 }, 'quarter', -1)).toMatchObject({ hand: 'RH', step: 'A', octave: 2 });
  });

  it('works under an octave line too: the line keeps the notes as printed, the clef as they sound', () => {
    const piece = quarters(2), first = { ...rh(0), step: 'C' as const, octave: 4 };
    const both = turnClef(ok(octaveInto(piece, first, first, '8va')), rh(0));
    expect(both.notes[0]).toMatchObject({ step: 'C', octave: 5 });
    expect(cursorAt(both, { ...rh(0), step: 'C', octave: 5 }, { bar: 0, start: 480 })).toMatchObject({ step: 'C', octave: 4 });
  });

  it('shows the clef and the heads on their new lines before it is written, and what goes', () => {
    const piece = quarters(4), at = (p: EditorPiece) => editorStaff(p, chartOf(p), SCREEN);
    const turned = turnClefBars(piece, 'RH', { from: 1, to: 1 });
    const shown = clefPreview(at(piece), chartOf(piece), chartOf(turned));
    expect(shown.added.map((c) => c.clef)).toEqual(['bass', 'treble']);
    expect(shown.gone).toEqual([]);
    expect(shown.heads).toHaveLength(4);
    // C4 from the ledger line under the treble staff to the one over the bass staff: twelve steps up
    const layout = at(piece), first = layout.notes.find((n) => chartOf(piece).notes[n.index]!.bar === 1)!;
    expect(shown.heads[0]!.y).toBeCloseTo(first.y - 6 * layout.staffSpace);
    const away = clefPreview(at(turned), chartOf(turned), chartOf(piece));
    expect(away.gone.map((c) => c.clef)).toEqual(['bass', 'treble']);
    // the first clef: the new one stands where the old one does
    const start = clefPreview(layout, chartOf(piece), chartOf(turnClef(piece, rh(0))));
    expect(start.added[0]).toMatchObject({ clef: 'bass', x: layout.clefs[0]!.x, scale: 1 });
  });
});
