import type { HistogramBar, ScoreChart } from '../../../core/layout/scoreChart';
import type { Rect } from '../../../core/layout/rect';
import { C } from '../pixel/palette';
import { ellipse, line, polygon, pt, rect, type SharpIcon, type SharpPart } from './shapes';

/**
 * The teacher's statistics drawn sharp on her plain page (ft_1_26.AC5, d338). Everything that comes from the plays (the dots,
 * their trend, its band, the histogram) is one blue; the goal, today and the deadline are the page's brown ink, the scale's
 * lines hardly darker than the paper. The layout is in fine pixels, two to a cell; the shapes are in cells. Pure data.
 */
const PLAYS = C.blueDark, MARKS = C.umberDark, SCALE = C.buff, PAPER = C.cream, WASH = C.blueLight;
/** How strongly the trend's band shows: a pale wash of its line's blue, the scale read through it. */
export const BAND_ALPHA = 0.35;
/** The room round the plot for a dot at its edge, in cells. */
export const CHART_MARGIN = 3;
/** A play's dot, the paper kept clear round it, and the lines' widths, in cells. */
const DOT = { r: 1.5, ring: 0.5 } as const;
const WIDTH = { scale: 0.25, mark: 0.35, goal: 0.5, trend: 0.7 } as const;
const DASH = { on: 3, off: 2 } as const;
const FINE = 2;

/** A dashed line from (`x1`, `y1`), level or upright, to (`x2`, `y2`). */
function dashes(x1: number, y1: number, x2: number, y2: number, width: number, on: number, off: number): SharpPart[] {
  const length = Math.max(x2 - x1, y2 - y1), dx = (x2 - x1) / length, dy = (y2 - y1) / length;
  return Array.from({ length: Math.ceil(length / (on + off)) }, (_, i) => {
    const from = i * (on + off), to = Math.min(length, from + on);
    return line([pt(x1 + dx * from, y1 + dy * from), pt(x1 + dx * to, y1 + dy * to)], width, MARKS, 'butt');
  });
}

/** A play: a full dot, or an empty one where it is not counted, the paper clear round it so it reads on a line and on another. */
const dot = (x: number, y: number, counted: boolean): SharpPart[] => [
  ellipse(x, y, DOT.r + DOT.ring, DOT.r + DOT.ring, { fill: PAPER }),
  counted ? ellipse(x, y, DOT.r, DOT.r, { fill: PLAYS }) : ellipse(x, y, DOT.r - 0.2, DOT.r - 0.2, { fill: PAPER, stroke: PLAYS, width: 0.4 }),
];

const place = (plot: Rect) => ({
  x: (fine: number) => (fine - plot.x) / FINE + CHART_MARGIN,
  y: (fine: number) => (fine - plot.y) / FINE + CHART_MARGIN,
  box: { width: plot.w / FINE + 2 * CHART_MARGIN, height: plot.h / FINE + 2 * CHART_MARGIN },
});

/** The trend's band alone: the scene shows it as a wash under the rest (`BAND_ALPHA`). */
export function bandShape(chart: ScoreChart, plot: Rect): SharpIcon {
  const { x, y, box } = place(plot);
  return { ...box, parts: [polygon([...chart.band.map((b) => pt(x(b.x), y(b.top))), ...[...chart.band].reverse().map((b) => pt(x(b.x), y(b.bottom)))], WASH)] };
}

/** The play scores over the days: `chart` laid out in fine pixels over `plot`, the drawing `CHART_MARGIN` cells wider all round. */
export function scoreChartShape(chart: ScoreChart, plot: Rect): SharpIcon {
  const { x, y, box } = place(plot);
  const left = x(plot.x), right = x(plot.x + plot.w), top = y(plot.y), bottom = y(plot.y + plot.h - 1);
  return {
    ...box,
    parts: [
      ...chart.guides.map((g) => line([pt(left, y(g.y)), pt(right, y(g.y))], WIDTH.scale, SCALE, 'butt')),
      ...dashes(x(chart.todayX), top, x(chart.todayX), bottom, WIDTH.mark, 1, 1),
      line([pt(x(chart.deadlineX), top), pt(x(chart.deadlineX), bottom)], WIDTH.mark, MARKS, 'butt'),
      ...dashes(left, y(chart.goalY), right, y(chart.goalY), WIDTH.goal, DASH.on, DASH.off),
      ...(chart.trend.length > 1 ? [line(chart.trend.map((p) => pt(x(p.x), y(p.y))), WIDTH.trend, PLAYS)] : []),
      // the plays counted last, over everything
      ...[false, true].flatMap((counted) => chart.dots.filter((d) => d.counted === counted).flatMap((d) => dot(x(d.x), y(d.y), counted))),
    ],
  };
}

/** The histogram's bars standing on a line, `height` fine pixels over it, their heads a little rounded. */
export function histogramShape(bars: readonly HistogramBar[], height: number): SharpIcon {
  const last = bars.at(-1), base = height / FINE, width = last ? (last.x + last.w) / FINE : 1;
  const parts = bars.filter((b) => b.h > 0).flatMap((b): SharpPart[] => {
    const x = b.x / FINE, w = b.w / FINE, h = b.h / FINE, round = Math.min(1, h / 2);
    return [rect(x, base - h, w, h, PLAYS, round), rect(x, base - h + round, w, h - round, PLAYS)];
  });
  return { width, height: base + 0.5, parts: [...parts, line([pt(0, base), pt(width, base)], WIDTH.mark, MARKS, 'butt')] };
}

/** What a line or a dot of the picture means, drawn small beside its word, `width` by `height` cells. */
export function chartKeyShape(what: 'goal' | 'trend' | 'counted' | 'other', width: number, height: number): SharpIcon {
  const y = height / 2;
  if (what === 'goal') return { width, height, parts: dashes(0, y, width, y, WIDTH.goal, DASH.on, 1) };
  if (what === 'trend') return { width, height, parts: [line([pt(0.5, y), pt(width - 0.5, y)], WIDTH.trend, PLAYS)] };
  return { width, height, parts: dot(width - DOT.r - DOT.ring - 0.5, y, what === 'counted') };
}
