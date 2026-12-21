/**
 * The template repository's content (core_21, program-difficulty section 4.6): one file per kind in content/templates/,
 * each with a `schemaVersion`. The kinds so far are rhythm cells (the lengths of one bar), figures (a shape in steps of
 * the scale from the first note, of a whole bar or of one beat), question-and-answer forms and cadences. A template enters only with the places in real music it was read from.
 */
import { z } from 'zod';
import { cellIdOf, figureIdOf, styleFigureIdOf } from './shape.ts';
import { cadenceIdOf, formIdOf } from './form.ts';
import { shapeThings } from './requirements.ts';

export const TEMPLATES_SCHEMA_VERSION = 1;

const placeSchema = z.object({ piece: z.string().min(1), bar: z.int().positive() }).strict();
/** Where a template was read: in how many pieces, and up to five places as `piece` and bar as written (1 the first full bar). */
const originSchema = z.object({ pieces: z.int().positive(), places: z.array(placeSchema).min(1).max(5) }).strict();
/** A length of a cell; `tie` ties the note to the next one of the bar, which sounds on at the same pitch (core_21 rule 16). */
const lengthSchema = z.object({ ticks: z.int().positive(), rest: z.boolean(), tie: z.literal(true).optional() }).strict();

export const rhythmCellSchema = z.object({
  id: z.string().min(1),
  meter: z.object({ num: z.int().positive(), den: z.int().positive() }).strict(),
  lengths: z.array(lengthSchema).min(1),
  /** The ladder things the shape adds (core_21 rule 26), as the finders name them; a check holds them equal to the shape's. */
  adds: z.array(z.string().min(1)).optional(),
  from: originSchema,
}).strict();

/**
 * A rhythm cell entered by hand (core_21 rule 14): one a ladder level needs and no piece of the game shows, so it names
 * that level as its reason instead of the places it was read.
 */
export const handCellSchema = z.object({
  id: z.string().min(1),
  meter: z.object({ num: z.int().positive(), den: z.int().positive() }).strict(),
  lengths: z.array(lengthSchema).min(1),
  /** The ladder things the shape adds (core_21 rule 26), as the finders name them; a check holds them equal to the shape's. */
  adds: z.array(z.string().min(1)).optional(),
  for: z.object({ ladder: z.string().min(1), level: z.int().positive() }).strict(),
}).strict();

export const figureSchema = z.object({
  id: z.string().min(1),
  /** Steps of the scale from the first note, so the first is 0; letters, not semitones (an accidental keeps the shape). */
  steps: z.array(z.int()).min(2).refine((s) => s[0] === 0, 'a figure starts at step 0'),
  /** The ladder things the shape adds (core_21 rule 26), as the finders name them; a check holds them equal to the shape's. */
  adds: z.array(z.string().min(1)).optional(),
  from: originSchema,
}).strict();

/** The styles whose figures the generator may be asked for (ft_1_58). */
export const STYLES = ['manouche', 'cool'] as const;
export type StyleName = (typeof STYLES)[number];

/**
 * A figure of a style, entered by hand (ft_1_58 rule 1): a shape in letters (`steps`) whose notes are fixed in semitones
 * from its `anchor` note (`semitones`, null where the scale gives the note), so it may leave the key by a half step and is
 * spelled by its letters. It is placed only with its anchor on one of `degrees` of a key of its `mode`, the anchor itself
 * never altered.
 */
export const styleFigureSchema = z.object({
  id: z.string().min(1),
  steps: z.array(z.int()).min(2).refine((s) => s[0] === 0, 'a figure starts at step 0'),
  semitones: z.array(z.int().nullable()).min(2),
  anchor: z.int().min(0),
  degrees: z.array(z.int().min(1).max(7)).min(1),
  /** The ladder things the shape adds (core_21 rule 26), as the finders name them; a check holds them equal to the shape's. */
  adds: z.array(z.string().min(1)).optional(),
  mode: z.enum(['major', 'minor', 'any']),
  for: z.object({ style: z.enum(STYLES), idiom: z.string().min(1) }).strict(),
}).strict();

/** A question-and-answer form (program-difficulty 4.6 item 2): bars per phrase, and whether the answer opens with the question's first bar. */
export const formSchema = z.object({
  id: z.string().min(1),
  bars: z.union([z.literal(2), z.literal(4)]),
  opening: z.enum(['repeated', 'new']),
  from: originSchema,
}).strict();

