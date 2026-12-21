// Covers ft_1_35.AC8: the teacher's numbers and aids per player, over the live System config values.
import { afterEach, describe, expect, it } from 'vitest';
import { applyTunables, brokenOrders, TUNABLES } from '../system/tunables';
import { AUTOTRAIN_BOUNDS, AUTOTRAIN_RULES, autotrainRulesFor } from './rules';

afterEach(() => {
  applyTunables({});
});

describe('the Autotrainer\'s rules for one player (ft_1_35 rules 18 and 20)', () => {
  it('ft_1_35.AC8 merges a player\'s numbers over the live rules at call time, never copied at load', () => {
    applyTunables({ 'learn.autotrain.fixLaps': 4 });
    expect(autotrainRulesFor(undefined).fixLaps).toBe(4);
    expect(autotrainRulesFor({ autotrain: { numbers: { fixLaps: 3 } } }).fixLaps).toBe(3);
    applyTunables({});
    expect(autotrainRulesFor(undefined).fixLaps).toBe(AUTOTRAIN_RULES.fixLaps);
  });

  it('ft_1_35.AC8 keeps a number out of its tunable\'s bounds within them', () => {
    const rules = autotrainRulesFor({ autotrain: { numbers: { tempoStep: 400, slowBy: -1, holdPasses: 2.4 } } });
    expect(rules.tempoStep).toBe(AUTOTRAIN_BOUNDS.tempoStep.max);
    expect(rules.slowBy).toBe(AUTOTRAIN_BOUNDS.slowBy.min);
    expect(rules.holdPasses).toBe(2);
  });

  it('ft_1_35.AC8 keeps the live pair when a player\'s numbers would break its order', () => {
    const rules = autotrainRulesFor({ autotrain: { numbers: { bronzeFrom: 0.95, slowBy: 0.3, rushBy: 0.2 } } });
    expect([rules.bronzeFrom, rules.silverFrom, rules.slowBy, rules.rushBy]).toEqual([0.8, 0.9, 0.05, 0.15]);
  });

  it('ft_1_35.AC8 has every aid on unless the teacher switched it off', () => {
    expect(Object.values(autotrainRulesFor(undefined).aids).every(Boolean)).toBe(true);
    const aids = autotrainRulesFor({ autotrain: { aids: { walk: false } } }).aids;
    expect(aids.walk).toBe(false);
    expect(aids.passClick).toBe(true);
  });

  it('ft_1_35.AC8 the numbers are tunables of the Learn group in their bounds and orders', () => {
    const ids = TUNABLES.filter((t) => t.id.startsWith('learn.autotrain.')).map((t) => t.key);
    expect(ids.sort()).toEqual(Object.keys(AUTOTRAIN_RULES).sort());
    expect(brokenOrders({ 'learn.autotrain.bronzeFrom': 0.9, 'learn.autotrain.silverFrom': 0.9 })).toHaveLength(1);
    expect(brokenOrders({ 'learn.autotrain.rushBy': 0.04 })).toHaveLength(1);
    expect(applyTunables({ 'learn.autotrain.silverFrom': 1 }).refused).toEqual([{ id: 'learn.autotrain.silverFrom', reason: 'out-of-range' }]);
  });
});
