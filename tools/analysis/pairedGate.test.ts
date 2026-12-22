import { describe, expect, it } from 'vitest';
import type { BenchItem } from './bench';
import { GATE_MIN_PIECES, pairedGate } from './pairedGate';

/** A book of `n` pieces, each scored by the two orders from its place. */
const book = (name: string, n: number, reference: (i: number) => number, score: (i: number) => number): BenchItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${name}${i}`, book: name, label: i + 1, measures: { reference: reference(i), score: score(i) }, fit: [], parts: { tempo: 0, rhythm: 0, pitch: 0, hands: 0, reading: 0, texture: 0, structure: 0, length: 0 }, warnings: 0, bpm: 100, tempoAssumed: false }));
/** The place, moved up or down by a third of the book in a fixed pattern: about four pairs in five stay in order. */
const rough = (by: number) => (i: number) => i + 13 * Math.sin(i * by);
const gate = (items: BenchItem[]) => pairedGate(items, 'score', 'reference', { acrossBooks: false, draws: 500 });

describe('is a new order better, or lucky (core_08 rule 18)', () => {
  it('core_08.AC30 the same order is never taken for a better one', () => {
    const verdict = gate([...book('a', 40, rough(7), rough(7)), ...book('b', 40, rough(5), rough(5))]);
    expect(verdict).toMatchObject({ accepted: false, whole: { name: 'every book', gain: 0, low: 0, high: 0, harmed: false } });
  });

  it('core_08.AC30 a better order passes, although one short stretch of it falls', () => {
    const verdict = gate([...book('a', 40, rough(7), (i) => i), ...book('b', 40, rough(5), (i) => i), ...book('short', 6, (i) => i, (i) => (i === 3 ? 1.5 : i))]);
    expect(verdict.stretches.find((s) => s.name === 'short')!.gain).toBeLessThan(0);
    expect(verdict.accepted).toBe(true);
    expect(verdict.whole.low).toBeGreaterThan(0);
    expect(verdict.whole.gain).toBeGreaterThan(verdict.whole.low);
  });

  it('core_08.AC30 a gain over the whole set does not pay for one book clearly lost, which is named', () => {
    const verdict = gate([...book('a', 60, rough(7), (i) => i), ...book('b', 60, rough(5), (i) => i), ...book('lost', 20, (i) => i, (i) => -i)]);
    expect(verdict.whole.gain).toBeGreaterThan(0);
    expect(verdict.accepted).toBe(false);
    expect(verdict.stretches.filter((s) => s.harmed).map((s) => s.name)).toContain('lost');
  });

  it('core_08.AC30 a stretch too short to tell refuses nothing', () => {
    const few = GATE_MIN_PIECES - 1;
    const verdict = gate([...book('a', 40, rough(7), (i) => i), ...book('few', few, (i) => i, (i) => -i)]);
    expect(verdict.stretches.filter((s) => s.pieces <= few).some((s) => s.harmed)).toBe(false);
  });

  it('core_08.AC30 one book is the whole set, and the same set gives the same answer', () => {
    const items = book('a', 40, rough(7), (i) => i);
    expect(gate(items).whole.name).toBe('a');
    expect(gate(items)).toEqual(gate(items));
  });

  it('core_08.AC34 a piece graded by four boards is drawn as one piece, so its grades are not taken for four pieces', () => {
    const one = book('a', 24, rough(7), (i) => i + 6 * Math.sin(i * 5));
    const four = ['a', 'b', 'c', 'd'].flatMap((board) => one.map((it) => ({ ...it, book: board, piece: it.id })));
    const alone = gate(one).whole, graded = gate(four).whole;
    expect(graded.gain).toBeCloseTo(alone.gain, 10);
    expect(graded.high - graded.low).toBeCloseTo(alone.high - alone.low, 1);
    const asIfFour = gate(four.map((it) => ({ ...it, piece: undefined! }))).whole;
    expect(asIfFour.high - asIfFour.low).toBeLessThan(0.7 * (graded.high - graded.low));
  });
});
