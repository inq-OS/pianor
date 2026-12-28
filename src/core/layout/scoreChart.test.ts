import { describe, expect, it } from 'vitest';
import type { PieceStatistics } from '../curriculum/pieceStatistics';
import { histogramBars, scoreChart, spacedLabels } from './scoreChart';

const plot = { x: 10, y: 20, w: 200, h: 101 };
const of = (more: Partial<PieceStatistics>): PieceStatistics => ({
  status: {} as PieceStatistics['status'], stats: {} as PieceStatistics['stats'], hands: {}, plays: [], today: 100, deadline: 109, trend: null, ...more,
});
const at = (day: number, score: number, counted = true) => ({ day, score, counted });

describe('the picture of the play scores (ft_1_26.AC5)', () => {
  it('ft_1_26.AC5 runs from the first play counted to the deadline, a point a row high', () => {
    const chart = scoreChart(of({ plays: [at(80, 10, false), at(90, 0), at(100, 100)] }), 90, plot);
    expect(chart.firstDay).toBe(90);
    // the play before the window's first day is off the picture
    expect(chart.dots).toEqual([{ x: 15, y: 120, counted: true }, { x: 115, y: 20, counted: true }]);
    expect(chart.goalY).toBe(30);
    expect([chart.todayX, chart.deadlineX]).toEqual([115, 205]);
  });

  it('sets the plays of one day side by side, never on the next day', () => {
    const chart = scoreChart(of({ plays: Array.from({ length: 5 }, () => at(100, 50)), today: 100, deadline: 100 }), 90, plot);
    const xs = chart.dots.map((d) => d.x);
    expect(new Set(xs).size).toBe(5);
    expect(xs[4]! - xs[0]!).toBeLessThan(200 / 7);
  });

  it('draws the band round the trend from the last play to the deadline, inside the picture', () => {
    const chart = scoreChart(of({ plays: [at(90, 50)], trend: { from: 90, to: 109, start: 50, end: 120, bandFrom: 100, spread: 10 } }), 90, plot);
    expect(chart.trend).toHaveLength(3);
    // the line and the band's last day agree
    expect(chart.trend.at(-1)).toEqual({ x: 205, y: 20 });
    expect(chart.band[0]!.x).toBe(115);
    expect(chart.band.at(-1)).toEqual({ x: 205, top: 20, bottom: 30 });
  });

  it('ft_1_26.AC5 a trend that reaches 100 before the deadline keeps its slope to there and runs flat after', () => {
    // two points a day from 80: 100 on day 100, half way
    const chart = scoreChart(of({ plays: [at(90, 80)], today: 90, deadline: 110, trend: { from: 90, to: 110, start: 80, end: 120, bandFrom: 90, spread: 0 } }), 90, plot);
    const [from, turn, to] = chart.trend;
    expect([from!.y, turn!.y, to!.y]).toEqual([40, 20, 20]);
    expect(Math.abs(turn!.x - (from!.x + to!.x) / 2)).toBeLessThanOrEqual(1);
    const flat = scoreChart(of({ trend: { from: 90, to: 109, start: 50, end: 50, bandFrom: 100, spread: 0 } }), 90, plot);
    expect(flat.trend.map((p) => p.y)).toEqual([70, 70]);
  });

  it('ft_1_26.AC5 a gentle trend and its band rise without steps', () => {
    const chart = scoreChart(of({ trend: { from: 90, to: 109, start: 50.5, end: 60.25, bandFrom: 90, spread: 10 } }), 90, plot);
    expect(chart.trend.map((p) => p.y)).toEqual([69.5, 59.75]);
    const rise = 9.75 / (chart.band.length - 1);
    for (const [i, b] of chart.band.slice(1).entries()) {
      expect(chart.band[i]!.top - b.top).toBeCloseTo(rise, 9);
      expect(chart.band[i]!.bottom - b.bottom).toBeCloseTo(rise, 9);
    }
  });

  it('keeps a bin with one play visible beside a tall one', () => {
    const bars = histogramBars([0, 1, 100], 32, 40, 1);
    expect(bars.map((b) => b.h)).toEqual([0, 2, 40]);
    expect(bars.map((b) => b.x)).toEqual([0, 11, 22]);
  });

  it('leaves out a date that would touch one named before it', () => {
    expect(spacedLabels([{ at: 100, width: 20 }, { at: 95, width: 20 }, { at: 0, width: 20 }], 0, 100, 2)).toEqual([80, null, 0]);
  });
});
