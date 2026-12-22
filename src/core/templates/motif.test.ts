// Covers core_21.AC32: the motif measure the made pairs are compared with the books by.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { motifOf, motifSummary } from './index';

describe('the motif measure (core_21 rule 29)', () => {
  it('core_21.AC32 counts same-rhythm neighbours, repeated figures, bars played twice and leaps turning back', () => {
    const m = motifOf(chartFromAbc('C D E2 | D E F2 | D E F2 | G c B A | G4 |'));
    expect(m.bars).toBe(5);
    expect(m.notes).toBe(14);
    expect(m.neighbours).toBe(4);
    expect(m.sameRhythm).toBe(2); // bars 2 and 3 on the rhythm of the bar before
    expect(m.playedTwice).toBe(1); // bar 3 plays bar 2 again
    expect(m.repeatedShape).toBe(2); // bars 2 and 3 play bar 1's figure, moved and not
    expect(m.leaps).toBe(1); // G up to c, then a step back
    expect(m.leapsBack).toBe(1);
    expect(m.peakAt).toBeCloseTo(10 / 13);
  });

  it('core_21.AC32 a leap going on the same way is no turn back; the summary gives shares over all phrases', () => {
    const on = motifOf(chartFromAbc('C F c2 | C4 |'));
    expect(on.leaps).toBe(2);
    expect(on.leapsBack).toBe(0);
    const s = motifSummary([on, motifOf(chartFromAbc('C D E2 | C D E2 |'))]);
    expect(s.phrases).toBe(2);
    expect(s.sameRhythm).toBe(0.5);
    expect(s.playedTwice).toBe(0.5);
  });
});
