/**
 * The scale of a difficulty score (core_08 rule 3, d157): from the score to points 1 to 100 and half stars 1 to 50, and joined
 * with what others say of a piece (rule 26). Pure numbers: it reads no chart.
 */
import type { Difficulty } from './estimator.ts';
import { DIFFICULTY_WEIGHTS } from './weights.ts';

/** Where the steps and the points of a score are cut (the fields of `DIFFICULTY_WEIGHTS`). */
export interface PointLimits {
  readonly scaleStarts: readonly number[];
  readonly beginnerEnd: number;
  readonly tail: number;
}

/** The half star (1 to 50, d157) for an estimator score; 1 to 10 are the steps of d138. A higher score never gets a lower one. */
export function scaleOf(score: number): number {
  if (score >= DIFFICULTY_WEIGHTS.beginnerEnd) return Math.ceil(pointsOf(score) / 2);
  return 1 + DIFFICULTY_WEIGHTS.scaleStarts.filter((start) => score >= start).length;
}

/** The points of a difficulty a person confirmed in half stars (1 to 50, d157): two points each. */
export function confirmedPoints(halfStars: number): number {
  return 2 * halfStars;
}

/** Added to a score before its logarithm, so the easiest pieces are not pulled far apart: a grade is a step that grows with the score (core_08 rule 25). AX-3 provisional. */
const SCORE_FROM = 5;
export const logScore = (score: number): number => Math.log(score + SCORE_FROM);
export const fromLogScore = (value: number): number => Math.max(0, Math.exp(value) - SCORE_FROM);

/** What the sources outside the notes (exam boards, plays) say of one piece, on our own score's scale (core_08 rule 26). */
export interface OutsidePlace {
  /** The score they would give it. */
  score: number;
  /** Their say against our own score's, 0 to 1. */
  weight: number;
}

/** Our score of a piece and the outside's, each by its say; a piece nobody else rated keeps ours, so all stand on one scale. */
export function joinedScore(own: number, outside: OutsidePlace | undefined): number {
  if (!outside) return own;
  return fromLogScore((1 - outside.weight) * logScore(own) + outside.weight * logScore(outside.score));
}

/** The points the game shows for a piece (d157): those of the half stars a person confirmed, else of its score joined with what others say of it. */
export function shownPoints(confirmed: number | undefined, proposed: Pick<Difficulty, 'score' | 'points'>, outside?: OutsidePlace): number {
  if (confirmed !== undefined) return confirmedPoints(confirmed);
  return outside ? pointsOf(joinedScore(proposed.score, outside)) : proposed.points;
}

/**
 * The points above Beginner, 21 to 100, for a score at or past `beginnerEnd`: 20 + 80 (1 - e^(-(score - beginnerEnd) / tail)),
 * so they climb towards 100 and never fall. `tools/analysis/gradeFit.ts` fits `tail` to graded pieces (core_08.AC12).
 */
export function upperPoints(score: number, beginnerEnd: number, tail: number): number {
  return Math.min(100, 20 + Math.max(1, Math.round(80 * (1 - Math.exp(-(score - beginnerEnd) / tail)))));
}

/**
 * The points 1 to 100 of d157 for an estimator score. Below `beginnerEnd` each step N of d138 is the points 2N-1 and 2N (the
 * second for the upper half of its cut-offs), so the Beginner grade is the curriculum; above it they climb towards 100
 * (`tail`, AX-3 provisional). A higher score never gets fewer points.
 */
export function pointsOf(score: number): number {
  return pointsWithin(score, DIFFICULTY_WEIGHTS);
}

/** `pointsOf` for a score that is cut at limits of its own. */
export function pointsWithin(score: number, limits: PointLimits): number {
  if (score >= limits.beginnerEnd) return upperPoints(score, limits.beginnerEnd, limits.tail);
  const starts = [0, ...limits.scaleStarts, limits.beginnerEnd];
  const step = 1 + limits.scaleStarts.filter((start) => score >= start).length;
  const within = (score - starts[step - 1]!) / (starts[step]! - starts[step - 1]!);
  return 2 * step - (within >= 0.5 ? 0 : 1);
}

/**
 * `pointsWithin` before it is rounded to whole points: it climbs evenly through the middle of each point, so a hair's breadth of
 * score is a hair's breadth of points. At least 1.
 */
export function evenPointsWithin(score: number, limits: PointLimits): number {
  if (score >= limits.beginnerEnd) return Math.max(20.5, 20 + 80 * (1 - Math.exp(-(score - limits.beginnerEnd) / limits.tail)));
  const starts = [0, ...limits.scaleStarts, limits.beginnerEnd];
  const step = 1 + limits.scaleStarts.filter((start) => score >= start).length;
  const within = (score - starts[step - 1]!) / (starts[step]! - starts[step - 1]!);
  return Math.max(1, 2 * step - 1.5 + 2 * within);
}
