// Covers ft_1_35.AC3: the one struggle rule (rule 8).
import { describe, expect, it } from 'vitest';
import { autotrainRulesFor } from './rules';
import { struggle } from './struggle';

const rules = autotrainRulesFor(undefined);

describe('the struggle rule (ft_1_35 rule 8)', () => {
  it('ft_1_35.AC3 one uneven bar is a wobble; two uneven or slow bars within four are a struggle', () => {
    expect(struggle(['clean', 'uneven', 'clean'], rules)).toBeNull();
    expect(struggle(['uneven', 'clean', 'clean', 'slow'], rules)).toEqual([0, 3]);
    // the first of them fell out of the last four
    expect(struggle(['uneven', 'clean', 'clean', 'clean', 'slow'], rules)).toBeNull();
  });

  it('ft_1_35.AC3 a stop is a struggle at once', () => {
    expect(struggle(['clean', 'stop'], rules)).toEqual([1]);
  });

  it('ft_1_35.AC3 a wrong key or a rush is not a lost pace (the fix and the rushing stop take them)', () => {
    expect(struggle(['wrong', 'rush', 'wrong', 'clean'], rules)).toBeNull();
  });

  it('ft_1_35.AC8 reads the player\'s own number of bars', () => {
    expect(struggle(['clean', 'uneven'], autotrainRulesFor({ autotrain: { numbers: { struggleBars: 1 } } }))).toEqual([1]);
  });
});
