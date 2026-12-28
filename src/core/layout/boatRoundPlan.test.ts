import { describe, expect, it } from 'vitest';
import { boatRoundPlan } from './boatRoundPlan';

describe('the boat round on the screen (ft_1_86.AC6)', () => {
  it('leaves the fisherman seen over the sheet, and the rings over the staff in one row', () => {
    const area = { x: 0, y: 90, w: 1920, h: 990 }, plan = boatRoundPlan(area, 8);
    expect(plan.sheet.y).toBeGreaterThan(area.y + area.h * 0.3);
    expect(plan.sheet.y + plan.sheet.h).toBe(area.y + area.h);
    expect(plan.rings).toHaveLength(8);
    for (const ring of plan.rings) {
      expect(ring.y - ring.r).toBeGreaterThanOrEqual(plan.sheet.y);
      expect(ring.y + ring.r).toBeLessThanOrEqual(plan.staff.y);
    }
    expect(plan.rings[0]!.x + plan.rings[7]!.x).toBe(area.w);
  });

  it('stands higher for a page of three lines, with the fisherman\'s head still over it', () => {
    const area = { x: 0, y: 90, w: 1920, h: 990 }, [two, three] = [boatRoundPlan(area, 6), boatRoundPlan(area, 6, 6, 3)];
    expect(three.staff.h).toBeGreaterThan(1.1 * two.staff.h);
    expect(three.sheet.y).toBeGreaterThan(area.y + area.h * 0.24);
  });
});
