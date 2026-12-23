import { describe, expect, it } from 'vitest';
import { WALK, walkMs, walksBetween } from './walks';

describe('who walks over the island (ft_1_24.AC5)', () => {
  it('ft_1_24.AC5 everybody who stands elsewhere than before, from there to here; not who stayed, came or left', () => {
    const before = { characters: { fisherman: 'knoll', puuvaim: 'knoll', gone: 'plaza' }, wanderers: { traveller: { scene: 'plaza', piece: 'a' } } };
    const now = { characters: { fisherman: 'crossroads', puuvaim: 'knoll', come: 'plaza' }, wanderers: { traveller: { scene: 'knoll', piece: 'a' } } };
    expect(walksBetween(before, now)).toEqual([{ who: 'fisherman', from: 'knoll', to: 'crossroads' }, { who: 'traveller', from: 'plaza', to: 'knoll' }]);
    expect(walksBetween(now, now)).toEqual([]);
  });

  it('ft_1_24.AC5 a longer way takes longer, within what the student waits to see', () => {
    expect(walkMs(1)).toBe(WALK.shortest);
    expect(walkMs(100)).toBeCloseTo(100_000 / WALK.pace);
    expect(walkMs(5000)).toBe(WALK.longest);
  });
});
