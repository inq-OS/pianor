// Covers ft_1_35.AC6 (ft_1_35 rule 13): where the Tempo layer's prizes stand on the sheet.
import { describe, expect, it } from 'vitest';
import type { TempoRewards } from '../autotrain/prizes';
import { PRIZE } from './learnPrizes';
import { tempoPrizeColumn, TEMPO_PRIZE } from './tempoPrizes';

const rewardsOf = (bars: number, bpm = 84): TempoRewards => ({
  mark: { bpm, medal: null, won: false },
  bars: Array.from({ length: bars }, (_, b) => ({ share: b === 0 ? 1 : b === 1 ? 0.5 : 0, medal: b === 0 ? 'gold' : null })),
});

describe('tempoPrizeColumn', () => {
  const S = 10;
  const right = 500;
  const column = tempoPrizeColumn(S, right, rewardsOf(16), { mark: false, bars: [5] });
  const boxes = () => [column.mark.box, ...column.ticks.map((t) => t.box)];

  it('ft_1_35.AC6 puts the metronome mark in the column\'s top cell, a quarter note, an equals sign and the number', () => {
    const { mark } = column;
    expect(mark).toMatchObject({ bpm: 84, medal: null, won: false });
    expect(mark.box.y).toBeLessThan(PRIZE.top * S);
    // left to right as it is written: the note, the sign, the number; the note's stem rises over the number
    expect(mark.note.x).toBeLessThan(mark.equals.x);
    expect(mark.equals.x + mark.equals.w).toBeLessThan(mark.digits.x);
    expect(mark.note.stemTop).toBeLessThan(mark.digits.y - mark.digits.height / 2);
    // the head sits on the number's foot
    expect(mark.note.y + mark.note.ry).toBeCloseTo(mark.digits.y + mark.digits.height / 2);
  });

  it('ft_1_35.AC6 gives every written bar its tick under the mark, four to a row, with the share it holds', () => {
    expect(column.ticks).toHaveLength(16);
    expect(column.ticks.map((t) => t.bar)).toEqual([...Array(16).keys()]);
    expect(column.ticks[0]).toMatchObject({ share: 1, medal: 'gold' });
    expect(column.ticks[1]).toMatchObject({ share: 0.5, medal: null });
    const first = column.ticks[0]!;
    expect(first.box.y).toBeGreaterThan(column.mark.box.y + column.mark.box.h);
    expect(column.ticks[3]!.y).toBe(first.y);
    expect(column.ticks[4]!.y).toBeGreaterThan(first.y);
    expect(column.ticks[1]!.x).toBeGreaterThan(first.x);
  });

  it('lights the bars the run is for, and the mark for the final pass', () => {
    expect(column.ticks.filter((t) => t.lit).map((t) => t.bar)).toEqual([5]);
    expect(column.mark.lit).toBe(false);
    expect(tempoPrizeColumn(S, right, rewardsOf(16), { mark: true, bars: [] }).mark.lit).toBe(true);
  });

  it('keeps every glyph inside the room the staff leaves at the right, a three-figure mark and a long piece too', () => {
    const wide = tempoPrizeColumn(S, right, rewardsOf(40, 208), { mark: true, bars: [] });
    for (const c of [column, wide]) {
      for (const box of [c.mark.box, ...c.ticks.map((t) => t.box)]) {
        expect(box.x).toBeGreaterThanOrEqual(right - PRIZE.room * S - 1e-9);
        expect(box.x + box.w).toBeLessThanOrEqual(right + 1e-9);
      }
    }
    // a long piece lays its ticks eight to a row
    expect(wide.ticks[7]!.y).toBe(wide.ticks[0]!.y);
    expect(wide.ticks[8]!.y).toBeGreaterThan(wide.ticks[0]!.y);
    expect(TEMPO_PRIZE.perRow).toBe(4);
    expect(boxes().length).toBe(17);
  });

  it('draws nothing for a piece with no bars', () => {
    expect(tempoPrizeColumn(S, right, rewardsOf(0), { mark: false, bars: [] }).ticks).toEqual([]);
  });
});
