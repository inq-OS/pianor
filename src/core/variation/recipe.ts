/**
 * Recipes (core_19 rule 4): a variation is kept only as the pair or bars, the change and the seed, and rebuilt from them; the
 * recipe is the one thing about a variation that may be saved. Pure.
 */
import { z } from 'zod';
import { type GateContent, type VariationOptions, type VariationRecipe, type VariationResult } from './contract.ts';
import type { Chart } from '../chart';
import { variation } from './variation.ts';

const recipeSchema = z.object({
  schemaVersion: z.literal(1),
  piece: z.string().min(1),
  bars: z.object({ from: z.int().nonnegative(), to: z.int().nonnegative() }).refine((b) => b.from <= b.to, 'bars run forward'),
  change: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('octave'), arg: z.union([z.literal(1), z.literal(-1)]), hand: z.enum(['RH', 'LH']).optional() }),
    z.object({ kind: z.literal('widen'), arg: z.int(), hand: z.enum(['RH', 'LH']).optional() }),
  ]),
  seed: z.string(),
});

/** A saved recipe read back, or why it cannot be (an unknown version or change). */
export function parseRecipe(raw: unknown): { ok: true; recipe: VariationRecipe } | { ok: false; error: string } {
  const read = recipeSchema.safeParse(raw);
  if (!read.success) return { ok: false, error: read.error.issues.map((i) => `${i.path.join('.') || 'recipe'}: ${i.message}`).join('; ') };
  const { hand, ...change } = read.data.change;
  const recipe: VariationRecipe = { ...read.data, change: hand ? { ...change, hand } : change };
  return { ok: true, recipe };
}

/** The variation a recipe names, made again on its piece's chart: the same answer as when it was first made. */
export function rebuild(recipe: VariationRecipe, chart: Chart, content?: GateContent, limits?: VariationOptions['limits']): VariationResult {
  return variation(recipe.change, { chart, bars: recipe.bars }, recipe.seed, { ...(content ? { content } : {}), ...(limits ? { limits } : {}) });
}
