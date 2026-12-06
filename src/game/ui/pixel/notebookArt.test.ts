// Covers ft_Y_17 / ft_Y_21: the errand list is one notebook with its cover folded back, on the desk and in the backpack's sheet.
import { describe, expect, it } from 'vitest';
import { C } from './palette';
import { notebookSheet, notebookTone, NOTEBOOK, PAGE_FROM } from './notebookArt';

describe('the errand list as a notebook with its cover folded back', () => {
  it('has leather on the left, a stitched spine, then ruled paper with its edges stacked at the right and the foot', () => {
    const w = 240, h = 120, sheet = notebookSheet(w, h, [40, 80]);
    expect([sheet.width, sheet.height]).toEqual([w, h]);
    expect(notebookTone(5, 50, w, h)).not.toBeNull();
    expect(notebookTone(PAGE_FROM + 20, 50, w, h)).toBeNull();
    // the cover is browns, the page buffs
    const leather = new Set<number>([C.umberDeep, C.umberDark, C.brownDark, C.brown, C.brownLight, C.orangeLight, C.honey]);
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < NOTEBOOK.cover; x++) expect(leather.has(sheet.pixels[y * w + x]!), `${x},${y}`).toBe(true);
    expect(leather.has(sheet.pixels[50 * w + PAGE_FROM + 30]!)).toBe(false);
    // the four corners are worn round
    expect(sheet.pixels[0]).toBe(C.clear);
    expect(sheet.pixels[w - 1]).toBe(C.clear);
  });
});
