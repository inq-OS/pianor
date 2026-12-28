import { describe, expect, it } from 'vitest';
import { flowLine, placeColumns, REGISTER, registerLayout, registerRows } from './register';

/** The teacher's pages (d145): plain application pages, two columns across the main area, no book. */
describe('registerLayout', () => {
  it('lays two columns over the whole main area with a narrow margin and gutter, no room lost to a picture', () => {
    const r = registerLayout(320, 157);
    expect(r.book).toEqual({ x: REGISTER.side, y: REGISTER.top, w: 320 - 2 * REGISTER.side, h: 157 - REGISTER.top - 1 });
    expect(r.mid).toBe(160);
    expect(r.left).toEqual({ x: REGISTER.margin, w: 160 - REGISTER.margin - REGISTER.gutter / 2 });
    expect(r.right).toEqual({ x: 160 + REGISTER.gutter / 2, w: 160 - REGISTER.margin - REGISTER.gutter / 2 });
    expect(r.top).toBe(REGISTER.top + 4);
    expect(r.bottom).toBe(157 - 4);
    // the columns use most of the screen
    expect(r.left.w + r.right.w).toBeGreaterThan(0.9 * 320);
    expect(r.bottom - r.top).toBeGreaterThan(0.9 * 157);
  });

  it('keeps whole cells on an odd width', () => {
    const r = registerLayout(321, 157);
    expect(Number.isInteger(r.mid)).toBe(true);
    expect(Number.isInteger(r.right.x)).toBe(true);
    expect(r.right.x).toBeGreaterThan(r.left.x + r.left.w);
  });
});

describe('flowLine', () => {
  it('writes the names along a line and starts a new one when the next does not fit', () => {
    expect(flowLine([20, 20, 20], 100, 6)).toEqual([{ x: 0, line: 0 }, { x: 26, line: 0 }, { x: 52, line: 0 }]);
    expect(flowLine([40, 40, 40], 100, 6)).toEqual([{ x: 0, line: 0 }, { x: 46, line: 0 }, { x: 0, line: 1 }]);
  });

  it('starts its first line further in, and the next ones at the line\'s start', () => {
    expect(flowLine([40, 40, 40], 100, 6, 50)).toEqual([{ x: 50, line: 0 }, { x: 0, line: 1 }, { x: 46, line: 1 }]);
    expect(flowLine([60, 30], 100, 6, 50)).toEqual([{ x: 0, line: 1 }, { x: 66, line: 1 }]);
  });

  it('puts a name wider than the line on a line of its own', () => {
    expect(flowLine([10, 150, 10], 100, 6)).toEqual([{ x: 0, line: 0 }, { x: 0, line: 1 }, { x: 0, line: 2 }]);
    expect(flowLine([], 100, 6)).toEqual([]);
  });
});

describe('placeColumns', () => {
  it('sets the columns side by side with the gap asked for when they fit', () => {
    expect(placeColumns([10, 20, 30], 100, 4)).toEqual({ x: [0, 14, 38], end: 68 });
  });

  it('narrows the gap, never below one cell, to fit a page', () => {
    // 10 + 20 + 30 = 60 in 64: two gaps of 2
    expect(placeColumns([10, 20, 30], 64, 4)).toEqual({ x: [0, 12, 34], end: 64 });
    expect(placeColumns([10, 20, 30], 40, 4)).toEqual({ x: [0, 11, 32], end: 62 });
    expect(placeColumns([], 40, 4)).toEqual({ x: [], end: 0 });
  });
});

describe('registerRows', () => {
  it('fits as many ruled lines as the page holds, fewer when a pager takes the foot', () => {
    expect(registerRows(40, 120, 13)).toEqual({ single: 6, paged: 5 });
    expect(registerRows(40, 45, 13)).toEqual({ single: 1, paged: 1 });
  });
});
