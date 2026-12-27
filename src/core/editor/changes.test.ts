// Covers core_09.AC107, core_09.AC108: the key and the time of a piece from a bar on.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { keyAtBar, keyChanges, meterAtBar, meterChanges, metersPerBar, setKeyFrom, withKeysPerBar, withMetersPerBar } from './changes';
import { copyBars, replaceBars } from './bars';
import { barLength, emptyPiece, fitBars, setBars, trimBars, LENGTH_TICKS, pieceProblem, placeNote, setKey, tickOf, EDITOR_LENGTHS, type EditorMeter, type EditorNote, type EditorPiece } from './model';
import { rebar } from './rebar';
import { transposePiece } from './transpose';

const G = { fifths: 1, mode: 'major' as const }, F = { fifths: -1, mode: 'major' as const }, C = { fifths: 0, mode: 'major' as const };
const piece = (over: Partial<EditorPiece> = {}): EditorPiece => ({ ...emptyPiece({ title: 'Changes', hands: 'RH', beats: 4, bars: 8 }), ...over });
const q = (bar: number, start: number, over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'RH', bar, start, length: 'quarter', step: 'C', octave: 4, alter: 0, ...over });

describe('the key from a bar (core_09.AC107)', () => {
  it('core_09.AC107 holds to the next change, and the key before it again takes the change away', () => {
    const p = setKeyFrom(setKeyFrom(piece(), 2, G), 5, F);
    expect(p.keys).toEqual([{ bar: 2, ...G }, { bar: 5, ...F }]);
    expect([1, 2, 4, 5, 7].map((b) => keyAtBar(p, b).fifths)).toEqual([0, 1, 1, -1, -1]);
    expect(setKeyFrom(p, 2, C).keys).toEqual([{ bar: 5, ...F }]);
    expect(setKeyFrom(setKeyFrom(piece(), 2, G), 2, C)).toEqual(piece());
    // the piece's own key runs to the first change
    expect(setKey(p, 3, 'major')).toMatchObject({ fifths: 3, keys: p.keys });
  });

  it('core_09.AC107 a transposed piece moves every key by the same way, spelled with at most seven signs', () => {
    const p = { ...setKeyFrom(piece(), 1, { fifths: 5, mode: 'major' }), notes: [q(0, 0), q(1, 0, { step: 'B' })] };
    const up = transposePiece(p, 5, 'major');
    if (!up.ok) throw new Error('refused');
    expect(up.piece.keys).toEqual([{ bar: 1, fifths: -2, mode: 'major' }]);
    expect(up.piece.notes.map((n) => [n.step, n.alter])).toEqual([['B', 0], ['B', -1]]);
  });
});

describe('the bars at the end of a piece with changes (core_09.AC107, core_09.AC108)', () => {
  const p = piece({ keys: [{ bar: 5, ...G }], meters: [{ bar: 5, beats: 3 }] });

  it('core_09.AC107, core_09.AC108 a change with its bar gone does not come back with more bars', () => {
    expect(setBars(setBars(p, 4), 8)).toEqual(piece());
  });

  it('core_09.AC107, core_09.AC108 an empty bar with a change stays while writing, and is not saved with nothing after it', () => {
    expect(fitBars(p)).toMatchObject({ bars: 6, keys: p.keys, meters: p.meters });
    expect(trimBars({ ...p, notes: [q(0, 0)] })).toEqual({ ...piece({ notes: [q(0, 0)] }), bars: 1 });
  });

  it('core_09.AC107, core_09.AC108 pasting over the bars before a change on empty bars keeps the change', () => {
    const over = replaceBars(p, { from: 1, to: 2 }, copyBars(p, { from: 0, to: 1 }));
    expect(over.ok && over.piece).toMatchObject({ bars: 8, keys: p.keys, meters: p.meters });
  });

  it('core_09.AC107 a later key far round the circle still gets at most seven signs', () => {
    const far = transposePiece({ ...setKeyFrom(setKey(piece(), 6, 'major'), 1, { fifths: -7, mode: 'major' }), notes: [q(0, 0, { step: 'F', alter: 1 }), q(1, 0, { step: 'C', alter: -1 })] }, -7, 'major');
    expect(far.ok && far.piece.keys).toEqual([{ bar: 1, fifths: 4, mode: 'major' }]);
    expect(far.ok && pieceProblem(far.piece)).toBeNull();
    // the tonic goes to the tonic: C flat, the key's own first note, becomes E
    expect(far.ok && far.piece.notes.map((n) => [n.step, n.alter])).toEqual([['C', -1], ['E', 0]]);
  });
});

