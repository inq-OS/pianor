import { describe, expect, it } from 'vitest';
import { cardGrid, pagerBoxes } from './cardGrid';
import { rectCentre } from './rect';

describe('cardGrid', () => {
  const menu = { width: 320, height: 180, top: 54, margin: 6, rowHeight: 32, rowGap: 2 };

  it('puts two columns on a wide screen and one on a narrow one', () => {
    expect(cardGrid(menu)).toMatchObject({ columns: 2, cardWidth: 152 });
    expect(cardGrid({ ...menu, width: 299 })).toMatchObject({ columns: 1, cardWidth: 287 });
  });

  it('fits fewer cards per page once a pager row takes its room', () => {
    // 180 - 54 - 6 = 120 art pixels: three rows of 34, or two once the pager takes 22
    expect(cardGrid(menu)).toMatchObject({ singlePageMax: 6, perPage: 4 });
  });

  it('always keeps at least one row', () => {
    expect(cardGrid({ ...menu, height: 60 })).toMatchObject({ singlePageMax: 2, perPage: 2 });
  });

  it('places cards left to right, then down, centred where the menu always drew them', () => {
    const grid = cardGrid(menu);
    expect(rectCentre(grid.cell(0))).toEqual({ x: 82, y: 70, width: 152, height: 32 });
    expect(rectCentre(grid.cell(3))).toEqual({ x: 238, y: 104, width: 152, height: 32 });
  });
});

describe('cardGrid in a book', () => {
  it('fills the left page down, then the right page, as a book is read (the song list and the parts, d130)', () => {
    const grid = cardGrid({ width: 320, height: 157, top: 30, margin: 14, rowHeight: 28, rowGap: 2, columnGap: 18 });
    const rows = grid.perPage / grid.columns;
    // the first `rows` cards go down the left page, the next start the right page at the top
    for (let i = 0; i < rows; i++) expect(grid.pageCell(i, grid.perPage).x).toBe(grid.cell(0).x);
    for (let i = 1; i < rows; i++) expect(grid.pageCell(i, grid.perPage).y).toBeGreaterThan(grid.pageCell(i - 1, grid.perPage).y);
    expect(grid.pageCell(rows, grid.perPage)).toMatchObject({ x: grid.cell(1).x, y: grid.cell(1).y });
    // on an unpaged list the page holds `singlePageMax`
    const full = grid.singlePageMax / grid.columns;
    expect(grid.pageCell(full, grid.singlePageMax)).toMatchObject({ x: grid.cell(1).x, y: grid.cell(1).y });
  });

  it('shares a page\'s whole height out between its rows, so a taller screen spaces the cards out and leaves no empty foot', () => {
    // the piece book's page on the target screen under the strip (168 rows of main area), and the 124 rows it was made for
    for (const height of [150, 106]) {
      const grid = cardGrid({ width: 320, height, top: 23, margin: 14, rowHeight: 28, rowGap: 2, columnGap: 18 });
      for (const [capacity, reserved] of [[grid.perPage, 22], [grid.singlePageMax, 0]] as const) {
        const rows = capacity / grid.columns;
        const last = grid.pageCell(rows - 1, capacity);
        const free = height - 6 - reserved - (last.y + last.h);
        // what is left under the last row is only the rounding of the share: less than a cell per row
        expect(free).toBeGreaterThanOrEqual(0);
        expect(free).toBeLessThan(rows);
        expect(last.h).toBeGreaterThanOrEqual(28);
      }
    }
  });

  it('keeps one column down on a narrow screen', () => {
    const grid = cardGrid({ width: 200, height: 157, top: 30, margin: 14, rowHeight: 28, rowGap: 2 });
    expect(grid.pageCell(2, grid.perPage).x).toBe(grid.cell(2).x);
    expect(grid.pageCell(2, grid.perPage).y).toBeGreaterThan(grid.pageCell(1, grid.perPage).y);
  });
});

describe('pagerBoxes', () => {
  it('centres Previous and Next `PAGER_OFFSET` art pixels either side of the middle, on the bottom row', () => {
    const pager = pagerBoxes(320, 180);
    expect(rectCentre(pager.previous)).toEqual({ x: 90, y: 165, width: 60, height: 18 });
    expect(rectCentre(pager.next)).toEqual({ x: 230, y: 165, width: 60, height: 18 });
    expect(pager).toMatchObject({ labelY: 162, centreX: 160 });
  });
});
