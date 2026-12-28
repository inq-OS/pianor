import { describe, expect, it } from 'vitest';
import { tradePlan } from './tradePlan';

describe('bars traded, on the screen (ft_1_93.AC5)', () => {
  it('leaves the character seen over the sheet, with its line over the student\'s, as tall, and the rings over both', () => {
    for (const area of [{ x: 0, y: 90, w: 1920, h: 990 }, { x: 0, y: 60, w: 1280, h: 660 }]) {
      const { sheet, game, answer, rings } = tradePlan(area, 4);
      expect(sheet.y).toBeGreaterThan(area.y + area.h * 0.3);
      expect(game.h).toBe(answer.h);
      expect(answer.y).toBe(game.y + game.h);
      expect(answer.y + answer.h).toBeLessThanOrEqual(sheet.y + sheet.h);
      expect(rings).toHaveLength(4);
      for (const ring of rings) {
        expect(ring.y - ring.r).toBeGreaterThanOrEqual(sheet.y);
        expect(ring.y + ring.r).toBeLessThanOrEqual(game.y);
      }
    }
  });
});
