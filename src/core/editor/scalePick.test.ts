// Covers ft_1_02g.AC9, ft_1_02g.AC11, ft_1_02g.AC12, ft_1_02g.AC13. A passage at twice or half its lengths, signs as in the key, the rest of a hand.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { emptyPiece, refKey, type EditorNote, type EditorPiece } from './model';
import { shiftBeat } from './movePick';
import { curvesLost, restOfHand, setKeySigns } from './pick';
import { scaleNotes } from './scalePick';

const note = (over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'LH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 3, alter: 0, ...over });
const piece = (notes: EditorNote[], over: Partial<EditorPiece> = {}): EditorPiece => ({ ...emptyPiece({ title: 'Test', hands: 'both', beats: 4, bars: 4 }), notes, ...over });
const at = (p: EditorPiece) => p.notes.map((n) => `${n.hand}${n.bar}:${n.start}${n.step} ${n.length}`).sort();
const made = (edit: ReturnType<typeof scaleNotes>) => { if (!edit.ok) throw new Error(edit.reason); return edit; };

describe('ft_1_02g.AC11 a passage at twice or half its lengths', () => {
  const tune = [note(), note({ start: 480, step: 'D' }), note({ start: 960, step: 'E', length: 'half' }), note({ hand: 'RH', octave: 5 })];

  it('ft_1_02g.AC11 halves lengths and distances from the first note, and doubled again it is as it was', () => {
    const p = piece(tune);
    const half = made(scaleNotes(p, p.notes.filter((n) => n.hand === 'LH'), 0.5));
    expect(at(half.piece)).toEqual(['LH0:0C eighth', 'LH0:240D eighth', 'LH0:480E quarter', 'RH0:0C quarter']);
    expect(at(made(scaleNotes(half.piece, half.notes, 2)).piece)).toEqual(at(p));
  });

  it('ft_1_02g.AC11 twice as long goes on over the bar line and gets the bars it needs', () => {
    const p = piece([note(), note({ bar: 3, start: 960, step: 'G' })]);
    const next = made(scaleNotes(p, p.notes, 2)).piece;
    expect(at(next)).toEqual(['LH0:0C half', 'LH7:0G half']);
    expect(next.bars).toBe(8);
    const long = piece([note(), note({ bar: 20 })], { bars: 22 });
    expect(scaleNotes(long, long.notes, 2)).toMatchObject({ ok: false, reason: 'bars-full', at: [{ bar: 20 }] });
  });

  it('ft_1_02g.AC11 picked bars keep the silence before their first note in the same proportion', () => {
    const p = piece([note({ bar: 1, start: 960 })]);
    expect(at(made(scaleNotes(p, p.notes, 0.5, 1)).piece)).toEqual(['LH1:480C eighth']);
  });

  it('ft_1_02g.AC11 with a pick-up the last bar, cut short by it, gets the bar that makes it whole', () => {
    const p = piece([note({ bar: 1 }), note({ bar: 2, start: 480, step: 'D' })], { pickup: 1 });
    const next = made(scaleNotes(p, p.notes, 2)).piece;
    expect([next.bars, at(next)]).toEqual([5, ['LH1:0C half', 'LH3:960D half']]);
  });

  it('ft_1_02g.AC9 a line that would leave out a note that stays refuses the change', () => {
    const notes = [note(), note({ start: 1200, step: 'D', length: 'eighth' }), note({ bar: 1, step: 'E' })];
    const p = piece(notes, { octaves: [{ hand: 'LH', kind: '8vb', from: { bar: 0, start: 0 }, to: { bar: 1, start: 0 } }] });
    expect(scaleNotes(p, [notes[0]!, notes[2]!], 0.5)).toMatchObject({ ok: false, reason: 'line-over' });
  });

  it('ft_1_02g.AC11 one head takes its chord along', () => {
    const p = piece([note(), note({ step: 'E' })]);
    expect(at(made(scaleNotes(p, [p.notes[0]!], 2)).piece)).toEqual(['LH0:0C half', 'LH0:0E half']);
  });

  it('ft_1_02g.AC11 is refused whole where a length or a start does not exist, or a note is in the way', () => {
    const short = piece([note({ length: 'sixteenth' }), note({ start: 480 })]);
    expect(scaleNotes(short, short.notes, 0.5)).toMatchObject({ ok: false, reason: 'no-length', at: [{ start: 0 }] });
    const odd = piece([note({ length: 'eighth' }), note({ start: 360, length: 'eighth' })]);
    expect(scaleNotes(odd, odd.notes, 0.5)).toMatchObject({ ok: false, reason: 'no-length', at: [{ start: 360 }] });
    const whole = piece([note({ length: 'whole' })]);
    expect(scaleNotes(whole, whole.notes, 2)).toMatchObject({ ok: false, reason: 'no-length' });
    const p = piece(tune);
    expect(scaleNotes(p, [p.notes[0]!], 2)).toMatchObject({ ok: false, reason: 'no-room', at: [{ start: 480 }] });
    expect(scaleNotes(p, [note({ start: 480, step: 'D' }), note({ start: 960, step: 'E' })], 2)).toMatchObject({ ok: false, reason: 'bar-cross' });
  });

  it('ft_1_02g.AC11 a slur and a tie over the passage stay with it', () => {
    const p = piece([note(), note({ start: 480, step: 'D', tieNext: true }), note({ start: 960, step: 'D' })], { slurs: [{ hand: 'LH', from: { bar: 0, start: 0 }, to: { bar: 0, start: 960 } }] });
    const next = made(scaleNotes(p, p.notes, 0.5)).piece;
    expect(next.slurs).toEqual([{ hand: 'LH', from: { bar: 0, start: 0 }, to: { bar: 0, start: 480 } }]);
    expect(next.notes.map((n) => !!n.tieNext)).toEqual([false, true, false]);
  });

  it('ft_1_02g.AC11 no note that is not picked changes', async () => {
    const p = piece([0, 1, 2].flatMap((bar) => [note({ bar }), note({ bar, step: 'E' }), note({ bar, start: 960, step: 'G' }), note({ bar, hand: 'RH', octave: 5, start: 480 })]));
    let done = 0;
    await fc.assert(fc.property(fc.subarray(p.notes, { minLength: 1 }), fc.constantFrom(2 as const, 0.5 as const), (refs, factor) => {
      const edit = scaleNotes(p, refs, factor);
      if (!edit.ok) return;
      done++;
      const chords = new Set(refs.map((n) => `${n.hand}${n.bar}:${n.start}`));
      for (const n of p.notes.filter((x) => !chords.has(`${x.hand}${x.bar}:${x.start}`))) expect(edit.piece.notes).toContainEqual(n);
      expect(edit.piece.notes).toHaveLength(p.notes.length);
    }));
    expect(done).toBeGreaterThan(20);
  });
});

describe('ft_1_02g.AC12 signs as in the key', () => {
  it('ft_1_02g.AC12 each picked note takes the sign of the key its bar is in, and no other note', () => {
    const p = piece([note({ step: 'F' }), note({ start: 480, step: 'C', alter: 1 }), note({ bar: 2, step: 'B' }), note({ start: 960, step: 'F' })], { fifths: 1, keys: [{ bar: 2, fifths: -1, mode: 'major' }] });
    const edit = made(setKeySigns(p, p.notes.filter((n) => n.start < 960)));
    expect(edit.piece.notes.map((n) => [n.step, n.alter])).toEqual([['F', 1], ['C', 0], ['F', 0], ['B', -1]]);
  });
});

describe('ft_1_02g.AC12 what hangs on the pitch', () => {
  it('ft_1_02g.AC12 a grace note takes the sign too; a tie or slur that ends with it is named', () => {
    const graced = piece([note({ step: 'G', grace: { step: 'F', octave: 3, alter: 0, slash: true } })], { fifths: 1 });
    expect(made(setKeySigns(graced, graced.notes)).piece.notes[0]!.grace?.alter).toBe(1);
    const tied = piece([note({ step: 'F', alter: 1, tieNext: true }), note({ start: 480, step: 'F', alter: 1 })]);
    expect(curvesLost(tied, made(setKeySigns(tied, [tied.notes[0]!])).piece)).toMatchObject([{ start: 0 }]);
    expect(curvesLost(tied, made(setKeySigns(tied, tied.notes)).piece)).toEqual([]);
    const slurred = piece([note({ step: 'F' }), note({ start: 480, step: 'F', alter: 1 })], { slurs: [{ hand: 'LH', from: { bar: 0, start: 0 }, to: { bar: 0, start: 480 } }] });
    expect(curvesLost(slurred, made(setKeySigns(slurred, slurred.notes)).piece)).toMatchObject([{ start: 0 }, { start: 480 }]);
  });
});

describe('ft_1_02g.AC13 the rest of a hand', () => {
  it('ft_1_02g.AC13 from a note to the end of its hand; moved a beat later a beat is put in, and the other hand waits', () => {
    const p = piece([note(), note({ start: 480, step: 'D' }), note({ start: 1440, step: 'E' }), note({ bar: 1, step: 'F' }), note({ hand: 'RH', bar: 1, octave: 5 })]);
    const rest = restOfHand(p, p.notes.find((n) => n.step === 'D')!);
    expect(rest.map(refKey)).toHaveLength(3);
    expect(at(made(shiftBeat(p, rest, 1)).piece)).toEqual(['LH0:0C quarter', 'LH0:960D quarter', 'LH1:0E quarter', 'LH1:480F quarter', 'RH1:0C quarter']);
  });
});
