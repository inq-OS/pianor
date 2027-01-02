import { describe, expect, it } from 'vitest';
import { bookPages } from './bookPages';
import { BOOKS_A_SPREAD, lessonSlip, numberPages, stackPage, titlePage } from './originalBook';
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
        // the remark's sign stands on its press, clear of the figures and of the prize over it
        expect(r.remarkSign.y).toBeGreaterThanOrEqual(r.number.y + 12);
        expect(r.remarkSign.y).toBeGreaterThanOrEqual(r.prize.y + 7);
        expect(r.remarkSign.y + 8).toBeLessThanOrEqual(r.remark.y + r.remark.h);
        // the prize stands in front of the number, with room for two figures between it and the staff
        expect(r.number.right - 18).toBeGreaterThanOrEqual(r.prize.x + 3);
        // big enough for a finger
        expect(r.dots.w).toBeGreaterThanOrEqual(15);
        expect(r.dots.h).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('ft_1_59.AC17: the lessons\' slip hangs under its press, over it at the screen\'s foot, and stays on the screen', () => {
    const screen = { w: 320, h: 180 }, on = { x: 0, y: 0, w: 320, h: 180 };
    const under = lessonSlip(2, 90, { x: 20, y: 60, w: 70, h: 17 }, screen), over = lessonSlip(2, 90, { x: 280, y: 145, w: 30, h: 17 }, screen);
    expect(under.panel.y).toBeGreaterThanOrEqual(77);
    expect(over.panel.y + over.panel.h).toBeLessThanOrEqual(145);
    for (const s of [under, over, lessonSlip(10, 120, { x: 20, y: 12, w: 14, h: 12 }, screen)]) {
      expect(inside(s.panel, on, 0)).toBe(true);
      s.lines.forEach((l) => expect(inside(l, s.panel, 0)).toBe(true));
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

  it('ft_1_59.AC18: the books of the stack stand down the left page and then the right one, each a row big enough for a finger', () => {
    const { left, right } = bookPages(BOOK), rows = stackPage(BOOK, 6);
    expect(rows.map((r) => (inside(r, { ...left, h: left.h - 11 }) ? 'left' : inside(r, { ...right, h: right.h - 11 }) ? 'right' : 'off'))).toEqual(['left', 'left', 'left', 'left', 'right', 'right']);
    rows.forEach((r, i) => {
      expect(r.h).toBeGreaterThanOrEqual(28);
      rows.slice(i + 1).forEach((other) => expect(apart(r, other)).toBe(true));
    });
    // a stack that grows goes on over the page, its rows no smaller
    expect(stackPage(BOOK, 11)).toEqual(stackPage(BOOK, BOOKS_A_SPREAD));
    expect(stackPage(BOOK, 11).slice(0, 6)).toEqual(rows);
  });
});
