/**
 * The one door of src/core/musicality (core_25): the facts a judge of written music needs, worked out from the notes, and the
 * places worth a second look.
 */
import { z } from 'zod';
import type { Chart } from '../chart';
import { printedBar } from '../chart/time.ts';
import { FINDING_KINDS, findingsOf, type Finding, type Read } from './findings.ts';
import { harmonyOf } from './harmony.ts';
import { soundingOf } from './sounding.ts';
import { tuneNotes } from './tune.ts';

export { FINDING_KINDS, LIMITS, type Finding, type FindingKind, type Read } from './findings.ts';
export { homeClasses, romanOf, type Chord, type Harmony } from './harmony.ts';
export { type Heard, type Sounding } from './sounding.ts';
export { type Role, type TuneNote } from './tune.ts';
export { factSheet, FACTS_LEGEND } from './factSheet.ts';

/** Everything rules 1 to 4 read from a chart. */
export function readMusic(chart: Chart): Read & { readonly findings: readonly Finding[] } {
  const sounding = soundingOf(chart);
  const harmony = harmonyOf(chart, sounding);
  const read: Read = { chart, sounding, harmony, tune: tuneNotes(sounding, harmony) };
  return { ...read, findings: findingsOf(read) };
}

export const RATES_SCHEMA_VERSION = 1;
const ratesSchema = z.object({
  schemaVersion: z.literal(RATES_SCHEMA_VERSION),
  /** By style: how many real passages were read, and the share of them that hold each kind of finding. */
  styles: z.record(z.string(), z.object({ passages: z.int().positive(), share: z.partialRecord(z.enum(FINDING_KINDS), z.number().min(0).max(1)) })),
});
/** How often real music of each style holds each finding (`content/bank/musicality-rates.json`, core_25 rule 5). */
export type FindingRates = z.infer<typeof ratesSchema>;

export function parseRates(raw: unknown): FindingRates {
  return ratesSchema.parse(raw);
}

/** The rates of one style from its real passages. */
export function ratesOf(passages: readonly Chart[]): FindingRates['styles'][string] {
  const held = passages.map((c) => new Set(readMusic(c).findings.map((f) => f.kind)));
  const share = Object.fromEntries(FINDING_KINDS.map((k) => [k, Math.round((1000 * held.filter((h) => h.has(k)).length) / Math.max(1, held.length)) / 1000]));
  return { passages: passages.length, share };
}

/** `AX-3 provisional:` a finding fewer than this share of a style's real passages hold is rare there: it needs a reason. */
export const RARE = 0.05;

/** The findings as lines, for a passage of `style`: how many of its real passages in a hundred hold one, and RARE where few do. */
export function findingLines(chart: Chart, findings: readonly Finding[], rates?: FindingRates, style = 'book'): string[] {
  const own = rates?.styles[style] ? style : 'book';
  return findings.map((f) => {
    const share = rates?.styles[own]?.share[f.kind];
    const seen = share === undefined ? '' : ` [${Math.round(100 * share)} in 100 real ${own} passages have one]`;
    return `${share !== undefined && share < RARE ? 'RARE ' : ''}bar ${printedBar(chart, f.bar)}: ${f.kind}: ${f.says}${seen}`;
  });
}
