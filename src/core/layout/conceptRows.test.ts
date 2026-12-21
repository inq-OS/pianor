// The concept ladders' rows on the player's card (ft_0_10.AC13, core_22.AC19).
import { describe, expect, it } from 'vitest';
import { conceptRowsLayout } from './conceptRows';

const branches = ['C4', 'C3', 'G4', 'C5', 'G2', 'C2', 'C6', 'C4±'].map((mark) => ({ mark }));

describe('the concept rows on the card (ft_0_10.AC13)', () => {
  it('core_22.AC19 the reading branches stand three to a line after one symbol, the other ladders two to a line with their own', () => {
    const { cells, lines } = conceptRowsLayout([...branches, {}, {}, {}], 252, 16, 4);
    expect(lines).toBe(5);
    expect(cells.map((c) => c.line)).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4]);
    expect(cells.map((c) => c.symbol)).toEqual([true, false, false, false, false, false, false, false, true, true, true]);
    // the branches' columns line up: the first row's room for the symbol is left empty under it
    expect(cells[3]!.x).toBe(16);
    expect(cells[0]!.x + cells[0]!.w).toBe(cells[3]!.x + cells[3]!.w);
    expect(cells[1]!.x).toBe(cells[4]!.x);
  });

  it('no row runs over the next one or the card\'s edge', () => {
    const { cells } = conceptRowsLayout([...branches, {}, {}, {}], 252, 16, 4);
    cells.forEach((cell, i) => {
      expect(cell.x + cell.w).toBeLessThanOrEqual(252);
      const next = cells[i + 1];
      if (next?.line === cell.line) expect(next.x).toBeGreaterThanOrEqual(cell.x + cell.w + 4);
    });
  });
});
