/**
 * Drafts made to a rung of the difficulty ladder (ft_1_49 rule 5): candidates are generated over seeds from the rung's
 * recipes, scored by the estimator, and only those that fit the rung are kept. A person still approves every one.
 */
import { Random } from '../../src/core/random.ts';
import { difficultyOf, type Difficulty } from '../../src/core/piece/difficulty.ts';
import { fitsRung, type Ladder } from '../../src/core/piece/ladder.ts';
import type { Accompaniment } from './accompany.ts';
import { melodiesOf, sharesWindow, windowKeys } from './similarity.ts';
import { BadRequest, GenerateError, generatePiece, type GenerateContext, type GenerateRequest, type Generated, type GeneratorKind } from './index.ts';

interface Recipe {
  levels: number[];
  kinds: GeneratorKind[];
  accompany?: Accompaniment[];
}

const TUNES: GeneratorKind[] = ['five-finger', 'reading-drill', 'phrase', 'scale'];

/** What is tried for each rung: curriculum levels, generators and, from rung 3, the left hand. */
const RECIPES: Record<number, Recipe> = {
  1: { levels: [1], kinds: TUNES },
  2: { levels: [3, 5], kinds: [...TUNES, 'echo'] },
  3: { levels: [5], kinds: TUNES, accompany: ['held'] },
  4: { levels: [5], kinds: TUNES, accompany: ['halves', 'broken'] },
  5: { levels: [6], kinds: TUNES, accompany: ['broken'] },
};

export interface RungRequest {
  rung: number;
  seed: string | number;
  /** Drafts wanted. */
  count: number;
  /** Candidates to score before giving up. Default 400. */
  tries?: number;
}

export type RungDraft = Generated & { difficulty: Difficulty };

export function generateForRung(request: RungRequest, context: GenerateContext & { ladder: Ladder }): RungDraft[] {
  const { rung, seed, count } = request;
  const recipe = RECIPES[rung];
  if (!recipe || !context.ladder.rungs.some((r) => r.rung === rung)) throw new BadRequest(`there is no rung ${rung} (1 to ${context.ladder.rungs.length})`);
  const tries = request.tries ?? 400;
  const found: RungDraft[] = [];
  // Runs of the tunes already kept: a near copy repeats one. The left hands are patterns, so they do not count.
  const seen = new Set<string>();
  const reasons = new Map<string, number>();
  for (let i = 0; i < tries && found.length < count; i++) {
    const random = Random.derive(String(seed), 'rung', rung, i);
    const kind = random.pick(recipe.kinds);
    const wanted: GenerateRequest = {
      kind, level: random.pick(recipe.levels), seed: `${seed}-${i}`, hand: 'RH', bars: random.pick([4, 8, 16]),
      ...(recipe.accompany ? { accompany: random.pick(recipe.accompany), meter: '4/4' } : {}),
    };
    let made: Generated;
    try {
      made = generatePiece(wanted, { ...context, maxAttempts: 10 });
    } catch (e) {
      if (e instanceof BadRequest || e instanceof GenerateError) continue; // this kind cannot make that size
      throw e;
    }
    const chart = made.check.compiled.chart!;
    const difficulty = difficultyOf(chart);
    const fit = fitsRung(chart, difficulty, context.ladder, rung);
    if (!fit.fits) {
      for (const why of fit.why) {
        const key = why.startsWith('score') ? `score ${fit.side} the band` : why.replace(/^bar [\d, ]+ /, 'a bar ');
        reasons.set(key, (reasons.get(key) ?? 0) + 1);
      }
      continue;
    }
    const tune = melodiesOf(chart)[0]!;
    if (sharesWindow(tune, seen)) continue;
    for (const key of windowKeys(tune)) seen.add(key);
    found.push({ ...made, difficulty });
  }
  if (found.length < count) {
    const summary = [...reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([r, n]) => `${n}x ${r}`).join('; ');
    throw new GenerateError(`rung ${rung}: only ${found.length} of ${count} drafts fit in ${tries} tries (${summary})`);
  }
  return found;
}
