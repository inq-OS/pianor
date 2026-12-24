import { describe, expect, it } from 'vitest';
import { compilePiece } from './compile';

const ABC = 'X:1\nT:Tune\nM:4/4\nL:1/4\nQ:1/4=80\nK:G\nV:RH clef=treble\nD | G2 B2 | A4 | G3 |]\n';
const compile = (chords: string, abc = ABC) => compilePiece({ abc, meta: JSON.stringify({ id: 'tune', title: 'Tune', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'original', license: 'CC0-1.0', generator: { kind: 'manual' }, chords }) });

describe('chords written in a piece\'s meta file (ft_1_81 rule 7)', () => {
  it('ft_1_81.AC12 go into the chart, a bar for every whole bar and none for the pick-up', () => {
    expect(compile('G | D7 | G').chart!.chords).toBe('G | D7 | G');
    expect(compile('G C | D7 | %').chart).not.toBeNull();
  });

  it('ft_1_81.AC12 fail the build when they do not fit the song or name no chord', () => {
    const problem = (chords: string, abc = ABC) => {
      const { chart, diagnostics } = compile(chords, abc);
      expect(chart).toBeNull();
      return diagnostics.filter((d) => d.severity === 'error').map((d) => d.message).join();
    };
    expect(problem('G | D7')).toContain('2 bars of chords for 3 whole bars');
    expect(problem('G | Dx | G')).toContain('bar 2 ("Dx")');
    expect(problem('% | D7 | G')).toContain('bar 1');
    expect(problem('G | D7', 'X:1\nT:Tune\nM:4/4\nL:1/4\nQ:1/4=80\nK:G\nV:RH clef=treble\nG2 B2 |\nM:3/4\nA3 |]\n')).toContain('meter changes');
  });
});
