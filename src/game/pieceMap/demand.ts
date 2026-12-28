import { demandOf } from '../../core/concepts';
import type { Chart } from '../../core/chart';
import type { OfferedPiece } from '../../core/suggest';
import { HANDS_LADDER, INTERVALS_LADDER, READING_LADDERS, VALUES_LADDER } from '../profile/ladders';

/** The ladders a piece is measured on, and those that say the student reads it: how the hands play together is not reading, so the held hands level only raises where the student stands (`standingOf`). */
const LEVELLED = [...READING_LADDERS, VALUES_LADDER, INTERVALS_LADDER];
const MEASURED = [...LEVELLED, HANDS_LADDER];
export const LEVELLED_IDS: ReadonlySet<string> = new Set(LEVELLED.map((l) => l.id));

/** Demands already found: a chart is never changed in place. */
const demands = new WeakMap<Chart, OfferedPiece['demand']>();
/** What a piece asks on each ladder. */
export function demandOn(chart: Chart): OfferedPiece['demand'] {
  const demand = demands.get(chart) ?? demandOf(chart, MEASURED).demand;
  demands.set(chart, demand);
  return demand;
}
