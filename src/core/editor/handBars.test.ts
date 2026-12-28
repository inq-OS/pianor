// Covers ft_1_02d.AC66. One hand's bars copied, cut, cleared, moved and pasted over; the other hand and the bar lines stay.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { clearBars, copyBars, cutBars, moveBars, oneHandOf, type BarSelection } from './bars';
import { pasteHand } from './handBars';
import { emptyPiece, MAX_BARS, pieceProblem, type Edit, type EditorHand, type EditorNote, type EditorPiece } from './model';

const note = (over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'LH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 3, alter: 0, ...over });
const piece = (notes: EditorNote[] = [], over: Partial<EditorPiece> = {}): EditorPiece => ({ ...emptyPiece({ title: 'Test', hands: 'both', beats: 4, bars: 8 }), notes, ...over });
const ok = (edit: Edit): EditorPiece => {
  if (!edit.ok) throw new Error(`refused: ${edit.reason}`);
  return edit.piece;
};
const left = (from: number, to = from): BarSelection => ({ from, to, hands: ['LH'] });
const of = (p: EditorPiece, hand: EditorHand) => p.notes.filter((n) => n.hand === hand).map((n) => `${n.bar}:${n.start}:${n.step}`).sort();
const tune = [0, 1, 2, 3, 4].map((bar) => note({ hand: 'RH', bar, step: 'G', octave: 4 }));

describe('bars of one hand', () => {
  it('ft_1_02d.AC66 copies only that hand; a selection of every hand, or in a one-hand piece, copies whole bars', () => {
    const p = piece([...tune, note({ bar: 1 })], { slurs: [{ hand: 'RH', from: { bar: 0, start: 0 }, to: { bar: 1, start: 0 } }] });
    expect(copyBars(p, left(0, 1))).toMatchObject({ hand: 'LH', hands: ['LH'], notes: [note({ bar: 1 })] });
    expect(copyBars(p, left(0, 1)).slurs).toBeUndefined();
    expect(copyBars(p, { from: 0, to: 1 }).hand).toBeUndefined();
    expect(oneHandOf(p, { from: 0, to: 1, hands: ['RH', 'LH'] })).toBeNull();
    expect(oneHandOf({ hands: 'LH' }, left(0))).toBeNull();
  });

  it('ft_1_02d.AC66 a cut or a clear empties its bars and moves none', () => {
    const p = piece([...tune, note({ bar: 1 }), note({ bar: 2, step: 'D' })]);
    const { clip, piece: after } = cutBars(p, left(1));
    expect([of(after, 'LH'), of(after, 'RH'), after.bars]).toEqual([['2:0:D'], of(p, 'RH'), 8]);
    expect(clearBars(p, left(1))).toEqual(after);
    expect(ok(pasteHand(after, 1, clip, 'LH')).notes).toHaveLength(p.notes.length);
  });

  it('ft_1_02d.AC66 moving them leaves the other hand', () => {
    const p = piece([...tune, note({ bar: 1 })]);
    const up = ok(moveBars(p, left(0, 4), 1, 'step'));
    expect([of(up, 'LH'), of(up, 'RH')]).toEqual([['1:0:D'], of(p, 'RH')]);
  });
});

describe('a paste over one hand', () => {
  const p = piece([...tune, note(), note({ start: 480, step: 'E' }), note({ bar: 2, step: 'B' }), note({ bar: 4, step: 'A' })]);

  it('ft_1_02d.AC66 writes over that hand only, and fills a longer stretch, the last copy cut at its end', () => {
    const one = ok(pasteHand(p, 1, copyBars(p, left(0)), 'LH', 3));
    expect(of(one, 'LH')).toEqual(['0:0:C', '0:480:E', '1:0:C', '1:480:E', '2:0:C', '2:480:E', '3:0:C', '3:480:E', '4:0:A']);
    expect(of(one, 'RH')).toEqual(of(p, 'RH'));
    expect(of(ok(pasteHand(p, 3, copyBars(p, left(0, 1)), 'LH', 3)), 'LH')).toEqual(['0:0:C', '0:480:E', '2:0:B', '3:0:C', '3:480:E', '5:0:C', '5:480:E']);
  });

  it('ft_1_02d.AC66 takes one hand out of whole bars, and puts a hand on the other staff', () => {
    expect(of(ok(pasteHand(p, 6, copyBars(p, { from: 0, to: 0 }), 'LH')), 'LH')).toContain('6:480:E');
    const crossed = ok(pasteHand(p, 6, copyBars(p, left(0)), 'RH'));
    expect(of(crossed, 'RH')).toEqual([...of(p, 'RH'), '6:0:C', '6:480:E']);
    expect(of(crossed, 'LH')).toEqual(of(p, 'LH'));
  });

  it('ft_1_02d.AC66 brings the slurs, octave lines and wedges of its notes, and those it writes over go', () => {
    const line = { hand: 'LH' as const, from: { bar: 0, start: 0 }, to: { bar: 0, start: 480 } };
    const at = (bar: number) => ({ from: { bar, start: 0 }, to: { bar, start: 480 } });
    const lined = piece([note(), note({ start: 480, step: 'E' }), note({ bar: 2, step: 'B' }), note({ bar: 2, start: 480, step: 'A' })], { slurs: [line], octaves: [{ ...line, kind: '8vb' }], wedges: [{ ...line, kind: 'crescendo' }, { hand: 'LH', kind: 'diminuendo', ...at(2) }] });
    const after = ok(pasteHand(lined, 2, copyBars(lined, left(0)), 'LH'));
    expect(after.slurs?.[1]).toEqual({ hand: 'LH', ...at(2) });
    expect(after.octaves?.[1]).toEqual({ hand: 'LH', kind: '8vb', ...at(2) });
    expect(after.wedges).toEqual([{ ...line, kind: 'crescendo' }, { hand: 'LH', kind: 'crescendo', ...at(2) }]);
  });

  it('ft_1_02d.AC66 a copy cut short brings its lines only as far as it goes, and the notes after it keep theirs', () => {
    const over = (from: number, to: number) => ({ hand: 'LH' as const, from: { bar: from, start: 0 }, to: { bar: to, start: 0 } });
    const lined = piece([0, 1, 4, 5, 6].map((bar) => note({ bar })), { slurs: [over(0, 1)], octaves: [{ ...over(0, 1), kind: '8vb' }], wedges: [{ ...over(0, 1), kind: 'crescendo' }, { ...over(5, 6), kind: 'diminuendo' }] });
    const after = ok(pasteHand(lined, 4, copyBars(lined, left(0, 1)), 'LH', 1));
    expect(after.slurs).toEqual([over(0, 1)]);
    expect(after.octaves).toEqual([{ ...over(0, 1), kind: '8vb' }, { ...over(4, 4), kind: '8vb' }]);
    expect(after.wedges).toEqual([{ ...over(0, 1), kind: 'crescendo' }, { ...over(4, 4), kind: 'crescendo' }, { ...over(5, 6), kind: 'diminuendo' }]);
  });

  it('ft_1_02d.AC66 ties inside the clip stay, and none joins the paste to the notes around it or one copy to the next', () => {
    const held = (bar: number, tieNext = true) => note({ bar, length: 'whole', ...(tieNext ? { tieNext } : {}) });
    const tied = (p: EditorPiece) => p.notes.filter((n) => n.tieNext).map((n) => n.bar).sort();
    // bars 0 and 1 tied, and 1 tied on to 2; bar 3 tied into 4, bar 7 after the paste
    const long = piece([held(0), held(1), held(2, false), held(3), held(4, false), held(7, false)]);
    const after = ok(pasteHand(long, 4, copyBars(long, left(0, 1)), 'LH', 3));
    expect(tied(after)).toEqual([0, 1, 4]);
    // the right hand's ties are its own
    const right = piece([...long.notes, note({ hand: 'RH', bar: 3, length: 'whole', tieNext: true }), note({ hand: 'RH', bar: 4 })]);
    expect(ok(pasteHand(right, 4, copyBars(right, left(0, 1)), 'LH', 3)).notes.filter((n) => n.hand === 'RH')).toEqual(right.notes.filter((n) => n.hand === 'RH'));
  });

  it('ft_1_02d.AC66 finger numbers stay with their hand', () => {
    const fingered = piece([note({ finger: 5 })]), clip = copyBars(fingered, left(0));
    expect(ok(pasteHand(fingered, 1, clip, 'LH')).notes[1]!.finger).toBe(5);
    expect(ok(pasteHand(fingered, 1, clip, 'RH')).notes[1]!.finger).toBeUndefined();
  });

  it('ft_1_02d.AC66 is refused whole where a note does not fit its new bar, past the most bars, or for a hand the piece has not', () => {
    const long = copyBars(piece([note({ start: 1440 })]), left(0));
    expect(pasteHand(piece([], { meters: [{ bar: 2, beats: 3 }] }), 1, long, 'LH', 2)).toEqual({ ok: false, reason: 'bar-line' });
    expect(pasteHand(piece([], { bars: MAX_BARS }), MAX_BARS - 1, long, 'LH', 2)).toEqual({ ok: false, reason: 'bars-full' });
    expect(pasteHand(piece([], { hands: 'RH' }), 0, long, 'LH')).toEqual({ ok: false, reason: 'hand' });
    expect(pasteHand(piece(), 9, long, 'LH')).toEqual({ ok: false, reason: 'bar' });
  });

  it('ft_1_02d.AC66 bars past the end are added, and a piece with a pick-up keeps it', () => {
    expect(ok(pasteHand(p, 7, copyBars(p, left(0)), 'LH', 3)).bars).toBe(10);
    const picked = piece([note({ hand: 'RH' }), note({ bar: 1, length: 'whole' })], { pickup: 1, bars: 4 });
    const after = ok(pasteHand(picked, 3, copyBars(picked, left(1)), 'LH'));
    expect([after.pickup, after.bars, pieceProblem(after)]).toEqual([1, 5, null]);
  });

  it('ft_1_02d.AC66 whatever is pasted wherever, nothing outside the bars of that hand changes', async () => {
    const slot = fc.record({ hand: fc.constantFrom<EditorHand>('RH', 'LH'), bar: fc.nat(6), start: fc.constantFrom(0, 480, 960, 1440), step: fc.constantFrom('A', 'B', 'C', 'D'), rest: fc.boolean(), tieNext: fc.boolean() });
    await fc.assert(fc.property(fc.array(slot, { maxLength: 40 }), fc.nat(6), fc.nat(2), fc.nat(7), fc.integer({ min: 1, max: 5 }), fc.constantFrom<EditorHand>('RH', 'LH'), fc.boolean(), fc.boolean(), fc.boolean(), (slots, from, more, at, count, hand, whole, pickup, slurred) => {
      let q = piece([], { meters: [{ bar: 3, beats: 3 }], keys: [{ bar: 2, fifths: 2, mode: 'major' }], repeats: [{ startBar: 1, endBar: 4 }], ...(pickup ? { pickup: 1 } : {}) });
      for (const { rest, step, tieNext, ...place } of slots) {
        const next = rest ? { ...q, rests: [...(q.rests ?? []), { ...place, length: 'quarter' as const }] } : { ...q, notes: [...q.notes, note({ ...place, step: step as EditorNote['step'], ...(tieNext ? { tieNext } : {}) })] };
        if (!pieceProblem(next)) q = next;
      }
      for (const h of ['RH', 'LH'] as const) {
        const first = q.notes.find((n) => n.hand === h && n.bar === 1), last = q.notes.find((n) => n.hand === h && n.bar === 2);
        if (!slurred || !first || !last) continue;
        const line = { hand: h, from: { bar: 1, start: first.start }, to: { bar: 2, start: last.start } };
        q = { ...q, slurs: [...(q.slurs ?? []), line], wedges: [...(q.wedges ?? []), { ...line, kind: 'crescendo' }] };
      }
      const clip = copyBars(q, { from, to: Math.min(7, from + more), ...(whole ? {} : { hands: [hand] }) });
      const out = pasteHand(q, at, clip, hand, count);
      if (!out.ok) return;
      expect(pieceProblem(out.piece)).toBeNull();
      const outside = (e: { hand: EditorHand; bar: number }) => e.hand !== hand || e.bar < at || e.bar >= at + count;
      // a tie into the bars goes; everything else of a note outside them stays
      const word = (e: { hand: EditorHand; bar: number }) => JSON.stringify(e.hand === hand && e.bar === at - 1 ? { ...e, tieNext: undefined } : e);
      for (const pick of [(x: EditorPiece) => x.notes, (x: EditorPiece) => x.rests ?? []]) expect(pick(out.piece).filter(outside).map(word).sort()).toEqual(pick(q).filter(outside).map(word).sort());
      // no line of this hand reaches further outside the bars than one that was there
      const tick = (o: { bar: number; start: number }) => o.bar * 10_000 + o.start;
      const lines = (x: EditorPiece) => [...(x.slurs ?? []).map((s) => ({ ...s, kind: 'slur' })), ...(x.wedges ?? [])].filter((l) => l.hand === hand);
      for (const l of lines(out.piece)) {
        if (l.from.bar >= at && l.to.bar < at + count) continue;
        expect(lines(q).some((was) => was.kind === l.kind && tick(was.from) <= tick(l.from) && tick(l.to) <= tick(was.to))).toBe(true);
      }
      const other = (x: EditorPiece) => [x.slurs, x.wedges].map((lines) => (lines ?? []).filter((l) => l.hand !== hand));
      expect(other(out.piece)).toEqual(other(q));
      expect([out.piece.keys, out.piece.meters, out.piece.repeats, out.piece.pickup]).toEqual([q.keys, q.meters, q.repeats, q.pickup]);
      expect(out.piece.bars).toBeGreaterThanOrEqual(q.bars);
    }));
  });
});
