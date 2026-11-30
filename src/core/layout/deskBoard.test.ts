import { describe, expect, it } from 'vitest';
import { deskBoardLayout } from './deskBoard';
import { rectBottom, rectRight, type Rect } from './rect';

const inside = (a: Rect, b: Rect): boolean => a.x >= b.x && a.y >= b.y && rectRight(a) <= rectRight(b) && rectBottom(a) <= rectBottom(b);
const overlap = (a: Rect, b: Rect): boolean => a.x < rectRight(b) && b.x < rectRight(a) && a.y < rectBottom(b) && b.y < rectBottom(a);

describe('the desk\'s close-up (ft_Y_17 step 6)', () => {
  // the main area with the strip at the foot, and without it, on the target screen
  for (const area of [{ w: 320, h: 163 }, { w: 320, h: 168 }, { w: 320, h: 180 }]) {
    it(`ft_Y_17.AC12 every part lies on its paper on the desk, the close-up fills the area, and no two parts overlap (${area.w} x ${area.h})`, () => {
      const top = 22;
      const l = deskBoardLayout(area, top);
      expect(inside(l.panel, { x: 0, y: 0, w: area.w, h: area.h })).toBe(true);
      const parts = [...l.errands.flatMap((e) => [e.picture, e.box]), ...l.counts.flatMap((c) => [c.picture, c.number]), l.xp, l.close, ...l.days.flatMap((d) => [d.number, d.bar, d.mark])];
      for (const p of parts) expect(inside(p, l.panel), JSON.stringify(p)).toBe(true);
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) expect(overlap(parts[i]!, parts[j]!), `${i} ${j}`).toBe(false);
      // the list's rows lie on its sheet, the week on its card, each number on its slip, all on the desk below the corners
      for (const e of l.errands) expect(inside(e.picture, l.sheet) && inside(e.box, l.sheet)).toBe(true);
      for (const day of l.days) expect(inside(day.number, l.card) && inside(day.bar, l.card) && inside(day.mark, l.card)).toBe(true);
      l.counts.forEach((c, i) => expect(inside(c.number, l.slips[i]!)).toBe(true));
      for (const paper of [l.sheet, l.card, ...l.slips]) {
        expect(paper.y).toBeGreaterThan(top);
        expect(rectBottom(paper)).toBeLessThanOrEqual(l.near);
        expect(inside(paper, l.panel)).toBe(true);
      }
      expect(overlap(l.sheet, l.card) || l.slips.some((s) => overlap(s, l.sheet) || overlap(s, l.card))).toBe(false);
      // the close-up fills the main area, the door that closes it in its top right corner below the corners' buttons
      expect(l.panel).toEqual({ x: 0, y: 0, w: area.w, h: area.h });
      expect(rectRight(l.close)).toBe(area.w - 8);
      expect(l.close.y).toBe(top);
      expect(l.errands).toHaveLength(8);
      expect(l.days).toHaveLength(7);
    });
  }
});
