// Covers core_24.AC6 (the round log and its cap).
import { describe, expect, it } from 'vitest';
import { appendBarPlays } from './recordBars';
import { MAX_ROUNDS_PER_KIND, roundSchema, withRound, type Round } from './roundLog';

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

  it('is kept when bars are added to the practice log', () => {
    const rounds = [round('ear', 1)];
    expect(appendBarPlays({ bars: [], rounds }, [], (iso) => iso.slice(0, 10))).toEqual({ bars: [], rounds });
  });
});
