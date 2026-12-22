import { describe, expect, it } from 'vitest';
import type { AnchorResult, AnchorsFile } from './anchors';
import type { BenchItem } from './bench';
import { graderOrderReport, graderOrders, graderPairs, graderReport, SCORER } from './graders';

/** synthetic: pieces graded by two boards, the first always `over` above the second but for `dispute` on every other piece. */
const set = (over: number, dispute: number, max = 60) => {
  const pieces = [30, 40, 50, 60].map((at, i) => ({ id: `p${i}`, second: at, first: at + over + (i % 2 ? dispute : -dispute) }));
  const source = (grader: string, at: number) => ({ grader, grade: 'x', points: [at - 3, at + 3] as [number, number], url: 'https://example.org', why: 'synthetic' });
  const file: AnchorsFile = {
    schemaVersion: 1, scales: {}, ratchet: 0,
    anchors: pieces.map((p) => ({ id: p.id, title: p.id, piece: p.id, band: { min: 1, max }, kind: 'synthetic', sources: [source('First', p.first), source('Second', p.second)] })),
  };
  const results: AnchorResult[] = pieces.map((p) => ({ id: p.id, band: { min: 1, max }, counted: true, why: '', points: p.second - 5, inside: true, top: null }));
  return { file, results };
};

describe('the graders beside each other (core_08.AC32)', () => {
  it('core_08.AC32 a steady distance between two graders is told from a dispute about a piece', () => {
    const { file, results } = set(8, 0);
    expect(graderPairs(file, results)).toEqual([
      { a: 'First', b: 'Second', pieces: 4, offset: 8, offsetError: 0, spread: 0 },
      { a: 'First', b: SCORER, pieces: 4, offset: 13, offsetError: 0, spread: 0 },
      { a: 'Second', b: SCORER, pieces: 4, offset: 5, offsetError: 0, spread: 0 },
    ]);
    const disputed = graderPairs(set(8, 3).file, results)[0]!;
    expect(disputed.offset).toBe(8);
    expect(disputed.spread).toBeCloseTo(Math.sqrt(12));
    expect(disputed.offsetError).toBeCloseTo(Math.sqrt(3));
    expect(graderReport([disputed])[1]).toBe('  First over Second by 8.0 (error 1.7), then 3.5 apart on a piece; 4 pieces');
  });

  it('core_08.AC32 a piece whose score cannot be read counts for the boards only, and the Beginner grade is left out', () => {
    const { file, results } = set(8, 0);
    const unread = results.map((r) => ({ ...r, points: null }));
    expect(graderPairs(file, unread).map((p) => [p.a, p.b])).toEqual([['First', 'Second']]);
    const beginner = set(8, 0, 20);
    expect(graderPairs(beginner.file, beginner.results)).toEqual([]);
  });
});

describe('one piece under several graders (core_08.AC34)', () => {
  /** synthetic: one grade of a piece. */
  const grade = (piece: string, book: string, label: number, score: number): BenchItem => ({ id: `${piece}@${book}`, piece, book, label, measures: { score }, parts: { tempo: 0, rhythm: 0, pitch: 0, hands: 0, reading: 0, texture: 0, structure: 0, length: 0 }, fit: [], warnings: 0, bpm: 100, tempoAssumed: false });

  it('core_08.AC34 the graders are held against each other and the score against them, on the same pairs, each grade inside its own scale', () => {
    // the second board swaps the last two pieces and cannot tell the first two apart; the score follows the first board but for the first two
    const items = [
      grade('a', 'First', 1, 20), grade('b', 'First', 2, 10), grade('c', 'First', 3, 30), grade('d', 'First', 4, 40),
      grade('a', 'Second', 70, 20), grade('b', 'Second', 70, 10), grade('c', 'Second', 90, 30), grade('d', 'Second', 80, 40), grade('only', 'Second', 1, 99),
    ];
    const [first, second] = graderOrders(items);
    expect(first).toEqual({ grader: 'First', pieces: 4, others: 0.8, score: 1, pairs: 5 });
    expect(second).toEqual({ grader: 'Second', pieces: 5, others: 0.8, score: 0.8, pairs: 5 });
    const lines = graderOrderReport([first!, second!]);
    expect(lines[1]).toBe('  First: the other graders 0.800, our score 1.000; 4 pieces, 5 pairs');
    expect(lines[3]).toBe('  every grader: the other graders 0.800, our score 0.900');
  });

  it('core_08.AC34 says nothing of a set where no piece has two graders', () => {
    expect(graderOrderReport(graderOrders([{ ...grade('a', 'First', 1, 1), piece: undefined! }, grade('b', 'Second', 2, 2)]))).toEqual([]);
  });
});
