// Covers ft_1_39.AC1.
import { describe, expect, it } from 'vitest';
import { bookPages } from './bookPages';
import { lessonBookLayout } from './lessonBook';

/** The student's open book on the 1920 x 1080 target at the game's zoom, its foot off the screen. */
const BOOK = { x: 1, y: 2, w: 318, h: 194 };

describe('the lesson book layout (ft_1_39)', () => {
  it('ft_1_39.AC1 gives every topic of the longest area its own row above the tabs, half on each page', () => {
    const layout = lessonBookLayout(BOOK, 20, 18);
    expect(layout.rows).toHaveLength(20);
    const tabsY = layout.tabs[0]!.y;
    for (const row of layout.rows) expect(row.y + 7).toBeLessThan(tabsY);
    expect(new Set(layout.rows.map((r) => r.x)).size).toBe(2);
    const left = layout.rows.filter((r) => r.x === layout.rows[0]!.x);
    for (let i = 1; i < left.length; i++) expect(left[i]!.y - left[i - 1]!.y).toBeGreaterThanOrEqual(9);
    expect(left[0]!.y).toBeGreaterThan(layout.heading.y);
  });

  it('puts one tab per area over the page numbers, left to right, half on each page and none on the gutter', () => {
    const { tabs } = lessonBookLayout(BOOK, 6, 18), { left, right } = bookPages(BOOK);
    expect(tabs).toHaveLength(18);
    for (let i = 1; i < 18; i++) expect(tabs[i]!.x).toBeGreaterThanOrEqual(tabs[i - 1]!.x + tabs[i - 1]!.w);
    tabs.forEach((tab, i) => {
      const page = i < 9 ? left : right;
      expect(tab.x).toBeGreaterThanOrEqual(page.x);
      expect(tab.x + tab.w).toBeLessThanOrEqual(page.x + page.w);
      // big enough for a finger: one beside the next
      expect(tab.w).toBeGreaterThanOrEqual(14);
      expect(tab.h).toBeGreaterThanOrEqual(15);
    });
  });
});
