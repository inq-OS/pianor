import { describe, expect, it } from 'vitest';
import type { ScoreChart } from '../../../core/layout/scoreChart';
import { bandShape, CHART_MARGIN, chartKeyShape, histogramShape, scoreChartShape } from './scoreShapes';
import { partsBounds, type SharpPart } from './shapes';

const plot = { x: 40, y: 10, w: 60, h: 41 };
const chart: ScoreChart = {
  guides: [{ value: 0, y: 50 }], goalY: 14, todayX: 70, deadlineX: 90, firstDay: 0,
  dots: [{ x: 60, y: 30, counted: true }, { x: 50, y: 30, counted: false }],
  trend: [{ x: 50, y: 40 }, { x: 90, y: 20 }], band: [{ x: 80, top: 20, bottom: 30 }, { x: 90, top: 15, bottom: 25 }],
};
const dots = (parts: readonly SharpPart[]) => parts.flatMap((p) => (p.kind === 'ellipse' ? [p] : []));

describe('the drawing of the play scores (ft_1_26.AC5)', () => {
  it('ft_1_26.AC5 a play counted is a full dot, one not counted an empty one, both over the trend', () => {
    const { parts } = scoreChartShape(chart, plot);
    const at = (fineX: number) => dots(parts).filter((d) => d.cx === (fineX - plot.x) / 2 + CHART_MARGIN).at(-1)!;
    expect(at(60).stroke).toBeUndefined();
    expect(at(50).stroke).toBe(at(60).fill);
    const trend = parts.findIndex((p) => p.kind === 'line' && p.stroke === at(60).fill);
    expect(trend).toBeGreaterThan(-1);
    expect(parts.findIndex((p) => p.kind === 'ellipse')).toBeGreaterThan(trend);
  });

  it('keeps every mark inside its drawing', () => {
    for (const shape of [scoreChartShape(chart, plot), bandShape(chart, plot), histogramShape([{ x: 0, w: 6, h: 0, count: 0 }, { x: 8, w: 6, h: 10, count: 2 }], 16), ...(['goal', 'trend', 'counted', 'other'] as const).map((w) => chartKeyShape(w, 11, 7))]) {
      const box = partsBounds(shape.parts);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(shape.width);
      expect(box.bottom).toBeLessThanOrEqual(shape.height);
    }
  });

  it('stands a bar for each score played on one line, none for a score never played', () => {
    const { parts } = histogramShape([{ x: 0, w: 6, h: 0, count: 0 }, { x: 8, w: 6, h: 10, count: 2 }], 16);
    const bars = parts.flatMap((p) => (p.kind === 'rect' ? [p] : []));
    expect(new Set(bars.map((b) => b.x))).toEqual(new Set([4]));
    expect(new Set(bars.map((b) => b.y + b.h))).toEqual(new Set([8]));
  });
});
