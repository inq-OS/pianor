/**
 * The band of load of a made pair (core_21 rule 25, program-difficulty 4.5): the loads of the phrases found in the old
 * books that hold the asked level on its ladder and nothing above the pair's company on the others, cut at their tenth
 * and ninetieth percentile. A made pair outside it is dropped (`poolFor`), so it is as hard to play as the real music of
 * the same demand. Pure.
 */
import { z } from 'zod';

export const FOUND_LOADS_SCHEMA_VERSION = 1;
/** `AX-3 provisional:` a band needs this many found phrases (the level-rise rule asks twenty answers); held against play as `exchange.made` (core_24). */
export const MIN_FOUND = 20;
/** The percentiles the band is cut at (4.5). */
export const BAND_LOW = 0.1;
export const BAND_HIGH = 0.9;
/** `AX-3 provisional:` after this many pairs that pass every other check, a books' band is judged by how many it let in. */
export const BAND_TRIES = 30;
/** `AX-3 provisional:` the least share of them a band lets in; below it the books' phrases there are another kind of music than a made tune. */
export const BAND_LEAST = 1 / 15;

const foundLoadsSchema = z.object({
  schemaVersion: z.literal(FOUND_LOADS_SCHEMA_VERSION),
  /** The load scorer the loads were read with (`LoadScorer.id`): a band holds only for it. */
  scorer: z.string().min(1),
  phrases: z.array(z.object({ demand: z.record(z.string(), z.int().nonnegative()), load: z.number() })),
});

/** The demand and load of every phrase found in the books, the scorer they were read with. */
export type FoundLoads = z.infer<typeof foundLoadsSchema>;

/** The value at fraction `f` of the sorted values (nearest rank below). */
function percentile(sorted: readonly number[], f: number): number {
  return sorted[Math.floor(f * (sorted.length - 1))]!;
}

/**
 * The band at `level` of `ladder` for a pair made to `company` (its levels on the other ladders): from the found phrases
 * at exactly that level and at or below the company on every other ladder the company names. None when fewer than
 * `MIN_FOUND` phrases are found, or the loads were read with another scorer than `scorer`.
 */
export function bandFor(found: FoundLoads, ladder: string, level: number, company: Readonly<Record<string, number>>, scorer = 'estimator'): { low: number; high: number; found: number } | undefined {
  if (found.scorer !== scorer) return undefined;
  const others = Object.entries(company).filter(([id]) => id !== ladder);
  const loads = found.phrases.filter((p) => (p.demand[ladder] ?? 0) === level && others.every(([id, at]) => (p.demand[id] ?? 0) <= at)).map((p) => p.load);
  if (loads.length < MIN_FOUND) return undefined;
  const sorted = [...loads].sort((a, b) => a - b);
  return { low: percentile(sorted, BAND_LOW), high: percentile(sorted, BAND_HIGH), found: loads.length };
}

export function parseFoundLoads(json: unknown): { ok: true; found: FoundLoads } | { ok: false; error: string } {
  const read = foundLoadsSchema.safeParse(json);
  return read.success ? { ok: true, found: read.data } : { ok: false, error: read.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
}
