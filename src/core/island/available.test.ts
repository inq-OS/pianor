import { describe, expect, it } from 'vitest';
import { charactersAvailable } from './available';
import type { CastToday } from './castToday';

const NONE: CastToday = { characters: {}, picked: {}, wanderers: {}, helper: null };

describe('charactersAvailable', () => {
  it('ft_1_66.AC1 is false before the cast is known and when nobody stands in a scene', () => {
    expect(charactersAvailable(null)).toBe(false);
    expect(charactersAvailable(NONE)).toBe(false);
  });

  it('ft_1_66.AC1 is true when a character, a wanderer or the helper stands in a scene', () => {
    expect(charactersAvailable({ ...NONE, characters: { puuvaim: 'knoll' } })).toBe(true);
    expect(charactersAvailable({ ...NONE, wanderers: { fisher: { scene: 'docks', piece: 'p' } } })).toBe(true);
    expect(charactersAvailable({ ...NONE, helper: { helper: { piece: 'p' } as never, scene: 'knoll' } })).toBe(true);
  });
});
