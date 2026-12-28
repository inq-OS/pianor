/**
 * The one door of src/core/musicality (core_25): the facts a judge of written music needs, worked out from the notes, and the
 * places worth a second look.
 */
import { z } from 'zod';
import type { Chart } from '../chart';
import { printedBar } from '../chart/shortBars.ts';
import { FINDING_KINDS, findingsOf, type Finding, type FindingKind, type Read } from './findings.ts';
import { harmonyOf } from './harmony.ts';
import { soundingOf } from './sounding.ts';
import { rulesOf } from './styles.ts';
import { tuneNotes } from './tune.ts';

export { FINDING_KINDS, LIMITS, type Finding, type FindingKind, type Read } from './findings.ts';
export { homeClasses, romanOf, type Chord, type Harmony } from './harmony.ts';
export { type Heard, type Sounding } from './sounding.ts';
export { STYLES, type StyleRules } from './styles.ts';
export { harmonyUnder, type Role, type TuneNote } from './tune.ts';
export { factSheet, FACTS_LEGEND } from './factSheet.ts';

/** Everything rules 1 to 4 read from a chart, by the rules of its style (rule 10); with none named, the old books'. */
export function readMusic(chart: Chart, style?: string): Read & { readonly findings: readonly Finding[] } {
  const sounding = soundingOf(chart);
  const rules = rulesOf(style);
  const harmony = harmonyOf(chart, sounding, rules);
  const read: Read = { chart, sounding, harmony, tune: tuneNotes(sounding, harmony), rules };
  return { ...read, findings: findingsOf(read) };
}

export const RATES_SCHEMA_VERSION = 1;
const ratesSchema = z.object({
  schemaVersion: z.literal(RATES_SCHEMA_VERSION),
  /** By style: how many real passages were read, and the share of them that hold each kind of finding. */
  styles: z.record(z.string(), z.object({ passages: z.int().positive(), /** Counted on passages with their chords written: they say nothing of a tune whose chords are guessed. */ written: z.literal(true).optional(), share: z.partialRecord(z.enum(FINDING_KINDS), z.number().min(0).max(1)) })),
});
/** How often real music of each style holds each finding (`content/bank/musicality-rates.json`, core_25 rule 5). */
export type FindingRates = z.infer<typeof ratesSchema>;

export function parseRates(raw: unknown): FindingRates {
  return ratesSchema.parse(raw);
}

/** Whether a finding is about how a passage ends, of which a cut one says nothing. */
export const aboutEnd = (kind: FindingKind): boolean => kind.endsWith('-end');

/** Whether the chords were written with the music. */
const chordsGiven = (harmony: Read['harmony']): boolean => harmony.some((h) => h.given);

/** So many passages with their own end say how often a style's do so. */
const ENDS_FROM = 20;

/** The rates of one style from its real passages; how they end is counted on those that are not `cut`, and left out where few are whole. */
export function ratesOf(passages: readonly { readonly chart: Chart; readonly cut?: boolean | undefined }[], style?: string): FindingRates['styles'][string] {
  const held = passages.map(({ chart, cut }) => ({ cut, kinds: new Set(readMusic(chart, style).findings.map((f) => f.kind)) }));
  const share = Object.fromEntries(FINDING_KINDS.flatMap((k) => {
    const of = held.filter((h) => !(h.cut && aboutEnd(k)));
    return of.length < held.length && of.length < ENDS_FROM ? [] : [[k, Math.round((1000 * of.filter((h) => h.kinds.has(k)).length) / of.length) / 1000]];
  }));
  const written = passages.length > 0 && passages.every(({ chart }) => chordsGiven(readMusic(chart, style).harmony));
  return { passages: passages.length, ...(written ? { written } : {}), share };
}

/** `AX-3 provisional:` a finding fewer than this share of a style's real passages hold is rare there: it needs a reason. */
export const RARE = 0.05;

/**
 * The findings as lines, for a passage of `style`: how many of its real passages in a hundred hold one, and RARE where few do.
 * Neither is said where the style was counted over written chords and those of this passage are guessed.
 */
export function findingLines({ chart, harmony }: Pick<Read, 'chart' | 'harmony'>, findings: readonly Finding[], rates?: FindingRates, style = 'book'): string[] {
  const { rates: stands } = rulesOf(style);
  const own = rates?.styles[stands] ? stands : 'book';
  const counted = rates?.styles[own];
  const shares = counted?.written && !chordsGiven(harmony) ? undefined : counted?.share;
  return findings.map((f) => {
    const share = shares?.[f.kind];
    const seen = share === undefined ? '' : ` [${Math.round(100 * share)} in 100 real ${own} passages have one]`;
    return `${share !== undefined && share < RARE ? 'RARE ' : ''}bar ${printedBar(chart, f.bar)}: ${f.kind}: ${f.says}${seen}`;
  });
}
