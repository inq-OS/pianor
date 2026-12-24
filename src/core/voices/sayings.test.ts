import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile.ts';
import { LINE_RULES, linesOf, movesIn, parseSayings, SAYINGS_SCHEMA_VERSION } from './sayings.ts';

/** A synthetic tune of one hand in C. */
function chartOf(music: string) {
  const abc = `X:1\nT:Test\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\nV:RH clef=treble\nV:RH\n${music}\n`;
  const meta = JSON.stringify({ id: 'test', title: 'Test', level: 1, status: 'draft', hands: ['RH'], phrases: [], styles: ['folk'], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'open-file' } });
  const { chart, diagnostics } = compilePiece({ abc, meta, abcFile: 'test.abc', metaFile: 'test.json' });
  if (!chart) throw new Error(diagnostics.map((d) => d.message).join());
  return chart;
}

describe('the lines of a tune (ft_1_82)', () => {
  it('ft_1_82.AC1 end at the long notes', () => {
    const lines = linesOf('test', chartOf('C D E F | G4 | G F E D | C4 |]'));
    expect(lines.map((l) => [l.line, l.notes.map((n) => n[0])])).toEqual([[0, [0, 2, 4, 5, 7]], [1, [7, 5, 4, 2, 0]]]);
  });

  it('ft_1_82.AC9 the last few notes after a long one belong to the line before', () => {
    const lines = linesOf('test', chartOf('C D E F | G4 | G F E D | C4 | E D C2 |]'));
    expect(lines.map((l) => l.notes.length)).toEqual([5, 8]);
    expect(lines.at(-1)!.notes.at(-1)![0]).toBe(0);
  });

  it('ft_1_82.AC9 a tune without long notes loses none of its notes: it is cut into lines that can be played', () => {
    const lines = linesOf('test', chartOf('C D E F | G F E D | C D E F | G A G F | E D C D | E F E D | C4 |]'));
    expect(lines.flatMap((l) => l.notes)).toHaveLength(25);
    expect(lines.map((l) => l.line)).toEqual(lines.map((_, i) => i));
    for (const { notes } of lines) {
      expect(notes.length).toBeGreaterThanOrEqual(LINE_RULES.fewest);
      expect(notes.length).toBeLessThanOrEqual(LINE_RULES.most);
      expect(notes[0]![2]).toBe(0);
    }
  });

  it('ft_1_82.AC1 tell how the tune moves: how often each degree goes to each other, in any octave', () => {
    const lines = linesOf('test', chartOf('C D E C | D c2 z |]'));
    const moves = movesIn(parseSayings({ schemaVersion: SAYINGS_SCHEMA_VERSION, id: 'test', lines }));
    expect(moves.flat().reduce((a, b) => a + b, 0)).toBe(5);
    expect([moves[0]![1], moves[1]![2], moves[2]![0], moves[1]![0]]).toEqual([2, 1, 1, 1]);
  });
});
