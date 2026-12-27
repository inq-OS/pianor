// Covers ft_1_61.AC16 (the shelf's cards stand over their keys).
import { describe, expect, it } from 'vitest';
import { shelfCard } from './colourShelf';

describe('the shelf of songs, laid out (ft_1_61)', () => {
  it('ft_1_61.AC16 every card stands inside the area, in the middle of its key, with its picture over its key\'s bubble', () => {
    for (const area of [{ x: 0, y: 40, w: 1920, h: 700 }, { x: 0, y: 40, w: 1280, h: 900 }, { x: 0, y: 40, w: 1920, h: 380 }]) {
      for (let column = 0; column < 7; column++) {
        for (const lifted of [false, true]) {
          const { card, picture, key } = shelfCard(column, area, lifted);
          expect(card.x + card.w / 2).toBeCloseTo((area.w / 7) * (column + 0.5));
          expect(card.y).toBeGreaterThanOrEqual(area.y);
          expect(card.y + card.h).toBeLessThanOrEqual(area.y + area.h);
          expect(picture.y + picture.h).toBeLessThan(key.y - key.r);
          expect(key.y + key.r).toBeLessThan(card.y + card.h);
          expect(picture.w).toBeGreaterThan(card.h * 0.3);
        }
      }
    }
    expect(shelfCard(2, { x: 0, y: 0, w: 700, h: 400 }, true).card.y).toBeLessThan(shelfCard(2, { x: 0, y: 0, w: 700, h: 400 }, false).card.y);
  });
});
