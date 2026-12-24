import type { PieceStatistics } from '../curriculum/pieceStatistics';
import type { Rect } from './rect';

/**
 * The two pictures of the teacher's statistics page (ft_1_26.AC5): the play scores over the days with the goal, the trend and
 * its band to the deadline, and the histogram. Pure; in whatever unit `plot` is (the scene gives fine pixels).
 */
export interface ScoreChart {
  /** The heights of 0, 50 and 100 points. */
  readonly guides: readonly { readonly value: number; readonly y: number }[];
  readonly dots: readonly { readonly x: number; readonly y: number; readonly counted: boolean }[];
  readonly goalY: number;
  readonly todayX: number;
  readonly deadlineX: number;
  /** The trend's line, point to point: flat along 0 or 100 from where it reaches it, as the predicted level stays there. */
  readonly trend: readonly { readonly x: number; readonly y: number }[];
  /** The band's edges at each x from its first. */
  readonly band: readonly { readonly x: number; readonly top: number; readonly bottom: number }[];
  /** The first day on the picture. */
  readonly firstDay: number;
}

/** The picture is never narrower than this many days, so a few plays are not stretched over all of it. */
const LEAST_DAYS = 7;
/** Plays of one day stand side by side over at most this share of the day's room, `SPREAD` units apart at most. */
const DAY_SHARE = 0.8;
const SPREAD = 8;

export function scoreChart(s: PieceStatistics, goal: number, plot: Rect): ScoreChart {
  const last = Math.max(s.today, s.deadline);
  const counted = s.plays.filter((p) => p.counted).map((p) => p.day);
  const first = Math.min(last - LEAST_DAYS + 1, s.today, ...counted.slice(0, 1), ...(s.trend ? [s.trend.from] : []));
  const dayWidth = plot.w / (last - first + 1);
  const xOf = (day: number) => Math.round(plot.x + (day - first + 0.5) * dayWidth);
  // the lines and the band on their own place between two units, so a slope is drawn smooth; what stands alone on a whole one
  const fineY = (score: number) => plot.y + (1 - Math.min(100, Math.max(0, score)) / 100) * (plot.h - 1);
  const yOf = (score: number) => Math.round(fineY(score));
  const shown = s.plays.filter((p) => p.day >= first);
  const onDay = new Map<number, number>();
  for (const p of shown) onDay.set(p.day, (onDay.get(p.day) ?? 0) + 1);
  const seen = new Map<number, number>();
  const dots = shown.map((p) => {
    const n = onDay.get(p.day)!, i = seen.get(p.day) ?? 0;
    seen.set(p.day, i + 1);
    const step = Math.min(SPREAD, (dayWidth * DAY_SHARE) / n);
    return { x: Math.round(xOf(p.day) + (i - (n - 1) / 2) * step), y: yOf(p.score), counted: p.counted };
  });
  const { trend } = s;
  const lineAt = (day: number) => (trend === null || trend.to === trend.from ? 0 : trend.start + ((trend.end - trend.start) * (day - trend.from)) / (trend.to - trend.from));
  const band: { x: number; top: number; bottom: number }[] = [];
  if (trend !== null && trend.to > trend.bandFrom) {
    const x1 = xOf(trend.bandFrom), x2 = xOf(trend.to);
    for (let x = x1; x <= x2; x++) {
      const at = Math.min(100, Math.max(0, lineAt(trend.bandFrom + ((trend.to - trend.bandFrom) * (x - x1)) / Math.max(1, x2 - x1))));
      band.push({ x, top: fineY(at + trend.spread), bottom: fineY(at - trend.spread) });
    }
  }
  return {
    guides: [100, 50, 0].map((value) => ({ value, y: yOf(value) })),
    dots,
    goalY: yOf(goal),
    todayX: xOf(s.today),
    deadlineX: xOf(s.deadline),
    trend: trend === null ? [] : [trend.from, ...bounds(trend), trend.to].map((day) => ({ x: xOf(day), y: fineY(lineAt(day)) })),
    band,
    firstDay: first,
  };
}

/** The days (in parts) at which the trend reaches 0 or 100 on its way, in order. */
function bounds(trend: NonNullable<PieceStatistics['trend']>): number[] {
  const { from, to, start, end } = trend;
  if (start === end) return [];
  return [0, 100].map((level) => from + ((level - start) / (end - start)) * (to - from)).filter((day) => day > from && day < to).sort((a, b) => a - b);
}

export interface HistogramBar {
  readonly x: number;
  readonly w: number;
  readonly h: number;
  readonly count: number;
}

/** The histogram's bars side by side over `width`, `gap` apart, the tallest `height` high; a bin with a play is never flat. */
export function histogramBars(counts: readonly number[], width: number, height: number, gap: number): HistogramBar[] {
  const most = Math.max(1, ...counts);
  const w = Math.floor((width - gap * (counts.length - 1)) / counts.length);
  return counts.map((count, i) => ({ x: i * (w + gap), w, count, h: count === 0 ? 0 : Math.max(2, Math.round((count / most) * height)) }));
}

/** Which of some words centred at `at` fit in `from` to `to` without touching: the first given win. Each one's left edge, or null. */
export function spacedLabels(words: readonly { readonly at: number; readonly width: number }[], from: number, to: number, gap: number): (number | null)[] {
  const taken: { a: number; b: number }[] = [];
  return words.map(({ at, width }) => {
    const x = Math.min(to - width, Math.max(from, at - width / 2));
    if (taken.some((t) => x < t.b + gap && x + width > t.a - gap)) return null;
    taken.push({ a: x, b: x + width });
    return x;
  });
}
