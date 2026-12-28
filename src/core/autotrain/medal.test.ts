// Covers ft_1_35.AC6: the medal of a counted final pass (d372).
import { describe, expect, it } from 'vitest';
import { autotrainRulesFor } from './rules';
import { passAccuracy, raiseMedal, shareMedal, tempoMedal } from './medal';

const rules = autotrainRulesFor(undefined);

describe('the Tempo layer\'s medal (ft_1_35 rule 13)', () => {
  it('ft_1_35.AC6 the medal is the lower of the tempo share and the steadiness', () => {
    expect(tempoMedal(100, 'silver', rules)).toBe('silver');
    expect(tempoMedal(90, 'gold', rules)).toBe('silver');
    expect(tempoMedal(85, 'silver', rules)).toBe('bronze');
    expect(tempoMedal(100, 'gold', rules)).toBe('gold');
    expect(tempoMedal(95, 'bronze', rules)).toBe('bronze');
  });

  it('ft_1_35.AC6 gives the share bronze from 80%, silver from 90%, gold at 100%, and none below', () => {
    expect([79, 80, 89, 90, 99, 100].map((p) => shareMedal(p, rules))).toEqual([null, 'bronze', 'bronze', 'silver', 'silver', 'gold']);
    expect(tempoMedal(75, 'gold', rules)).toBeNull();
  });

  it('ft_1_35.AC6 a pass\'s accuracy is the lower of its wrong keys\' and its off-beat steps\' accuracy lines, each counted apart', () => {
    // 200 steps: gold 2, silver 3, bronze 5 slips (ACCURACY_RULES)
    expect(passAccuracy(200, 0, 0)).toBe('gold');
    expect(passAccuracy(200, 3, 1)).toBe('silver');
    expect(passAccuracy(200, 1, 5)).toBe('bronze');
    expect(passAccuracy(200, 6, 0)).toBeNull();
    // the notes off the beat, mostly short pauses to think, may be one in 20, bronze past their line; the wrong keys never
    expect([passAccuracy(200, 0, 6), passAccuracy(200, 0, 10), passAccuracy(200, 0, 11)]).toEqual(['bronze', 'bronze', null]);
  });

  it('ft_1_35.AC6 a long and a short piece with the same error rate get the same accuracy', () => {
    expect([passAccuracy(200, 5, 5), passAccuracy(400, 10, 10)]).toEqual(['bronze', 'bronze']);
    expect([passAccuracy(200, 6, 0), passAccuracy(400, 11, 0)]).toEqual([null, null]);
  });

  it('ft_1_35.AC6 never lowers a medal', () => {
    expect(raiseMedal('silver', 'bronze')).toBe('silver');
    expect(raiseMedal('silver', 'gold')).toBe('gold');
    expect(raiseMedal(undefined, null)).toBeUndefined();
  });
});
