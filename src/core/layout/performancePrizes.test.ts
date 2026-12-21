// Covers ft_1_67 rule 8: where Performance's prize, the piece's final double barline, stands on the sheet.
import { describe, expect, it } from 'vitest';
import { PRIZE } from './learnPrizes';
import { BARLINE_PRIZE, performancePrizeColumn } from './performancePrizes';

describe('performancePrizeColumn', () => {
  const S = 10;
  const right = 500;

  it('ft_1_67 rule 8: puts the final double barline in the column\'s top cell, a thin line then a thick one, as tall as a staff', () => {
    const { barline } = performancePrizeColumn(S, right, { barline: { medal: null } }, { barline: true });
    expect(barline).toMatchObject({ medal: null, lit: true });
    expect(barline.top).toBeCloseTo(PRIZE.top * S);
    expect(barline.bottom - barline.top).toBeCloseTo(BARLINE_PRIZE.height * S);
    // thin, a gap, then the thick line, as a score ends
    expect(barline.thin.x + barline.thin.w).toBeLessThan(barline.thick.x);
    expect(barline.thick.w).toBeGreaterThan(barline.thin.w);
    // centred in the column, inside it
    const middle = (barline.thin.x + barline.thick.x + barline.thick.w) / 2;
    expect(middle).toBeCloseTo(right - (PRIZE.room * S) / 2);
    expect(barline.box.x).toBeGreaterThanOrEqual(right - PRIZE.room * S);
    expect(barline.box.x + barline.box.w).toBeLessThanOrEqual(right);
    expect(barline.box.y).toBeLessThan(barline.top);
    expect(barline.box.y + barline.box.h).toBeGreaterThan(barline.bottom);
  });

  it('ft_1_67 rule 8: carries the stage\'s medal and whether the run is for it', () => {
    const won = performancePrizeColumn(S, right, { barline: { medal: 'silver' } }, { barline: false }).barline;
    expect([won.medal, won.lit]).toEqual(['silver', false]);
  });
});
