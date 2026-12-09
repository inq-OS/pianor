/**
 * The template repository's content (core_21, program-difficulty section 4.6): one file per kind in content/templates/,
 * each with a `schemaVersion`. The kinds so far are rhythm cells (the lengths of one bar) and figures (a shape in steps of
 * the scale from the first note). A template enters only with the places in real music it was read from.
 */
import { z } from 'zod';
import { cellIdOf, figureIdOf } from './shape.ts';

export const TEMPLATES_SCHEMA_VERSION = 1;

const placeSchema = z.object({ piece: z.string().min(1), bar: z.int().positive() }).strict();
/** Where a template was read: in how many pieces, and up to five places as `piece` and bar as written (1 the first full bar). */
const originSchema = z.object({ pieces: z.int().positive(), places: z.array(placeSchema).min(1).max(5) }).strict();
const lengthSchema = z.object({ ticks: z.int().positive(), rest: z.boolean() }).strict();

export const rhythmCellSchema = z.object({
  id: z.string().min(1),
  meter: z.object({ num: z.int().positive(), den: z.int().positive() }).strict(),
  lengths: z.array(lengthSchema).min(1),
  from: originSchema,
}).strict();

export const figureSchema = z.object({
  id: z.string().min(1),
  /** Steps of the scale from the first note, so the first is 0; letters, not semitones (an accidental keeps the shape). */
  steps: z.array(z.int()).min(2).refine((s) => s[0] === 0, 'a figure starts at step 0'),
  from: originSchema,
}).strict();

export const templateFileSchema = z.discriminatedUnion('kind', [
  z.object({ schemaVersion: z.literal(TEMPLATES_SCHEMA_VERSION), kind: z.literal('rhythm-cells'), templates: z.array(rhythmCellSchema) }).strict(),
  z.object({ schemaVersion: z.literal(TEMPLATES_SCHEMA_VERSION), kind: z.literal('figures'), templates: z.array(figureSchema) }).strict(),
]);

export type RhythmCell = z.infer<typeof rhythmCellSchema>;
export type Figure = z.infer<typeof figureSchema>;
export type TemplateFile = z.infer<typeof templateFileSchema>;

/** A templates file, read by its schema; throws on a file that is not one. */
export function parseTemplates(json: unknown): TemplateFile {
  return templateFileSchema.parse(json);
}

const BAR_TICKS_PER_WHOLE = 1920;

/** What a schema cannot check: each id is its shape's own name, a cell fills a whole bar of its meter, no shape twice. */
export function templateProblems(file: TemplateFile): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const t of file.templates) {
    const own = 'steps' in t ? figureIdOf(t.steps) : cellIdOf(t.meter, t.lengths);
    if (t.id !== own) problems.push(`${t.id}: the id of this shape is ${own}`);
    if (seen.has(own)) problems.push(`${t.id}: twice`);
    seen.add(own);
    if (!('steps' in t)) {
      const bar = (BAR_TICKS_PER_WHOLE * t.meter.num) / t.meter.den;
      const lasts = t.lengths.reduce((sum, l) => sum + l.ticks, 0);
      if (lasts !== bar) problems.push(`${t.id}: lasts ${lasts} ticks, a ${t.meter.num}/${t.meter.den} bar ${bar}`);
    }
  }
  return problems;
}