/** How a phrase ends: its last two notes in degrees of the scale (1 the home note), by its role in the pair. */
export const cadenceSchema = z.object({
  id: z.string().min(1),
  role: z.enum(['question', 'answer']),
  degrees: z.tuple([z.int().min(1).max(7), z.int().min(1).max(7)]),
  from: originSchema,
}).strict();

export const templateFileSchema = z.discriminatedUnion('kind', [
  z.object({ schemaVersion: z.literal(TEMPLATES_SCHEMA_VERSION), kind: z.literal('rhythm-cells'), templates: z.array(rhythmCellSchema) }).strict(),
  z.object({ schemaVersion: z.literal(TEMPLATES_SCHEMA_VERSION), kind: z.literal('rhythm-cells-by-hand'), templates: z.array(handCellSchema) }).strict(),
  z.object({ schemaVersion: z.literal(TEMPLATES_SCHEMA_VERSION), kind: z.literal('figures'), templates: z.array(figureSchema) }).strict(),
  z.object({ schemaVersion: z.literal(TEMPLATES_SCHEMA_VERSION), kind: z.literal('beat-figures'), templates: z.array(figureSchema) }).strict(),
  z.object({ schemaVersion: z.literal(TEMPLATES_SCHEMA_VERSION), kind: z.literal('style-figures'), templates: z.array(styleFigureSchema) }).strict(),
  z.object({ schemaVersion: z.literal(TEMPLATES_SCHEMA_VERSION), kind: z.literal('forms'), templates: z.array(formSchema) }).strict(),
  z.object({ schemaVersion: z.literal(TEMPLATES_SCHEMA_VERSION), kind: z.literal('cadences'), templates: z.array(cadenceSchema) }).strict(),
]);

export type RhythmCell = z.infer<typeof rhythmCellSchema>;
export type HandCell = z.infer<typeof handCellSchema>;
export type Figure = z.infer<typeof figureSchema>;
export type StyleFigure = z.infer<typeof styleFigureSchema>;
export type Form = z.infer<typeof formSchema>;
export type Cadence = z.infer<typeof cadenceSchema>;
export type TemplateFile = z.infer<typeof templateFileSchema>;

/** A templates file, read by its schema; throws on a file that is not one. */
export function parseTemplates(json: unknown): TemplateFile {
  return templateFileSchema.parse(json);
}

const BAR_TICKS_PER_WHOLE = 1920;

/** What a schema cannot check: each id is its shape's own name, a cell fills a whole bar of its meter, no shape twice, a cell or figure states what its shape adds (core_21 rule 26). */
export function templateProblems(file: TemplateFile): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const ownId = (t: TemplateFile['templates'][number]) =>
    'semitones' in t ? styleFigureIdOf(t.steps, t.anchor, t.semitones) : 'steps' in t ? figureIdOf(t.steps) : 'lengths' in t ? cellIdOf(t.meter, t.lengths) : 'opening' in t ? formIdOf(t.bars, t.opening) : cadenceIdOf(t.role, t.degrees);
  for (const t of file.templates) {
    const own = ownId(t);
    if (t.id !== own) problems.push(`${t.id}: the id of this shape is ${own}`);
    if (seen.has(own)) problems.push(`${t.id}: twice`);
    seen.add(own);
    if ('semitones' in t && (t.semitones.length !== t.steps.length || t.anchor >= t.steps.length || t.semitones[t.anchor] !== 0)) {
      problems.push(`${t.id}: needs a semitone per note and 0 at its anchor`);
    }
    if ('lengths' in t || 'steps' in t) {
      const shape = shapeThings(t).join(', ');
      const stated = t.adds === undefined ? null : [...t.adds].sort().join(', ');
      if (stated === null) problems.push(`${t.id}: states nothing it adds, its shape adds ${shape}`);
      else if (stated !== shape) problems.push(`${t.id}: states ${stated}, its shape adds ${shape}`);
    }
    if ('lengths' in t) {
      const bar = (BAR_TICKS_PER_WHOLE * t.meter.num) / t.meter.den;
      const lasts = t.lengths.reduce((sum, l) => sum + l.ticks, 0);
      if (lasts !== bar) problems.push(`${t.id}: lasts ${lasts} ticks, a ${t.meter.num}/${t.meter.den} bar ${bar}`);
      t.lengths.forEach((l, i) => {
        if (l.tie && (l.rest || t.lengths[i + 1]?.rest === true)) problems.push(`${t.id}: a tie with no note after it`);
      });
    }
  }
  return problems;
}
