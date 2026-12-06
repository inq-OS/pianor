import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESENCE_RULES } from '../../core/island/presenceRules';
import { DEFAULT_WANDERER_RULES } from '../../core/island/wanderer';
import { byDifficulty, castRow, ownPieces, stepByDifficulty } from './castTable';

const rules = { presence: DEFAULT_PRESENCE_RULES, wanderers: DEFAULT_WANDERER_RULES, tugShares: [0.6, 0.8, 0.95] };
const empty = { schemaVersion: 1 as const, cast: {} };

describe("the admin's character dashboard (ft_1_50)", () => {
  it('ft_1_50.AC5 Easier and Harder step to the nearest piece in the difficulty order, easiest first', () => {
    const ranked = byDifficulty([{ id: 'c', difficulty: 30 }, { id: 'a', difficulty: 4 }, { id: 'own' }, { id: 'b', difficulty: 4 }, { id: 'd', difficulty: 60 }]);
    expect(ranked.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(stepByDifficulty(ranked, 'b', 1)).toBe('c');
    expect(stepByDifficulty(ranked, 'b', -1)).toBe('a');
    expect(stepByDifficulty(ranked, 'a', -1)).toBeUndefined();
    expect(stepByDifficulty(ranked, 'd', 1)).toBeUndefined();
    expect(stepByDifficulty(ranked, 'own', 1)).toBeUndefined();
  });

  it("ft_1_50.AC1 a row says whether it comes, its days and how often, the pieces it plays now and its neediness", () => {
    const def = { phrases: { 2: ['second'], 1: ['first'] } };
    expect(ownPieces(def)).toEqual([{ level: 1, piece: 'first' }, { level: 2, piece: 'second' }]);
    expect(castRow(empty, 'puuvaim', 'character', rules, def)).toEqual({
      on: true, days: [1, 2, 3, 4, 5, 6, 0], often: 50, pieces: ['first', 'second'], picked: false, needy: 3, shares: [60, 80, 95],
    });
    const set = { schemaVersion: 1 as const, cast: { characters: { puuvaim: { on: false, weekdays: [0, 6], chance: 0.2, piece: 'p', neediness: 5 } } } };
    expect(castRow(set, 'puuvaim', 'character', rules, def)).toEqual({
      on: false, days: [6, 0], often: 20, pieces: ['p'], picked: true, needy: 5, shares: [80, 100, 100],
    });
    expect(castRow(empty, 'traveller', 'wanderer', rules)).toMatchObject({ days: null, often: null, pieces: [], shares: [80] });
  });
});
