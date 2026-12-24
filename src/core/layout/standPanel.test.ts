import { describe, expect, it } from 'vitest';
import { clearOfWords, STAND_GAP, STAND_ROW, STAND_PICTURE, WORDED_GAP, standPanel, wordedPanel } from './standPanel';
import type { Rect } from './rect';

const inside = (inner: Rect, outer: Rect) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("the stand's panel of pictures (ft_1_08.AC11)", () => {
  const picture: Rect = { x: 0, y: 12, w: 320, h: 124 };

  it('ft_1_08.AC11 holds one cell per choice, each as big as a picture with room for its frame, in one row over the middle of the room', () => {
    const { panel, cells } = standPanel(picture, 2);
    expect(cells).toHaveLength(2);
    for (const cell of cells) {
      expect(cell.w).toBeGreaterThanOrEqual(STAND_PICTURE.w);
      expect(cell.h).toBeGreaterThanOrEqual(STAND_PICTURE.h);
      expect(inside(cell, panel)).toBe(true);
    }
    expect(overlap(cells[0]!, cells[1]!)).toBe(false);
    expect(cells[0]!.y).toBe(cells[1]!.y);
    expect(inside(panel, picture)).toBe(true);
    // centred on the picture, so the room shows round it on every side
    expect(Math.abs(panel.x + panel.w / 2 - (picture.x + picture.w / 2))).toBeLessThanOrEqual(1);
    expect(Math.abs(panel.y + panel.h / 2 - (picture.y + picture.h / 2))).toBeLessThanOrEqual(1);
  });

  it('ft_1_08.AC11 a longer list wraps into rows that stay on the picture, so a new minigame is only one more entry', () => {
    const { panel, cells } = standPanel(picture, 9);
    expect(cells).toHaveLength(9);
    expect(new Set(cells.map((c) => c.y)).size).toBeGreaterThan(1);
    for (const cell of cells) expect(inside(cell, panel)).toBe(true);
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) expect(overlap(cells[i]!, cells[j]!)).toBe(false);
    expect(inside(panel, picture)).toBe(true);
  });

  it('ft_1_08.AC11 the cells lie on whole layout pixels, so the pictures keep their pixels', () => {
    for (const n of [1, 2, 3, 5]) {
      const { panel, cells } = standPanel({ x: 3, y: 9, w: 301, h: 117 }, n);
      for (const r of [panel, ...cells]) for (const v of [r.x, r.y, r.w, r.h]) expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('a board whose pictures have their words under them keeps a wider gap, so two words never read as one phrase', () => {
    const room = { x: 0, y: 0, w: 320, h: 150 };
    const [a, b] = standPanel(room, 2, WORDED_GAP).cells;
    expect(b!.x - (a!.x + a!.w)).toBe(WORDED_GAP);
    expect(WORDED_GAP).toBeGreaterThanOrEqual(20);
  });

  it("the stand's five lie as three over two, the two between the three, spaced out", () => {
    const room = { x: 0, y: 12, w: 320, h: 163 };
    const { panel, cells } = standPanel(room, 5, STAND_GAP, STAND_ROW);
    const rows = [...new Set(cells.map((c) => c.y))];
    expect(rows).toHaveLength(2);
    expect(cells.filter((c) => c.y === rows[0]).length).toBe(3);
    // each of the lower two sits under the gap between two of the upper three, as rings are hung
    for (const [low, a, b] of [[3, 0, 1], [4, 1, 2]] as const) expect(Math.abs(cells[low]!.x + cells[low]!.w / 2 - (cells[a]!.x + cells[a]!.w + cells[b]!.x) / 2)).toBeLessThanOrEqual(1);
    expect(cells[1]!.x - (cells[0]!.x + cells[0]!.w)).toBe(STAND_GAP);
    expect(STAND_GAP).toBeGreaterThan(6);
    expect(inside(panel, room)).toBe(true);
  });

  it('ft_1_08.AC11 a list too long for three to a row takes a fourth, so the board stays in the room and clear of the buttons along its top', () => {
    const room = { x: 0, y: 0, w: 320, h: 180 };
    // the row of small buttons at the room's top (Back, the hand of a power user, the backpack, the gear) ends here
    const buttonsFoot = 18;
    for (let n = 1; n <= 16; n++) {
      const { panel, cells } = standPanel(room, n, STAND_GAP, STAND_ROW);
      expect(inside(panel, room)).toBe(true);
      for (const cell of cells) expect(cell.y).toBeGreaterThanOrEqual(buttonsFoot);
      expect(cells.filter((c) => c.y === cells[0]!.y).length).toBe(n <= 12 ? Math.min(n, 3) : 4);
    }
  });

  it('ft_1_66.AC14 the plates of the words never touch one another or a picture of the next row, however many can be met', () => {
    const room: Rect = { x: 0, y: 0, w: 320, h: 180 };
    for (const wide of [20, 45, 70]) for (let n = 1; n <= 8; n++) {
      const { panel, cells } = wordedPanel(room, Array.from({ length: n }, (_, i) => (i % 2 ? wide : 24)));
      expect(inside(panel, room)).toBe(true);
      const plates = cells.map((c, i): Rect => ({ x: c.x + c.w / 2 - (i % 2 ? wide : 24) / 2, y: c.y + c.h, w: i % 2 ? wide : 24, h: 18 }));
      plates.forEach((a, i) => { for (const b of [...plates.slice(i + 1), ...cells]) expect(overlap(a, b), `${n} of ${wide}`).toBe(false); });
    }
  });
});

describe('a board that answers a spoken line (ft_1_37.AC6)', () => {
  const area: Rect = { x: 27, y: 15, w: 266, h: 150 }, panel: Rect = { x: 113, y: 72, w: 94, h: 46 };
  const at = (words: Rect) => ({ ...panel, y: panel.y + clearOfWords(panel, words, area) });

  it('stays in the middle where the words are clear of it', () => {
    expect(at({ x: 60, y: 30, w: 170, h: 18 })).toEqual(panel);
    expect(at({ x: 30, y: 80, w: 60, h: 18 })).toEqual(panel);
  });

  it('never covers the words, wherever they stand, and stays on the picture', () => {
    for (let y = area.y; y <= area.y + area.h - 18; y++) {
      const words = { x: 60, y, w: 170, h: 18 }, placed = at(words);
      expect(overlap(placed, words), `words at ${y}`).toBe(false);
      expect(inside(placed, area), `words at ${y}`).toBe(true);
    }
  });

  it('with no room over or under the words it covers as little of them as it can', () => {
    const low: Rect = { ...area, h: 60 }, words = { x: 60, y: 24, w: 170, h: 18 }, middle = { ...panel, y: 22 };
    // 13 rows of the words from the picture's foot, all 18 from its middle or its top
    expect(middle.y + clearOfWords(middle, words, low)).toBe(low.y + low.h - panel.h);
  });
});
