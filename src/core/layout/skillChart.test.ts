// Covers ft_1_47.AC1 (one spoke per axis) and ft_1_47.AC2 (the solid shape holds the best, the ring the current value).
import { describe, expect, it } from 'vitest';
import { SKILL_AXES, type SkillValue } from '../progression/skillChart';
import { radarLayout } from './skillChart';

const values = (best: number | null, now: number | null): SkillValue[] => SKILL_AXES.map((axis) => ({ axis, best, now }));
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('the radar layout (ft_1_47)', () => {
  it('ft_1_47.AC1 has one spoke, one symbol and one ring corner per axis, the first at the top', () => {
    const layout = radarLayout(values(100, 100), 30);
    expect(layout.axes.map((a) => a.axis)).toEqual([...SKILL_AXES]);
    expect(layout.rings.every((r) => r.length === SKILL_AXES.length)).toBe(true);
    const top = layout.axes[0]!;
    expect(top.spoke.x).toBe(layout.centre.x);
    expect(top.spoke.y).toBe(layout.centre.y - 30);
  });

  it('ft_1_47.AC2 puts the best and the current value on a spoke by their share of its length; no evidence is the centre', () => {
    const layout = radarLayout([{ axis: 'reading', best: 80, now: 40 }, ...values(null, null).slice(1)], 30);
    const a = layout.axes[0]!;
    expect(dist(layout.centre, a.best)).toBeCloseTo(24, 0);
    expect(dist(layout.centre, a.now)).toBeCloseTo(12, 0);
    expect(layout.axes.slice(1).every((x) => x.best.x === layout.centre.x && x.best.y === layout.centre.y)).toBe(true);
  });

  it('keeps every symbol inside the picture, with its number on the side away from the centre', () => {
    const layout = radarLayout(values(50, 50), 30);
    for (const a of layout.axes) {
      expect(a.symbol.x).toBeGreaterThanOrEqual(0);
      expect(a.symbol.y).toBeGreaterThanOrEqual(0);
      expect(a.symbol.x + a.symbol.w).toBeLessThanOrEqual(layout.w);
      expect(a.symbol.y + a.symbol.h).toBeLessThanOrEqual(layout.h);
      expect(a.side).toBe(a.symbol.x + a.symbol.w / 2 < layout.centre.x ? 'left' : 'right');
    }
  });
});
