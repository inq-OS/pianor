// Covers core_09.AC105, core_09.AC106: grace groups and ornament signs in the editor.
import { describe, expect, it } from 'vitest';
import { toAbc } from './abc';
import { toChart } from './chart';
import { graceFromKey, removeGrace, setGraces } from './graces';
import { emptyPiece, gracesOf, pieceProblem, placeNote, type Edit, type EditorNote, type EditorPiece } from './model';
import { ornamentNeighbours, ornamentWritten, toggleOrnament } from './ornaments';
import { toggleTie } from './ties';

const ok = (edit: Edit): EditorPiece => {
  if (!edit.ok) throw new Error(`refused: ${edit.reason}`);
  return edit.piece;
};
const note = (over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'E', octave: 4, alter: 0, ...over });
const base = (...notes: Partial<EditorNote>[]): EditorPiece => notes.reduce<EditorPiece>((p, n) => ok(placeNote(p, note(n))), emptyPiece({ title: 'Signs', hands: 'RH', beats: 4, bars: 2 }));
const at = (step: EditorNote['step'], alter: -1 | 0 | 1 = 0) => ({ step, octave: 4, alter });

describe('a group of grace notes (core_09.AC105)', () => {
  it('core_09.AC105 each pitch picked comes after those before it, up to four; one alone has the slash, a group none', () => {
    let p = ok(graceFromKey(base({}), note(), 60));
    expect(p.notes[0]!.grace).toMatchObject({ step: 'C', slash: true });
    p = ok(graceFromKey(p, note(), 62));
    expect(gracesOf(p.notes[0]!).map((g) => g.step)).toEqual(['C', 'D']);
    expect(p.notes[0]!.grace!.slash).toBe(false);
    expect(toAbc(p)).toContain('{CD}E2');
    p = ok(graceFromKey(ok(graceFromKey(p, note(), 60)), note(), 62));
    expect(graceFromKey(p, note(), 60)).toEqual({ ok: false, reason: 'grace-full' });
    expect(pieceProblem(p)).toBeNull();
  });

  it('core_09.AC105 the last one is taken away first, down to a single slashed one and then none', () => {
    const two = ok(setGraces(base({}), note(), [at('C'), at('D')], false));
    const one = ok(removeGrace(two, note()));
    expect([gracesOf(one.notes[0]!).map((g) => g.step), one.notes[0]!.grace!.slash]).toEqual([['C'], true]);
    expect(ok(removeGrace(one, note()))).toEqual(base({}));
    // what is left would be the note's own key: the group goes whole
    expect(ok(removeGrace(ok(setGraces(base({}), note(), [at('E'), at('D')], false)), note()))).toEqual(base({}));
  });

  it('core_09.AC105 refuses one key twice in a row, and the note\'s own key just before it', () => {
    expect(setGraces(base({}), note(), [at('D'), at('D')], false)).toEqual({ ok: false, reason: 'grace-pitch' });
    expect(setGraces(base({}), note(), [at('D'), at('E')], false)).toEqual({ ok: false, reason: 'grace-pitch' });
  });
});

describe('an ornament sign on a note (core_09.AC106)', () => {
  it('core_09.AC106 is set, changed for another and taken away by the same sign', () => {
    const trill = ok(toggleOrnament(base({}), note(), 'trill'));
    expect(toAbc(trill)).toContain('!trill!E2');
    const turn = ok(toggleOrnament(trill, note(), 'turn'));
    expect(toChart(turn, { id: 'own-turn' }).ornaments).toMatchObject([{ kind: 'turn', upper: { midi: 65 }, lower: { midi: 62 } }]);
    expect(ok(toggleOrnament(turn, note(), 'turn'))).toEqual(base({}));
  });

  it('core_09.AC106 the notes beside it take the key of the bar and the accidentals written before it in the bar', () => {
    const p = { ...base({ step: 'F', alter: 1 }, { start: 480 }, { bar: 1 }), keys: [{ bar: 1, fifths: -1, mode: 'major' as const }] };
    expect(ornamentNeighbours(p, note({ start: 480 }), 'trill').upper).toEqual(at('F', 1));
    expect(ornamentNeighbours(p, note({ bar: 1 }), 'trill').upper).toEqual(at('F'));
    expect(ornamentNeighbours({ ...p, fifths: 2 }, note({ start: 480, step: 'D' }), 'turn')).toEqual({ upper: at('E'), lower: at('C', 1) });
  });

  it('core_09.AC106 refuses a chord, the second note of a tie and a note beside it that is the same key', () => {
    expect(toggleOrnament(base({}, { step: 'G' }), note(), 'trill')).toEqual({ ok: false, reason: 'ornament-chord' });
    const tied = ok(toggleTie(base({}, { start: 480 }), note()));
    expect(toggleOrnament(tied, note({ start: 480 }), 'trill')).toEqual({ ok: false, reason: 'ornament-tie' });
    const flat = base({ step: 'F', alter: -1 }, { start: 480 });
    expect(toggleOrnament(flat, note({ start: 480 }), 'trill')).toEqual({ ok: false, reason: 'ornament-pitch' });
    expect(toggleOrnament(flat, note({ start: 480 }), 'lowerMordent').ok).toBe(true);
  });

  it('core_09.AC106 a sign stays on a note that becomes a chord, unwritten, and is back when the note is single again', () => {
    const trill = ok(toggleOrnament(base({}), note(), 'trill'));
    const chord = ok(placeNote(trill, note({ step: 'G' })));
    expect(ornamentWritten(chord, chord.notes[0]!)).toBeNull();
    expect(toAbc(chord)).not.toContain('!trill!');
    expect(chord.notes[0]!.ornament).toBe('trill');
  });
});