describe('the time from a bar (core_09.AC108)', () => {
  it('core_09.AC108 re-bars the music to the next change; the music after it starts at a bar line', () => {
    const p = withMetersPerBar(piece({ notes: [q(0, 0), q(1, 0, { length: 'whole', step: 'D' }), q(2, 0, { step: 'E' })] }), [{ beats: 4 }, { beats: 4 }, { beats: 2 }]);
    const { piece: out, report } = rebar(p, { beats: 3 }, 1);
    expect(out.meters).toEqual([{ bar: 1, beats: 3 }, { bar: 3, beats: 2 }]);
    expect(out.notes.map((n) => [n.step, n.bar, n.start, n.length, n.tieNext ?? false])).toEqual([['C', 0, 0, 'quarter', false], ['D', 1, 0, 'dottedHalf', true], ['D', 2, 0, 'quarter', false], ['E', 3, 0, 'quarter', false]]);
    expect(report).toEqual({ notes: 3, kept: 2, split: 1, lost: 0 });
    // the time before it again is no change, and the later one is still there
    expect(rebar(p, { beats: 2 }, 0).piece.meters).toBeUndefined();
  });

  it('core_09.AC108 a pick-up stays, and one with no room left in the last bar becomes a whole bar', () => {
    const p = piece({ pickup: 3, bars: 4, notes: [q(0, 0), q(1, 0, { step: 'D' })] });
    const { piece: out } = rebar(p, { beats: 2 }, 2);
    expect(pieceProblem(out)).toBeNull();
    expect(out.pickup).toBeUndefined();
    expect(out.notes.map((n) => [n.step, n.bar, n.start])).toEqual([['C', 0, 480], ['D', 1, 0]]);
    expect(rebar(p, { beats: 9, unit: 8 }, 2).piece).toMatchObject({ pickup: 3, meters: [{ bar: 2, beats: 9, unit: 8 }] });
  });

  it('core_09.AC108 any stretch in any time leaves a sound piece with every note in order, its bars before untouched (property)', async () => {
    const meters: EditorMeter[] = [{ beats: 2 }, { beats: 3 }, { beats: 4 }, { beats: 2, unit: 2 }, { beats: 3, unit: 8 }, { beats: 6, unit: 8 }];
    const meter = fc.constantFrom(...meters);
    await fc.assert(fc.property(
      fc.array(meter, { minLength: 6, maxLength: 6 }), fc.array(fc.integer({ min: -2, max: 2 }), { minLength: 6, maxLength: 6 }), fc.integer({ min: 0, max: 5 }), meter,
      fc.integer({ min: 0, max: 3 }), fc.array(fc.record({ bar: fc.integer({ min: 0, max: 5 }), slot: fc.integer({ min: 0, max: 15 }), length: fc.constantFrom(...EDITOR_LENGTHS) }), { maxLength: 20 }),
      (times, keys, from, to, pickup, wanted) => {
        let p: EditorPiece = withKeysPerBar(withMetersPerBar(piece({ bars: 6 }), times), keys.map((fifths) => ({ fifths, mode: 'major' as const })));
        const short = { ...p, pickup };
        if (pickup > 0 && pickup < p.beats && barLength(short, 5) > 0) p = short;
        for (const w of wanted) {
          const edit = placeNote(p, q(w.bar, w.slot * 120, { length: w.length }));
          if (edit.ok) p = edit.piece;
        }
        expect(pieceProblem(p)).toBeNull();
        const { piece: out, report } = rebar(p, to, from);
        expect(pieceProblem(out)).toBeNull();
        expect(report.lost).toBe(0);
        const ticks = (x: EditorPiece) => x.notes.reduce((sum, n) => sum + LENGTH_TICKS[n.length], 0);
        expect(ticks(out)).toBe(ticks(p));
        expect(metersPerBar(out)[from]).toEqual(to);
        // each change of time that was after the stretch is still one, at a bar line, unless the new time made it none
        const later = meterChanges(p).filter((m) => m.bar > from).map((m) => meterAtBar(piece({ beats: m.beats, ...(m.unit === undefined ? {} : { unit: m.unit }) }), 0));
        const now = meterChanges(out).filter((m) => m.bar > from).map((m) => meterAtBar(piece({ beats: m.beats, ...(m.unit === undefined ? {} : { unit: m.unit }) }), 0));
        expect(now).toEqual(later.length > 0 && JSON.stringify(later[0]) === JSON.stringify(to) ? later.slice(1) : later);
        if (p.pickup === out.pickup) expect(out.notes.filter((n) => tickOf(out, n.bar, n.start) < tickOf(p, from, 0))).toEqual(p.notes.filter((n) => n.bar < from));
        expect(keyChanges(out).every((k) => k.bar >= 1)).toBe(true);
      },
    ), { numRuns: 300 });
  });
});
