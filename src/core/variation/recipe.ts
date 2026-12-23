/**
 * Recipes (core_19 rule 4): a variation is kept only as the pair or bars, the change and the seed, and rebuilt from them; the
 * recipe is the one thing about a variation that may be saved. Pure.
 */
import { z } from 'zod';
import { type GateContent, type VariationOptions, type VariationRecipe, type VariationResult } from './contract.ts';
import type { Chart } from '../chart';
import { WIDEN_MAX } from './changes.ts';
import { KEY_MAX, SHIFT_MAX } from './move.ts';
import { MODE_ARGS } from './mode.ts';
import { variation } from './variation.ts';

const hand = z.enum(['RH', 'LH']).optional();
const oneOf = <const T extends readonly number[]>(...args: T) => z.literal(args as readonly T[number][]);
/** A change as a recipe writes it: an unknown field or argument is refused. */
const changeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('octave'), arg: oneOf(1, -1), hand }).strict(),
  z.object({ kind: z.literal('widen'), arg: z.int().min(3).max(WIDEN_MAX), hand }).strict(),
  z.object({ kind: z.literal('key'), arg: z.int().min(-KEY_MAX).max(KEY_MAX) }).strict(),
  z.object({ kind: z.literal('shift'), arg: z.int().min(-SHIFT_MAX).max(SHIFT_MAX).refine((n) => n !== 0) }).strict(),
  z.object({ kind: z.literal('dotted'), arg: oneOf(2, 4, 8), hand }).strict(),
  z.object({ kind: z.literal('held'), arg: oneOf(1, 5) }).strict(),
  z.object({ kind: z.literal('mode'), arg: z.int().refine((n) => MODE_ARGS.includes(n)) }).strict(),
  z.object({ kind: z.literal('slip'), arg: oneOf(1, 2, -1, -2), by: z.enum(['scale', 'sign', 'leap']).optional(), hand }).strict(),
]);

const recipeSchema = z.object({
  schemaVersion: z.literal(1),
  piece: z.string().min(1),
  bars: z.object({ from: z.int().nonnegative(), to: z.int().nonnegative() }).refine((b) => b.from <= b.to, 'bars run forward'),
  change: changeSchema,
  seed: z.string(),
});

/** A saved recipe read back, or why it cannot be (an unknown version or change). */
export function parseRecipe(raw: unknown): { ok: true; recipe: VariationRecipe } | { ok: false; error: string } {
  const read = recipeSchema.safeParse(raw);
  if (!read.success) return { ok: false, error: read.error.issues.map((i) => `${i.path.join('.') || 'recipe'}: ${i.message}`).join('; ') };
  // a field left out and one given as undefined read alike
  return { ok: true, recipe: JSON.parse(JSON.stringify(read.data)) as VariationRecipe };
}

/** The variation a recipe names, made again on its piece's chart: the same answer as when it was first made. */
export function rebuild(recipe: VariationRecipe, chart: Chart, content?: GateContent, limits?: VariationOptions['limits']): VariationResult {
  return variation(recipe.change, { chart, bars: recipe.bars }, recipe.seed, { ...(content ? { content } : {}), ...(limits ? { limits } : {}) });
}
