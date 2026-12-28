import { describe, expect, it } from 'vitest';
import type { BarPlay } from '../progression/practiceLog';
import { missedWhere } from './missedWhere';

const play = (pieceId: string, day: string, bar: number, ...missed: number[]): BarPlay => ({
  at: `${day}T10:00:00.000Z`, pieceId, bar, notes: 4, firstTry: 4 - missed.length, timing: null, mode: 'wait', tempoPercent: 100, section: null,
  misses: missed.map((midi, i) => ({ tick: i * 480, track: 'melody', midi })),
});
const dayOf = (iso: string) => iso.slice(0, 10);

describe('missedWhere (ft_1_26.AC14)', () => {
  it('counts each note apart, by piece and bar, the most missed bar and piece first', () => {
    const where = missedWhere({ bars: [play('a', '1998-11-16', 5, 65), play('b', '1998-11-16', 0, 65, 60), play('b', '1998-11-17', 3, 65), play('b', '1998-11-18', 3, 65, 65)] }, null, dayOf);
    expect(where.get(65)).toEqual([
      { piece: 'b', missed: 4, bars: [{ bar: 3, missed: 3 }, { bar: 0, missed: 1 }] },
      { piece: 'a', missed: 1, bars: [{ bar: 5, missed: 1 }] },
    ]);
    expect(where.get(60)).toEqual([{ piece: 'b', missed: 1, bars: [{ bar: 0, missed: 1 }] }]);
    expect(where.has(62)).toBe(false);
  });

  it('puts the piece played last first when two are missed alike, and the earlier bar', () => {
    const where = missedWhere({ bars: [play('a', '1998-11-16', 4, 65), play('a', '1998-11-16', 2, 65), play('b', '1998-11-17', 1, 65, 65)] }, null, dayOf);
    expect(where.get(65)!.map((p) => [p.piece, p.bars.map((b) => b.bar)])).toEqual([['b', [1]], ['a', [2, 4]]]);
  });

  it('reads only the days from the first one asked for', () => {
    const log = { bars: [play('a', '1998-11-10', 0, 65), play('a', '1998-11-16', 1, 65)] };
    expect(missedWhere(log, '1998-11-16', dayOf).get(65)).toEqual([{ piece: 'a', missed: 1, bars: [{ bar: 1, missed: 1 }] }]);
  });
});
