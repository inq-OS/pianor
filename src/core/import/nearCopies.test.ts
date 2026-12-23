// Covers ft_Y_04.AC70: the bars that are another bar but for one note, where a misread note is likeliest.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { nearCopyLines } from './nearCopies';

function tune(rh: string, key = 'C'): Chart {
  const meta = { id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'test' } };
  const { chart, diagnostics } = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nQ:1/4=80\nK:${key}\nV:RH clef=treble\nV:RH\n${rh}`, meta: JSON.stringify(meta) });
  if (!chart) throw new Error(diagnostics.map((d) => d.message).join('; '));
  return chart;
}

describe('bars that are another bar but for one note (ft_Y_04.AC70)', () => {
  it('ft_Y_04.AC70 names the odd bar, its note and the bars it is like', () => {
    expect(nearCopyLines(tune('c e g e | c e g e | c e a e | f d B d | c4 |]'))).toEqual(['bar 3 (right hand): A5, where bars 1, 2, otherwise the same, have G5']);
  });

  it('ft_Y_04.AC70 tells two bars that differ from each other only once, and a lost sharp or flat before the rest', () => {
    expect(nearCopyLines(tune('c d e f | c d e g | f _e d c | f =e d c | c4 |]'))).toEqual([
      'bar 3 (right hand): Eb5, where bar 4, otherwise the same, has E5',
      'bar 1 (right hand): F5, where bar 2, otherwise the same, has G5',
    ]);
  });

  it('ft_Y_04.AC70 names every bar of three that differ from each other in one note', () => {
    expect(nearCopyLines(tune('c d e f | c d e g | c d e a | c4 |]')).map((l) => l.slice(0, 26))).toEqual(['bar 1 (right hand): F5, wh', 'bar 2 (right hand): G5, wh', 'bar 3 (right hand): A5, wh']);
    expect(nearCopyLines(tune('c d e f | c d e g | A d e g | c4 |]'))[1]).toBe('bar 2 (right hand): C5, where bar 3, otherwise the same, has A4');
  });

  it('ft_Y_04.AC70 holds a bar against the note most of its near copies have', () => {
    expect(nearCopyLines(tune('A d e f | c d e f | c d e g | c d e g | c d e g |]'))).toContain('bar 2 (right hand): F5, where bars 3, 4, 5, otherwise the same, have G5');
  });

  it('ft_Y_04.AC70 sees one wrong note of a chord, also where it passes its neighbour', () => {
    expect(nearCopyLines(tune('[ceg] f e d | [cga] f e d | c4 |]'))).toEqual(['bar 1 (right hand): E5, where bar 2, otherwise the same, has A5']);
  });

  it('ft_Y_04.AC70 counts a note written twice at once as two: a bar with one of them moved is no exact copy', () => {
    const chart = tune('[ce] g f d | [cd] g f d | c4 |]');
    const unison = { ...chart, notes: chart.notes.map((n) => (n.bar === 0 && n.midi === 76 ? { ...n, midi: 72, spelling: { ...n.spelling, step: 'C' as const } } : n)) };
    expect(nearCopyLines(unison)).toEqual(['bar 1 (right hand): C5, where bar 2, otherwise the same, has D5']);
  });

  it('ft_Y_04.AC70 leaves out a bar with an exact copy, one two notes away, one of another rhythm and one of two notes', () => {
    expect(nearCopyLines(tune('c e g e | c d g f | c3/2 e/ g f | c4 | c2 e2 | c2 g2 |]'))).toEqual([]);
  });

  it('ft_Y_04.AC70 numbers bars as printed: a pick-up is bar 0', () => {
    expect(nearCopyLines(tune('G | c e g e | c e a e | c3 |]'))).toEqual(['bar 1 (right hand): G5, where bar 2, otherwise the same, has A5']);
  });
});
