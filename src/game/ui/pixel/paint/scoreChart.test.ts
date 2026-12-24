import { describe, expect, it } from 'vitest';
import type { ScoreChart } from '../../../../core/layout/scoreChart';
import { CHART_MARGIN, paintChartKey, paintHistogram, paintScoreChart, SCORE_INK } from './scoreChart';

const plot = { x: 40, y: 10, w: 60, h: 40 };
const chart: ScoreChart = {
  guides: [{ value: 0, y: 49 }], goalY: 14, todayX: 70, deadlineX: 90, firstDay: 0,
  dots: [{ x: 60, y: 30, counted: true }, { x: 50, y: 30, counted: false }],
  trend: [{ x: 50, y: 40 }, { x: 90, y: 20 }], band: [{ x: 80, top: 20, bottom: 30 }],
};

describe('the picture of the play scores in ink (ft_1_26.AC5)', () => {
  const picture = paintScoreChart(chart, plot);
  const at = (x: number, y: number) => picture.pixels[(y - plot.y + CHART_MARGIN) * picture.width + x - plot.x + CHART_MARGIN];

  it('ft_1_26.AC5 a play counted is a full dot, one not counted a ring', () => {
    expect(at(60, 30)).toBe(SCORE_INK.counted);
    expect(at(50, 30)).not.toBe(SCORE_INK.other);
    expect(at(47, 30)).toBe(SCORE_INK.other);
  });

  it('draws the band, the goal and the trend', () => {
    expect(at(80, 29)).toBe(SCORE_INK.band);
    expect(at(41, 14)).toBe(SCORE_INK.goal);
    expect(at(90, 20)).toBe(SCORE_INK.trend);
  });

  it('stands the bars on a line, and shows each sign of the key', () => {
    const bars = paintHistogram([{ x: 0, w: 3, h: 0, count: 0 }, { x: 4, w: 3, h: 5, count: 2 }], 8);
    expect([...bars.pixels.slice(7 * 7, 8 * 7)]).toEqual([0, 0, 0, 0, 3, 3, 3]);
    expect([...bars.pixels.slice(8 * 7)]).toEqual(Array(7).fill(SCORE_INK.today));
    for (const what of ['goal', 'trend', 'counted', 'other'] as const) expect(paintChartKey(what, 20).pixels).toContain(SCORE_INK[what]);
  });
});
