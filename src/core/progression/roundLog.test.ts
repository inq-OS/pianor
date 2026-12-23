// Covers core_24.AC6 (the round log and its cap).
import { describe, expect, it } from 'vitest';
import { MAX_ROUNDS_PER_KIND, roundAnswers, roundLasted, roundSchema, withRound, type Round } from './roundLog';

const round = (kind: string, n: number): Round => ({ at: `1999-03-01T10:00:00.${String(n % 1000).padStart(3, '0')}Z`, kind, step: 'one', asked: String(n), of: 4, right: 3, wrong: 1, counted: true });

describe('the round log (core_24.AC6)', () => {
  it('keeps the newest rounds of a kind in their order and never another kind\'s for them', () => {
    let rounds: Round[] = [round('rare', 0)];
    for (let n = 0; n < MAX_ROUNDS_PER_KIND + 5; n++) rounds = withRound(rounds, round('often', n));
    expect(rounds.filter((r) => r.kind === 'rare')).toHaveLength(1);
    const often = rounds.filter((r) => r.kind === 'often').map((r) => Number(r.asked));
    expect([often.length, often[0], often.at(-1)]).toEqual([MAX_ROUNDS_PER_KIND, 5, MAX_ROUNDS_PER_KIND + 4]);
  });

  it('a full log of eight kinds takes little more than half a megabyte at most', () => {
    const full = roundSchema.parse({ ...round('transpose', 1), piece: 'a-piece-with-a-long-name', ms: 123_456, heard: 3, plays: 2, xp: 4, by: 'traveler' });
    expect(JSON.stringify(full).length * MAX_ROUNDS_PER_KIND * 8).toBeLessThan(600_000);
  });

  it('looks for the auto-player over the round\'s own time, or five minutes for one that has none', () => {
    expect([roundLasted({ ms: 12_000 }), roundLasted({})]).toEqual([12_000, 300_000]);
  });

  it('counts a note once it is back or had a wrong key, by its place in the round', () => {
    // three missing: the first back after a wrong key, the second with a wrong key and still missing, the third not reached
    expect(roundAnswers(3, [1, 2], new Set([0, 1]))).toEqual({ of: 2, right: 0 });
    // two hands' notes put back by one key
    expect(roundAnswers(4, [2, 3], new Set())).toEqual({ of: 2, right: 2 });
    expect(roundAnswers(3, [], new Set([1]))).toEqual({ of: 3, right: 2 });
  });
});
