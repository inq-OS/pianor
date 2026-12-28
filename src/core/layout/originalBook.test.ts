import { describe, expect, it } from 'vitest';
import { bookPages } from './bookPages';
import { numberPages, titlePage } from './originalBook';
import type { Rect } from './rect';

/** The student's open book on the 1920 x 1080 target at the game's zoom, its foot off the screen. */
const BOOK = { x: 1, y: 2, w: 318, h: 194 };
const inside = (r: Rect, page: Rect, slack = 1) => r.x >= page.x - slack && r.y >= page.y && r.x + r.w <= page.x + page.w && r.y + r.h <= page.y + page.h;
const apart = (a: Rect, b: Rect) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe('an old teaching book on the screen (ft_1_59)', () => {
  it('ft_1_59.AC9: five rows a page, on their page, over the page number, no press over another', () => {
    const { left, right } = bookPages(BOOK), pages = numberPages(BOOK);
    for (const [page, on] of [[pages.left, left], [pages.right, right]] as const) {
      expect(page.rows).toHaveLength(5);
      const presses = page.rows.flatMap((r) => [r.remark, r.open, r.dots]);
      presses.forEach((r, i) => {
        expect(inside(r, on)).toBe(true);
        expect(r.y + r.h).toBeLessThanOrEqual(on.y + on.h - 11);
        presses.slice(i + 1).forEach((other) => expect(apart(r, other)).toBe(true));
      });
      for (const r of page.rows) {
        expect(apart(r.staff, r.dots)).toBe(true);
        expect(r.number.right).toBeLessThan(r.staff.x);
        // the remark's sign stands on its press, clear of the figures over it and of the clef beside it
        expect(r.remarkSign.y).toBeGreaterThanOrEqual(r.number.y + 12);
        expect(r.remarkSign.y + 8).toBeLessThanOrEqual(r.remark.y + r.remark.h);
        expect(r.remarkSign.x + 8).toBeLessThanOrEqual(r.signs.clef - 3);
        // a played number's signs have the row's foot to themselves, under its smaller staff
        expect(r.staffOverSigns).toMatchObject({ x: r.staff.x, y: r.staff.y, w: r.staff.w });
        expect(r.signs.y).toBeGreaterThanOrEqual(r.staffOverSigns.y + r.staffOverSigns.h);
        expect(r.signs.y + 8).toBeLessThanOrEqual(r.open.y + r.open.h);
        expect(r.signs.y).toBeGreaterThanOrEqual(r.number.y + 12);
        expect(r.signs.end).toBeLessThan(r.dots.x);
        // big enough for a finger
        expect(r.dots.w).toBeGreaterThanOrEqual(15);
        expect(r.dots.h).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('ft_1_59.AC9: the title page gives every chapter a row on the right page, over the page number', () => {
    const { right } = bookPages(BOOK), { chapters } = titlePage(BOOK, 11);
    expect(chapters).toHaveLength(11);
    chapters.forEach((r, i) => {
      expect(inside(r, { ...right, h: right.h - 11 })).toBe(true);
      expect(r.h).toBeGreaterThanOrEqual(9);
      if (i > 0) expect(r.y).toBeGreaterThanOrEqual(chapters[i - 1]!.y + chapters[i - 1]!.h);
    });
  });
});
