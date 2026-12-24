import { describe, expect, it } from 'vitest';
import { lastWordPlan } from './lastWordPlan';

describe('where the parts of the last word stand (ft_1_85.AC6)', () => {
  it.each([[1920, 1000], [1280, 660], [1024, 700]])('nothing covers another part at %d x %d, and the character is seen above', (w, h) => {
    const area = { x: 0, y: 80, w, h };
    const plan = lastWordPlan(area, 8, 3);
    expect(plan.table.y - area.y).toBeGreaterThan(h * 0.3);
    expect(plan.rings).toHaveLength(8);
    for (const ring of plan.rings) {
      expect(ring.y - ring.r).toBeGreaterThanOrEqual(plan.sheet.y);
      expect(ring.y + ring.r).toBeLessThanOrEqual(plan.staff.y);
    }
    expect(plan.staff.y + plan.staff.h).toBe(plan.sheet.y + plan.sheet.h);
    // with no cards the same sheet is larger, from the same top, and stays on the table
    expect(plan.alone.staff).toMatchObject({ x: plan.staff.x, y: plan.staff.y, w: plan.staff.w });
    expect(plan.alone.staff.h).toBeGreaterThan(1.5 * plan.staff.h);
    expect(plan.alone.sheet.y + plan.alone.sheet.h).toBeLessThan(plan.table.y + plan.table.h);
    plan.cards.forEach((card, i) => {
      expect(card.y).toBeGreaterThan(plan.staff.y + plan.staff.h);
      expect(card.y + card.h).toBeLessThan(area.y + area.h);
      expect(card.x + card.w).toBeLessThan(i + 1 < plan.cards.length ? plan.cards[i + 1]!.x : area.x + area.w);
    });
  });
});
