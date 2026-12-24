import type { HistogramBar, ScoreChart } from '../../../../core/layout/scoreChart';
import type { Rect } from '../../../../core/layout/rect';
import { createBitmap, type Bitmap } from '../bitmap';

/** The teacher's statistics in ink on her plain page (ft_1_26.AC5). Pure: imports neither Phaser nor the DOM. */

/** Place 0 is never painted; then the guides, the band, the trend, the goal, a play counted, a play not counted, today. */
export const SCORE_CHART_PALETTE: readonly number[] = [0x000000, 0xc9c2b0, 0xdbe4ea, 0x2f6f8f, 0x3f8a3a, 0x3a2f28, 0x9a8f80, 0x8c7f70];
export const SCORE_INK = { guide: 1, band: 2, trend: 3, goal: 4, counted: 5, other: 6, today: 7 } as const;
/** A play's dot, in fine pixels from its middle; a play not counted is a ring. */
const DOT_REACH = 3.2;
const DASH = 6;

/** The play scores over the days: `chart` laid out in fine pixels over `plot`, the bitmap a margin of `CHART_MARGIN` round it. */
export const CHART_MARGIN = 4;

export function paintScoreChart(chart: ScoreChart, plot: Rect): Bitmap {
  const out = createBitmap(plot.w + 2 * CHART_MARGIN, plot.h + 2 * CHART_MARGIN);
  const put = (x: number, y: number, ink: number) => {
    const bx = Math.round(x) - plot.x + CHART_MARGIN, by = Math.round(y) - plot.y + CHART_MARGIN;
    if (bx >= 0 && by >= 0 && bx < out.width && by < out.height) out.pixels[by * out.width + bx] = ink;
  };
  const right = plot.x + plot.w - 1;
  for (const { x, top, bottom } of chart.band) for (let y = top; y <= bottom; y++) put(x, y, SCORE_INK.band);
  for (const { y } of chart.guides) for (let x = plot.x; x <= right; x++) put(x, y, SCORE_INK.guide);
  // today and the deadline: a dotted line and a whole one
  for (let y = plot.y; y < plot.y + plot.h; y++) {
    if (y % 4 < 2) put(chart.todayX, y, SCORE_INK.today);
    put(chart.deadlineX, y, SCORE_INK.today);
  }
  for (let x = plot.x; x <= right; x++) if ((x - plot.x) % (2 * DASH) < DASH) for (const dy of [0, 1]) put(x, chart.goalY + dy, SCORE_INK.goal);
  chart.trend.slice(1).forEach((to, i) => {
    const from = chart.trend[i]!;
    const steps = Math.max(1, Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    for (let n = 0; n <= steps; n++) for (const dy of [0, 1]) put(from.x + ((to.x - from.x) * n) / steps, from.y + ((to.y - from.y) * n) / steps + dy, SCORE_INK.trend);
  });
  // the plays counted last, over everything
  for (const counted of [false, true]) for (const dot of chart.dots) {
    if (dot.counted !== counted) continue;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= DOT_REACH && (counted || d > DOT_REACH - 1.2)) put(dot.x + dx, dot.y + dy, counted ? SCORE_INK.counted : SCORE_INK.other);
    }
  }
  return out;
}

/** The histogram's bars standing on a line, `height` fine pixels over it. */
export function paintHistogram(bars: readonly HistogramBar[], height: number): Bitmap {
  const last = bars.at(-1);
  const out = createBitmap(last ? last.x + last.w : 1, height + 1);
  for (const { x, w, h } of bars) for (let dx = 0; dx < w; dx++) for (let y = height - h; y < height; y++) out.pixels[y * out.width + x + dx] = SCORE_INK.trend;
  out.pixels.fill(SCORE_INK.today, height * out.width);
  return out;
}

/** What a line or a dot of the picture means, drawn small beside its word: `width` by 7 fine pixels. */
export function paintChartKey(what: 'goal' | 'trend' | 'counted' | 'other', width: number): Bitmap {
  const plot = { x: 0, y: 0, w: width, h: 7 };
  const none: ScoreChart = { guides: [], dots: [], goalY: -99, todayX: -99, deadlineX: -99, trend: [], band: [], firstDay: 0 };
  const mid = Math.floor(width / 2);
  if (what === 'goal') return paintScoreChart({ ...none, goalY: 3 }, plot);
  if (what === 'trend') return paintScoreChart({ ...none, trend: [{ x: 0, y: 3 }, { x: width - 1, y: 3 }] }, plot);
  return paintScoreChart({ ...none, dots: [{ x: mid, y: 3, counted: what === 'counted' }] }, plot);
}
