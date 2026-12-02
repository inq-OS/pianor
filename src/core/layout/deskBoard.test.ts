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
      const parts = [...l.errands.flatMap((e) => [e.picture, e.box, e.goal]), ...l.counts.flatMap((c) => [c.picture, c.number]), l.xp, l.close, ...l.days.flatMap((d) => [d.number, d.bar, d.mark]), ...l.notices.flatMap((n) => [n.title, n.level, n.calendar, n.days])];
      for (const p of parts) expect(inside(p, l.panel), JSON.stringify(p)).toBe(true);
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) expect(overlap(parts[i]!, parts[j]!), `${i} ${j}`).toBe(false);
      // the list's rows lie on its sheet, the week on its card, each number on its slip, all on the desk below the corners
      // at the desk's slant a part further back than its paper's middle moves toward the middle, as the paper's sides do:
      // it stays on its paper as the paper narrows (each row's paper is its rect scaled about the vanishing point)
      const onPaper = (r: Rect, paper: Rect) => {
        const scale = (y: number) => (y - l.vanish.y) / (l.near - l.vanish.y), k = scale(r.y + r.h / 2) / scale(paper.y + paper.h / 2);
        const left = l.vanish.x + (paper.x - l.vanish.x) * k, right = l.vanish.x + (rectRight(paper) - l.vanish.x) * k;
        return r.x >= left - 1 && rectRight(r) <= right + 1 && r.y >= paper.y && rectBottom(r) <= rectBottom(paper);
      };
      for (const e of l.errands) expect(onPaper(e.picture, l.sheet) && onPaper(e.box, l.sheet) && onPaper(e.goal, l.sheet)).toBe(true);
      for (const day of l.days) expect(onPaper(day.number, l.card) && onPaper(day.bar, l.card) && onPaper(day.mark, l.card)).toBe(true);
      // each of the teacher's pieces has its notice on the right: its name, its level bar, the calendar leaf and the days left
      for (const n of l.notices) expect([n.title, n.level, n.calendar, n.days].every((r) => onPaper(r, n.paper))).toBe(true);
      expect(l.vanish.y).toBeLessThan(l.far);
      l.counts.forEach((c, i) => expect(inside(c.number, l.slips[i]!)).toBe(true));
      for (const paper of [l.sheet, l.card, ...l.slips, ...l.notices.map((n) => n.paper)]) {
        expect(paper.y).toBeGreaterThan(l.far);
        expect(rectBottom(paper)).toBeLessThanOrEqual(l.near);
        expect(inside(paper, l.panel)).toBe(true);
      }
      expect(overlap(l.sheet, l.card) || l.slips.some((s) => overlap(s, l.sheet) || overlap(s, l.card))).toBe(false);
      const papers = [l.sheet, l.card, ...l.slips, ...l.notices.map((n) => n.paper)];
      for (let i = 0; i < papers.length; i++) for (let j = i + 1; j < papers.length; j++) expect(overlap(papers[i]!, papers[j]!), `paper ${i} ${j}`).toBe(false);
      expect(l.notices).toHaveLength(3);
      // the close-up fills the main area, the door that closes it in its top right corner below the corners' buttons
      expect(l.panel).toEqual({ x: 0, y: 0, w: area.w, h: area.h });
      expect(rectRight(l.close)).toBe(area.w - 8);
      expect(l.close.y).toBe(top);
      expect(l.errands).toHaveLength(8);
      expect(l.days).toHaveLength(7);
    });
  }
});
