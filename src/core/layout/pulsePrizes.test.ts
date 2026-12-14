// Covers ft_1_64 rule 9: where Pulse's prizes stand on the sheet.
import { describe, expect, it } from 'vitest';
import { PRIZE } from './learnPrizes';
import { pulsePrizeColumn } from './pulsePrizes';
import type { PulseRewards } from '../learn/pulse';

const rewards: PulseRewards = {
  units: ['gold', 'silver', null, null, null, null],
  chunks: [{ units: 4, rest: 'whole', medal: 'silver' }, { units: 2, rest: 'half', medal: null }],
  signature: { num: 3, den: 4, medal: null },
};

describe('pulsePrizeColumn', () => {
  const S = 10;
  const right = 500;
  const column = pulsePrizeColumn(S, right, rewards, { chunk: 0, units: [2, 3], chunks: [0], signature: false });

  it('ft_1_64.AC5 puts the piece\'s own time signature on top, the chunk\'s bar rests in a row under it, then a rest per chunk', () => {
    expect(column.map((g) => [g.kind, g.role, g.index, g.medal])).toEqual([
      ['signature', 'piece', 0, null],
      ['barRest', 'bar', 0, 'gold'], ['barRest', 'bar', 1, 'silver'], ['barRest', 'bar', 2, null], ['barRest', 'bar', 3, null],
      ['whole', 'chunk', 0, 'silver'], ['half', 'chunk', 1, null],
    ]);
    expect(column[0]).toMatchObject({ num: 3, den: 4 });
    const ys = column.map((g) => g.y);
    expect(ys[0]).toBeLessThan(ys[1]!);
    expect(ys[1]).toBeLessThan(ys[5]!);
    // a row of rests, left to right
    expect(column[1]!.x).toBeLessThan(column[2]!.x);
    expect(column[1]!.y).toBe(column[4]!.y);
  });

  it('lights the prizes the run is for', () => {
    expect(column.filter((g) => g.lit).map((g) => [g.role, g.index])).toEqual([['bar', 2], ['bar', 3], ['chunk', 0]]);
  });

  it('keeps every glyph inside the room the staff leaves at the right', () => {
    for (const g of column) {
      expect(g.box.x).toBeGreaterThanOrEqual(right - PRIZE.room * S);
      expect(g.box.x + g.box.w).toBeLessThanOrEqual(right);
    }
  });

  it('shows the second chunk\'s bars when the run is for it, and nothing for a piece with nothing to play', () => {
    const second = pulsePrizeColumn(S, right, rewards, { chunk: 1, units: [0, 1], chunks: [1], signature: true });
    expect(second.filter((g) => g.role === 'bar').map((g) => g.medal)).toEqual([null, null]);
    expect(second[0]!.lit).toBe(true);
    expect(pulsePrizeColumn(S, right, { ...rewards, chunks: [] }, { chunk: 0, units: [], chunks: [], signature: false })).toEqual([]);
  });
});
