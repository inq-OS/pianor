import { describe, expect, it } from 'vitest';
import { charactersAvailable, whoToMeet } from './available';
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

describe('whoToMeet', () => {
  it('ft_1_66.AC14 names each who can be met once with the place where they stand, and nobody before the cast is known', () => {
    expect(whoToMeet(null)).toEqual([]);
    const met = whoToMeet({ ...NONE, characters: { puuvaim: 'knoll' }, wanderers: { fisher: { scene: 'docks', piece: 'p' } }, helper: { helper: { piece: 'p' } as never, scene: 'knoll' } });
    expect(met.map(({ id, kind, scene }) => `${kind} ${id} ${scene}`).sort()).toEqual(['character puuvaim knoll', 'helper helper knoll', 'wanderer fisher docks']);
  });
});
