// Covers ft_0_10.AC13.
import { describe, expect, it } from 'vitest';
import { parseLadder } from './ladder';
import { ladderRows, playerLevel } from './playerLevel';

const source = { id: 'book', name: 'A teaching book', what: 'its order' };
const ladder = (id: string, kind: 'values' | 'intervals', n: number) => parseLadder({
  schemaVersion: 1, id, kind, title: id, status: 'drafted', sources: [source],
  levels: Array.from({ length: n }, (_, i) => ({ level: i + 1, adds: `step ${i}`, sources: ['book'], rule: kind === 'intervals' ? { kind, steps: [i] } : { kind, notes: [(['quarter', 'half', 'whole'] as const)[i]!] } })),
});

describe('the player level (ft_0_10.AC13, d361)', () => {
  it('ft_0_10.AC13 the player level is the sum of the levels on every ladder', () => {
    const ladders = [ladder('values', 'values', 3), ladder('intervals', 'intervals', 5)];
    const rows = ladderRows(ladders, { values: 2, intervals: 4, reading: 9 });
    expect(rows).toEqual([{ id: 'values', kind: 'values', reached: 2, earned: 2, top: 3 }, { id: 'intervals', kind: 'intervals', reached: 4, earned: 4, top: 5 }]);
    expect(playerLevel(rows)).toBe(6);
  });

  it('ft_0_10.AC13 a ladder with no level counts 0, and a level past the top counts as the top', () => {
    const rows = ladderRows([ladder('values', 'values', 3), ladder('intervals', 'intervals', 5)], { values: 7 });
    expect(rows.map((r) => r.reached)).toEqual([3, 0]);
    expect(playerLevel(ladderRows([], undefined))).toBe(0);
  });

  it('ft_1_74.AC7 a found level counts, and the row says how many of its levels are earned', () => {
    const rows = ladderRows([ladder('values', 'values', 3), ladder('intervals', 'intervals', 5)], { values: 3, intervals: 4 }, { values: 1 });
    expect(rows.map((r) => [r.reached, r.earned])).toEqual([[3, 1], [4, 0]]);
    expect(playerLevel(rows)).toBe(7);
  });
});
