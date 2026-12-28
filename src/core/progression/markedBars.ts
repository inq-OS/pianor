import { z } from 'zod';
import type { Chart } from '../chart';
import { sectionHasNotes } from '../chart/section';
import { storedPercentSchema, wholePercent } from '../contracts';
import { RAMP_MAX_PERCENT, TEMPO_PERCENT, type TempoRamp } from '../transport';

const unit = z.enum(['bpm', 'percent']);
/** A tempo ramp as saved (core_03 rule 6). */
const rampSchema = z.object({ step: z.number().min(0), stepUnit: unit, every: z.int().min(1), onlyClean: z.boolean(), target: z.number().min(0), targetUnit: unit });

/** The bars a player marked last in a piece (core_03 rule 12), 0-based and inclusive, with the tempo they were left at and the ramp once one was set. */
export const markedBarsSchema = z.object({ first: z.int().min(0), last: z.int().min(0), percent: storedPercentSchema, ramp: rampSchema.exactOptional() });
export type MarkedBars = z.infer<typeof markedBarsSchema>;

/** The marked bars as they are now: `ramp` left out when none was ever set, the tempo within what a section can be played at. Pure. */
export function markedBars(section: { first: number; last: number }, percent: number, ramp: TempoRamp | undefined): MarkedBars {
  const kept = wholePercent(Math.min(RAMP_MAX_PERCENT, Math.max(TEMPO_PERCENT.min, percent)));
  return { first: section.first, last: section.last, percent: kept, ...(ramp ? { ramp: { ...ramp } } : {}) };
}

/** Whether two records of marked bars say the same, so nothing needs saving. */
export function sameMarkedBars(a: MarkedBars | undefined, b: MarkedBars): boolean {
  const { ramp: x, ...left } = a ?? {}, { ramp: y, ...right } = b;
  const same = (p: Record<string, unknown>, q: Record<string, unknown>) => Object.keys({ ...p, ...q }).every((key) => p[key] === q[key]);
  return a !== undefined && same(left, right) && same(x ?? {}, y ?? {});
}

/** The marked bars that can still be played in this piece: null with none kept, or when the piece has changed so that they are gone or hold no note. */
export function marksToOffer(kept: MarkedBars | undefined, piece: Chart): MarkedBars | null {
  if (!kept || kept.last < kept.first || kept.last >= piece.bars.length) return null;
  return sectionHasNotes(piece, kept.first, kept.last) ? kept : null;
}
