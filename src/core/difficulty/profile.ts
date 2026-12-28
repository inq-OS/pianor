/**
 * The profile of a passage (program-difficulty sections 4.1 and 4.2, core_22): its demand on each concept ladder, found by
 * rule, beside its load, core_08's dimensions. The load is not fitted yet (phase 2 fits it on the old books), so `fitted` is
 * false and the numbers are `difficultyOf`'s. Pure.
 */
import { demandOf, type Ladder } from '../concepts/index.ts';
import type { Chart } from '../chart/schema.ts';
import { difficultyOf, type DimensionParts } from './estimator.ts';
import { difficultyOfPassage, passageBars, passageChart, type BarRange } from './passage.ts';

export interface Profile {
  /** Per ladder id: the highest level whose new thing the passage holds; 0 for a ladder it holds nothing of. */
  readonly demand: Readonly<Record<string, number>>;
  /** Per ladder id: the thing and the written bar (0-based) that set its level. */
  readonly why: Readonly<Record<string, { level: number; thing: string; bar: number } | undefined>>;
  /** What no level of its ladder holds, with the written bar: reported, never given a level. */
  readonly beyond: readonly { ladder: string; thing: string; bar: number }[];
  /** How hard the passage is for a student who knows everything in it: core_08's score split by dimension. */
  readonly load: DimensionParts;
  readonly score: number;
  /** On the 1 to 100 points of d157. */
  readonly points: number;
  /** Whether the load's weights are fitted (phase 2); false until then. */
  readonly fitted: boolean;
}

/** The profile of a whole chart, or of bar ranges played one after the other (the seams count, as in `difficultyOfPassage`). */
export function profileOf(chart: Chart, ladders: readonly Ladder[], ranges?: readonly BarRange[]): Profile {
  const passage = ranges ? passageChart(chart, ranges) : chart;
  const written = ranges ? passageBars(ranges) : undefined;
  const asWritten = (bar: number) => written?.[bar] ?? bar;
  const found = demandOf(passage, ladders);
  const d = ranges ? difficultyOfPassage(chart, ranges) : difficultyOf(chart);
  return {
    demand: found.demand,
    why: Object.fromEntries(Object.entries(found.why).map(([id, why]) => [id, why && { ...why, bar: asWritten(why.bar) }])),
    beyond: found.beyond.map((b) => ({ ...b, bar: asWritten(b.bar) })),
    load: d.parts,
    score: d.score,
    points: d.points,
    fitted: false,
  };
}
