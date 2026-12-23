import { describe, expect, it } from 'vitest';
import { rectBottom, rectRight } from './rect';
import { versionsCardLayout } from './versionsCard';

describe('the versions card', () => {
  it('ft_1_80.AC11 every row and button stays on the card and the card on the screen, however many versions', () => {
    for (const [w, h] of [[240, 135], [320, 157], [480, 270]] as const) for (const total of [1, 3, 9, 104]) for (const apart of [false, true]) {
      const { panel, rows, foot, slice } = versionsCardLayout(w, h, total, 0, apart);
      expect(panel.y).toBeGreaterThanOrEqual(0);
      expect(rectBottom(panel)).toBeLessThanOrEqual(h);
      expect(slice.count).toBeGreaterThanOrEqual(Math.min(total, 3));
      for (const { row, side } of rows) {
        expect(rectBottom(row)).toBeLessThanOrEqual(foot.left.y);
        expect(rectRight(row)).toBeLessThan(side.x);
      }
      expect(rectRight(foot.left)).toBeLessThan(foot.undo.x);
      expect(rectRight(foot.undo)).toBeLessThan(foot.previous.x);
      expect(rectRight(foot.next)).toBeLessThan(foot.right.x);
      expect(rectRight(foot.right)).toBeLessThanOrEqual(rectRight(panel));
    }
  });

  it('ft_1_80.AC11 the page buttons stay in place on a shorter last page, and the leaving version stands apart', () => {
    const first = versionsCardLayout(320, 157, 9, 0), last = versionsCardLayout(320, 157, 9, 9);
    expect(last.slice.count).toBeLessThan(first.slice.count);
    expect(last.foot).toEqual(first.foot);
    // opened at the page that holds a row
    const held = versionsCardLayout(320, 157, 9, { of: 5 }).slice;
    expect(held.first).toBeLessThanOrEqual(5);
    expect(held.first + held.count).toBeGreaterThan(5);
    const [a, b, c] = versionsCardLayout(480, 270, 3, 0, true).rows.map((r) => r.row.y);
    expect(c! - b!).toBeGreaterThan(b! - a!);
  });
});
