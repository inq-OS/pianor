/**
 * The parts a lesson is written of, in both formats (format 1 in `lesson.ts`, format 2 in `source.ts`): a key, a mark between
 * two of a step's notes, an encompassing link, and the generators that make a step's items. Pure: no DOM, no engine.
 */
import { z } from 'zod';

/** The lowest and highest key a lesson may write: the EZ-220's range. */
export const KEY_RANGE = { low: 36, high: 96 } as const;

export const keySchema = z.number().int().min(KEY_RANGE.low).max(KEY_RANGE.high);
export const markSchema = z.object({ from: z.number().int().min(0), to: z.number().int().min(0), kind: z.enum(['half', 'whole']) });

/** Practising the lesson's topic exercises `to` by `weight` (core_14 rule 1); `from` is always the lesson's own topic. */
export const encompassesSchema = z.object({ from: z.string().min(1), to: z.string().min(1), weight: z.number().min(0).max(1) }).strict();

export const itemsSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('step'), semitones: z.union([z.literal(1), z.literal(2)]), direction: z.enum(['up', 'down']) }),
  z.object({ kind: z.literal('majorScale') }),
]);

/** Why the pitfall's notes are the classic mistake (a wrong note's reason, CLAUDE.md's music conventions). */
export const PITFALL_REASONS = ['wrong-octave', 'neighbour-key', 'wrong-letter'] as const;

const notesStep = z.object({ line: z.string().min(1), notes: z.array(keySchema).min(1), marks: z.array(markSchema) });

/** A lesson in format 1 (`lesson.ts` says what each step is). */
export const lessonSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-z0-9-]+$/),
    topic: z.string().min(1),
    needs: z.array(z.string().min(1)),
    encompasses: z.array(encompassesSchema).optional(),
    show: notesStep.extend({ line: z.string().min(1).optional() }),
    pitfall: notesStep.extend({ reason: z.enum(PITFALL_REASONS) }),
    try: z.object({ line: z.string().min(1), items: itemsSchema }),
    playAlong: notesStep,
    check: z.object({ line: z.string().min(1), items: itemsSchema, count: z.number().int().min(1).max(20) }),
  })
  .strict();
