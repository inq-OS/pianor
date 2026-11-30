import { describe, expect, it } from 'vitest';
import { deskBoardLayout } from './deskBoard';
import { rectBottom, rectRight, type Rect } from './rect';

const inside = (a: Rect, b: Rect): boolean => a.x >= b.x && a.y >= b.y && rectRight(a) <= rectRight(b) && rectBottom(a) <= rectBottom(b);
const overlap = (a: Rect, b: Rect): boolean => a.x < rectRight(b) && b.x < rectRight(a) && a.y < rectBottom(b) && b.y < rectBottom(a);

describe('the desk\'s close-up (ft_Y_17 step 6)', () => {
  // the main area with the strip at the foot, and without it, on the target screen
  for (const area of [{ w: 320, h: 168 }, { w: 320, h: 180 }]) {
    it(`ft_Y_17.AC12 every part lies on the sheet, the sheet in the area, and no two parts overlap (${area.w} x ${area.h})`, () => {
      const top = 22;
      const l = deskBoardLayout(area, top);
      expect(l.panel.y).toBeGreaterThanOrEqual(top);
      expect(inside(l.panel, { x: 0, y: 0, w: area.w, h: area.h })).toBe(true);
      const parts = [...l.errands.flatMap((e) => [e.picture, e.box]), ...l.counts.flatMap((c) => [c.picture, c.number]), l.xp, l.close, ...l.days.flatMap((d) => [d.number, d.bar])];
      for (const p of parts) expect(inside(p, l.panel), JSON.stringify(p)).toBe(true);
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) expect(overlap(parts[i]!, parts[j]!), `${i} ${j}`).toBe(false);
      // the door that closes it sits in the sheet's top right corner
      expect(rectRight(l.close)).toBe(rectRight(l.panel) - 8);
      expect(l.errands).toHaveLength(8);
      expect(l.days).toHaveLength(7);
    });
  }
});
