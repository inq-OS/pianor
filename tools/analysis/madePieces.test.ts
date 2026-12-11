import { describe, expect, it } from 'vitest';
import { sweep } from '../../src/core/autoplay';
import { compileMade, ELEMENTS, lowered, madePieces } from './madePieces';

describe('made pieces for the auto-player check (ft_1_57 testing tool 6)', () => {
  it('ft_1_57.AC18 makes each element alone in each hand and each pair in both hands at once and tied in one hand, and every one compiles', () => {
    const names = Object.keys(ELEMENTS);
    const pieces = madePieces();
    const ids = pieces.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of names) {
      expect(ids).toContain(`made ${a} RH`);
      expect(ids).toContain(`made ${a} LH`);
      for (const b of names) expect(ids).toContain(`made ${a} over ${b}`);
    }
    expect(ids).toContain('made triplets tied into tieInBar');
    // a grace cannot sit between a tie's notes, and a tie stays in its voice
    expect(ids).not.toContain('made triplets tied into graces');
    expect(ids.filter((i) => i.startsWith('made twoVoices tied'))).toEqual([]);
    expect(pieces.flatMap((p) => ('reason' in compileMade(p) ? [p.id] : []))).toEqual([]);
  });

  it('ft_1_57.AC18 writes the left hand two octaves down, inside chords and graces too', () => {
    expect(lowered("{b}c4 [ce]4 c'4 G8 z4")).toBe("{B,}C,4 [C,E,]4 C4 G,,8 z4");
  });

  it('ft_1_57.AC18 a made pair plays through with nothing to report', () => {
    const made = madePieces().find((p) => p.id === 'made sixteenthTriplets tied into dotted')!;
    const compiled = compileMade(made);
    if (!('chart' in compiled)) throw new Error(compiled.reason);
    expect(sweep([{ id: made.id, chart: compiled.chart }], { runs: 2, seed: 1, order: false }).findings.filter((f) => f.piece !== '*')).toEqual([]);
  });
});
