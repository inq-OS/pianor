// Covers ft_1_35.AC6: the medal of a counted final pass (d372).
import { describe, expect, it } from 'vitest';
import { autotrainRulesFor } from './rules';
import { raiseMedal, shareMedal, tempoMedal } from './medal';

const rules = autotrainRulesFor(undefined);

describe('the Tempo layer\'s medal (ft_1_35 rule 13)', () => {
  it('ft_1_35.AC6 the medal is the lower of the tempo share and the steadiness', () => {
    expect(tempoMedal(100, ['gold', 'gold', 'silver'], rules)).toBe('silver');
    expect(tempoMedal(90, ['gold', 'gold'], rules)).toBe('silver');
    expect(tempoMedal(85, ['gold', 'silver'], rules)).toBe('bronze');
    expect(tempoMedal(100, ['gold', null, 'gold'], rules)).toBe('gold');
    expect(tempoMedal(95, ['bronze'], rules)).toBe('bronze');
  });

  it('ft_1_35.AC6 gives the share bronze from 80%, silver from 90%, gold at 100%, and none below', () => {
    expect([79, 80, 89, 90, 99, 100].map((p) => shareMedal(p, rules))).toEqual([null, 'bronze', 'bronze', 'silver', 'silver', 'gold']);
    expect(tempoMedal(75, ['gold'], rules)).toBeNull();
  });

  it('ft_1_35.AC6 a pass with no bar measured for steadiness takes the share\'s medal', () => {
    expect(tempoMedal(90, [], rules)).toBe('silver');
    expect(tempoMedal(100, [null, null], rules)).toBe('gold');
  });

  it('ft_1_35.AC6 never lowers a medal', () => {
    expect(raiseMedal('silver', 'bronze')).toBe('silver');
    expect(raiseMedal('silver', 'gold')).toBe('gold');
    expect(raiseMedal(undefined, null)).toBeUndefined();
  });
});
