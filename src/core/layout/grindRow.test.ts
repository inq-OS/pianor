import { describe, expect, it } from 'vitest';
import { chipWindow, GRIND_ROW, grindRow } from './grindRow';
import { rectRight } from './rect';

const WIDTH = 320;

describe('the grind screen\'s row under the staff (ft_1_67 rule 11)', () => {
  it('ft_1_67.AC7 chips, rings and start stand side by side, none over another', () => {
    const row = grindRow(WIDTH, 150, 4, 0, 2);
    expect(row.arrows).toBeNull();
    expect(row.chips.map((c) => c.index)).toEqual([0, 1, 2, 3]);
    row.chips.slice(1).forEach((c, i) => expect(c.box.x).toBeGreaterThan(rectRight(row.chips[i]!.box)));
    expect(row.rings).toHaveLength(2);
    expect(row.rings[0]!.cx - row.rings[0]!.r).toBeGreaterThan(rectRight(row.chips[3]!.box));
    expect(row.start.x).toBeGreaterThan(row.rings[1]!.cx + row.rings[1]!.r);
    expect(rectRight(row.start)).toBeLessThanOrEqual(WIDTH);
    for (const box of [...row.chips.map((c) => c.box), row.start]) {
      expect(box.y).toBeGreaterThanOrEqual(150);
      expect(box.y + box.h).toBeLessThanOrEqual(150 + GRIND_ROW.rows);
    }
  });

  it('more chips than fit stand between two arrows, clear of the rings', () => {
    const row = grindRow(WIDTH, 150, 20, 5, GRIND_ROW.ringsMost);
    expect(row.arrows).not.toBeNull();
    expect(row.chips[0]!.index).toBe(5);
    expect(row.chips[0]!.box.x).toBeGreaterThan(rectRight(row.arrows!.before));
    expect(row.arrows!.after.x).toBeGreaterThan(rectRight(row.chips.at(-1)!.box));
    expect(rectRight(row.arrows!.after)).toBeLessThan(row.rings[0]!.cx - row.rings[0]!.r);
  });

  it('the window moves only as far as it must to hold the chip worked on', () => {
    const shown = grindRow(WIDTH, 0, 20, 0, 2).chips.length;
    expect(chipWindow(WIDTH, 20, 3, 0)).toBe(0);
    expect(chipWindow(WIDTH, 20, shown, 0)).toBe(1);
    expect(chipWindow(WIDTH, 20, 2, 8)).toBe(2);
    expect(chipWindow(WIDTH, 20, 19, 0)).toBe(20 - shown);
    expect(chipWindow(WIDTH, 3, 2, 0)).toBe(0);
  });

  it('too many laps for rings leave their place to a count', () => {
    expect(grindRow(WIDTH, 0, 3, 0, GRIND_ROW.ringsMost + 1).rings).toEqual([]);
  });
});
