import { describe, expect, it } from 'vitest';
import { copyBars, cutBars, insertBars, replaceBars } from './bars';
import { keptPiece } from './clefs';
import { emptyPiece, MAX_BARS, trimBars, type EditorPiece } from './model';
import { rebar } from './rebar';
import { endingsAt, repeatAround } from './repeats';
import { roadAt, roadMarks, type RoadChoice } from './road';

const piece = (bars: number): EditorPiece => ({
  ...emptyPiece({ title: 'Way back', hands: 'RH', beats: 4, bars }),
  notes: Array.from({ length: bars }, (_, bar) => ({ hand: 'RH' as const, bar, start: 0, length: 'whole' as const, step: 'C' as const, octave: 4, alter: 0 as const })),
});
const eight = piece(8);
/** The signs as text, each with its bar. */
const shown = (p: EditorPiece) => roadMarks(trimBars(keptPiece(p))).map((m) => `${m.sign} ${m.bar}`).join(', ');
/** The piece after these presses, kept as the piece maker keeps it. */
const press = (p: EditorPiece, ...presses: [RoadChoice, number][]): EditorPiece => presses.reduce((now, [choice, bar]) => {
  const edit = roadAt(now, choice, bar);
  if (typeof edit === 'string') throw new Error(edit);
  return keptPiece(edit.piece);
}, p);

