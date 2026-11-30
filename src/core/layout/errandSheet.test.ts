// Covers ft_Y_17 rule "the loop" (the opened list: per errand its picture, the parent's words and a big tick box).
import { describe, expect, it } from 'vitest';
import { ERRAND_ROWS_MAX, errandSheetLayout } from './errandSheet';
import { rectBottom, rectRight } from './rect';

describe('the errand list sheet (ft_Y_17)', () => {
  it('has one row per errand, at most eight, and fits the main area of the smallest screen', () => {
    expect(errandSheetLayout(3).rows).toHaveLength(3);
    expect(errandSheetLayout(12).rows).toHaveLength(ERRAND_ROWS_MAX);
    expect(errandSheetLayout(0).rows).toHaveLength(1);
    const full = errandSheetLayout(ERRAND_ROWS_MAX);
    expect(full.width).toBeLessThanOrEqual(320);
    expect(full.height).toBeLessThanOrEqual(180);
  });

  it('keeps each row\'s picture, words and box apart and on the sheet, the box big enough for a small hand', () => {
    const sheet = errandSheetLayout(ERRAND_ROWS_MAX);
    for (const { picture, words, box } of sheet.rows) {
      expect(rectRight(picture)).toBeLessThan(words.x);
      expect(rectRight(words)).toBeLessThan(box.x);
      expect(rectRight(box)).toBeLessThan(sheet.width);
      expect(rectBottom(box)).toBeLessThan(sheet.height);
      expect(box.w).toBeGreaterThanOrEqual(14);
      // two lines of the font
      expect(words.h).toBeGreaterThanOrEqual(18);
    }
    sheet.rows.slice(1).forEach((row, i) => expect(row.box.y).toBeGreaterThanOrEqual(rectBottom(sheet.rows[i]!.box)));
    expect(sheet.rules).toHaveLength(ERRAND_ROWS_MAX - 1);
  });
});
