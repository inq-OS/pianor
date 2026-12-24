import { describe, expect, it } from 'vitest';
import { bearingOf } from '../../src/core/character/bearing';
import { dialsNow } from '../../src/game/humming';

describe('how the game\'s characters move by their nature (ft_1_24.AC13)', () => {
  const day = { phase: 'day', wind: 1 } as const, storm = { phase: 'day', wind: 3 } as const, night = { phase: 'night', wind: 1 } as const;
  const step = (...of: Parameters<typeof dialsNow>) => bearingOf(dialsNow(...of)).step;

  it('ft_1_24.AC13 the traveler walks slower than the fisherman by a step anyone sees, slower yet at night, and a storm makes the fisherman hurry', () => {
    expect(step('fisherman', undefined, day)).toBeGreaterThan(1.15 * step('traveller', undefined, day));
    expect(step('traveller', undefined, night)).toBeLessThan(0.9 * step('traveller', undefined, day));
    expect(step('fisherman', undefined, storm)).toBeGreaterThan(1.1 * step('fisherman', undefined, day));
  });

  it('ft_1_24.AC13 the admin\'s dials move a character too, and one with no music of its own is as is usual', () => {
    expect(step('traveller', { pace: 1 }, day)).toBeCloseTo(1.4);
    expect(dialsNow('villager', undefined, day)).toBeUndefined();
    expect(step('villager', undefined, day)).toBe(1);
  });
});