describe('core_09.AC118 D.C. and D.S. in the piece maker', () => {
  it('each press leaves a way that can be played: the D.C. comes with the first sign and its words follow', () => {
    expect(shown(press(eight, ['back', 3]))).toBe('D.C. 7');
    expect(shown(press(eight, ['fine', 3]))).toBe('fine 3, D.C. al Fine 7');
    expect(shown(press(eight, ['fine', 3], ['segno', 2]))).toBe('segno 2, fine 3, D.S. al Fine 7');
    expect(shown(press(eight, ['segno', 2]))).toBe('segno 2, D.S. 7');
  });

  it('To Coda and the coda come together: the coda after the music, the To Coda as late as it can', () => {
    expect(shown(press(eight, ['toCoda', 3]))).toBe('toCoda 3, D.C. al Coda 7, coda 8');
    expect(shown(press(eight, ['coda', 6]))).toBe('toCoda 4, D.C. al Coda 5, coda 6');
    expect(shown(press(eight, ['coda', 6], ['toCoda', 1], ['segno', 1]))).toBe('segno 1, toCoda 1, D.S. al Coda 5, coda 6');
    // a bar is left for the coda past the last one, and one for the D.C.
    expect(shown(press(piece(MAX_BARS), ['toCoda', 3]))).toBe(`toCoda 3, D.C. al Coda ${MAX_BARS - 2}, coda ${MAX_BARS - 1}`);
  });

  it('a sign moves to the bar pressed and goes where it stands; a Fine and a coda take each other away; the D.C. takes all away', () => {
    const back = press(eight, ['fine', 3], ['segno', 1]);
    expect(shown(press(back, ['fine', 4]))).toBe('segno 1, fine 4, D.S. al Fine 7');
    expect(shown(press(back, ['fine', 3]))).toBe('segno 1, D.S. 7');
    expect(shown(press(back, ['toCoda', 3]))).toBe('segno 1, toCoda 3, D.S. al Coda 7, coda 8');
    expect(shown(press(press(eight, ['coda', 6]), ['toCoda', 4]))).toBe('D.C. 7');
    expect(press(back, ['back', 5]).road).toBeUndefined();
  });

  it('tells which signs come and go: words that change where they stand are no sign that goes', () => {
    const edit = roadAt(press(eight, ['fine', 3]), 'fine', 5);
    expect(edit).toMatchObject({ stands: false, added: [{ sign: 'fine', bar: 5 }], gone: [{ sign: 'fine', bar: 3 }] });
    expect(roadAt(press(eight, ['back', 0]), 'segno', 2)).toMatchObject({ added: [{ sign: 'segno', bar: 2 }, { sign: 'D.S.', bar: 8 }], gone: [], reworded: [{ sign: 'D.C.', bar: 8 }] });
    expect(roadAt(press(eight, ['back', 0]), 'back', 2)).toMatchObject({ stands: true, added: [], gone: [{ sign: 'D.C.', bar: 8 }] });
  });

  it('says why a sign cannot stand at a bar', () => {
    expect(roadAt(press(eight, ['fine', 3]), 'segno', 5)).toBe('order');
    expect(roadAt(press(eight, ['segno', 3]), 'fine', 1)).toBe('order');
    expect(roadAt(eight, 'coda', 1)).toBe('early');
    expect(roadAt(repeatAround(eight, 3, 5), 'coda', 4)).toBe('repeat');
    const ends = endingsAt(repeatAround(eight, 0, 3), 3, MAX_BARS);
    if (!ends || typeof ends === 'string') throw new Error('no endings');
    expect(roadAt(ends.piece, 'fine', 3)).toBe('ending');
    expect(shown(press(ends.piece, ['fine', 4]))).toBe('fine 4, D.C. al Fine 7');
    expect(roadAt(piece(MAX_BARS), 'fine', MAX_BARS - 1)).toBe('room');
    // the beats a pick-up takes are left out by the last bar only
    const pickup = { ...eight, pickup: 1 };
    expect([roadAt(pickup, 'segno', 2), roadAt(pickup, 'toCoda', 2), roadAt(pickup, 'coda', 5)]).toEqual(['pickup', 'pickup', 'pickup']);
    expect(roadAt(pickup, 'fine', 3)).toMatchObject({ stands: false });
  });

  it('bars written over that leave no bar for the signs are refused; with no music left the way back goes', () => {
    const full = press(piece(MAX_BARS - 1), ['fine', MAX_BARS - 2]);
    expect(shown(full)).toBe(`fine ${MAX_BARS - 2}, D.C. al Fine ${MAX_BARS - 1}`);
    expect(replaceBars(full, { from: MAX_BARS - 2, to: MAX_BARS - 2 }, copyBars(eight, { from: 0, to: 1 }))).toEqual({ ok: false, reason: 'bars-full' });
    const all = press(eight, ['fine', 3]);
    expect(cutBars(all, { from: 0, to: all.bars - 1 }).piece.road).toBeUndefined();
  });

  it('a sign taken away and put back is the piece that was saved', () => {
    const saved = press(eight, ['segno', 1], ['fine', 3]);
    expect(JSON.stringify(press(saved, ['segno', 1], ['segno', 1]).road)).toBe(JSON.stringify(saved.road));
  });

  it('a Fine on the last bar written leaves a bar to go on in, and the D.C. follows the music', () => {
    const fine = press(piece(4), ['fine', 3]);
    expect(shown(fine)).toBe('fine 3, D.C. al Fine 4');
    expect(shown({ ...piece(7), road: fine.road! })).toBe('fine 3, D.C. al Fine 6');
  });

  it('the signs stay with their bars when bars are put in, cut or written over', () => {
    const back = press(eight, ['segno', 1], ['toCoda', 3], ['coda', 6]);
    const clip = copyBars(eight, { from: 0, to: 1 });
    const inserted = insertBars(back, 1, clip);
    expect(inserted.ok && shown(inserted.piece)).toBe('segno 3, toCoda 5, D.S. al Coda 7, coda 8');
    expect(shown(cutBars(back, { from: 0, to: 0 }).piece)).toBe('segno 0, toCoda 2, D.S. al Coda 4, coda 5');
    // the bar of a sign takes it along, and of the coda and the To Coda both
    expect(shown(cutBars(back, { from: 1, to: 1 }).piece)).toBe('toCoda 2, D.C. al Coda 4, coda 5');
    expect(shown(cutBars(back, { from: 6, to: 6 }).piece)).toBe('segno 1, D.S. 6');
    const same = replaceBars(back, { from: 3, to: 4 }, clip), longer = replaceBars(back, { from: 3, to: 3 }, clip);
    expect(same.ok && shown(same.piece)).toBe(shown(back));
    expect(longer.ok && shown(longer.piece)).toBe('segno 1, toCoda 4, D.S. al Coda 6, coda 7');
  });

  it('in another time a sign stays where a bar line still is and goes where there is none', () => {
    // bar 4 of 4/4 ends where bar 8 of 2/4 does; in 3/4 no bar line stands at the end of bar 2
    expect(shown(rebar(press(eight, ['segno', 2], ['fine', 3]), { beats: 2 }, 0).piece)).toBe('segno 4, fine 7, D.S. al Fine 15');
    expect(shown(rebar(press(eight, ['fine', 2]), { beats: 3 }, 0).piece)).toBe('fine 3, D.C. al Fine 10');
    expect(shown(rebar(press(eight, ['fine', 1]), { beats: 3 }, 0).piece)).toBe('D.C. 10');
    // the last bar of a stretch, filled up to its line
    const mixed = { ...eight, meters: [{ bar: 4, beats: 3 as const }], notes: eight.notes.map((n) => (n.bar < 4 ? n : { ...n, length: 'dottedHalf' as const })) };
    expect(shown(rebar(press(mixed, ['fine', 3]), { beats: 3 }, 0).piece)).toBe('fine 5, D.C. al Fine 9');
  });

  it('a repeat or an ending put round a sign takes away what can no longer be played', () => {
    expect(shown(keptPiece(repeatAround(press(eight, ['fine', 3], ['coda', 6]), 4, 7)))).toBe('D.C. 7');
    expect(keptPiece(repeatAround(press(eight, ['coda', 6]), 4, 7)).road).toEqual({});
    // signs of a changed file that lead nowhere
    expect(shown({ ...eight, road: { segno: 6, fine: 2 } })).toBe('fine 2, D.C. al Fine 7');
    expect(shown({ ...eight, road: { toCoda: 2 } })).toBe('D.C. 7');
  });
});
