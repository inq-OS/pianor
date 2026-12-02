import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../core/random';
import { SILENCE, ambienceOf } from '../../../core/sound/ambience';
import { plan, startPlan } from './plan';

describe('the plan of a place\'s sound (ft_1_40)', () => {
  it('ft_1_40.AC5 a minute of the knoll by day has gusts, waves, gulls and the fire breathing, in time order, never the same twice', () => {
    const rng = mulberry32(1);
    const state = startPlan(0);
    const events = plan(ambienceOf('knoll', 1, 'day'), state, 60, rng);
    const kinds = new Set(events.map((e) => e.kind));
    expect([...kinds].sort()).toEqual(['glow', 'gull', 'gust', 'wave']);
    expect(events.map((e) => e.at)).toEqual([...events.map((e) => e.at)].sort((a, b) => a - b));
    // the gaps between gull calls differ: no loop to hear
    const gulls = events.filter((e) => e.kind === 'gull').map((e) => e.at);
    expect(gulls.length).toBeGreaterThanOrEqual(2);
    const gaps = gulls.slice(1).map((t, i) => t - gulls[i]!);
    expect(new Set(gaps.map((g) => g.toFixed(2))).size).toBe(gaps.length);
  });

  it('ft_1_40.AC5 a second call carries on where the first stopped', () => {
    const rng = mulberry32(2);
    const state = startPlan(0);
    const first = plan(ambienceOf('room', 2, 'day'), state, 10, rng);
    const second = plan(ambienceOf('room', 2, 'day'), state, 20, rng);
    const last = Math.max(...first.filter((e) => e.kind === 'glow').map((e) => e.at));
    expect(Math.min(...second.filter((e) => e.kind === 'glow').map((e) => e.at))).toBeGreaterThan(last);
  });

  it('silence plans nothing', () => {
    expect(plan(SILENCE, startPlan(0), 60, mulberry32(3))).toEqual([]);
  });

  it('waves never overlap: each starts once the last has washed back', () => {
    const waves = plan(ambienceOf('knoll', 3, 'day'), startPlan(0), 120, mulberry32(4)).filter((e) => e.kind === 'wave');
    for (let i = 1; i < waves.length; i++) {
      const prev = waves[i - 1]!;
      expect(waves[i]!.at).toBeGreaterThanOrEqual(prev.at + prev.rise + prev.fall);
    }
  });
});
