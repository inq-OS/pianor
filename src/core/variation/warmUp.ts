/**
 * The warm-up's side of the engine (core_19 slice 2, read by ft_1_52 rule 4): from the student's book pairs, one pair and
 * its concept's change that pass the gate and the tune rules, with the bars to echo and the recipe to keep. The same pairs
 * and seed give the same warm-up. Pure.
 */
import type { Chart } from '../chart';
import type { BarSpan, Pair } from '../phrases/index.ts';
import { Random } from '../random.ts';
import type { Change, KnownPhrase, PlayedKind, VariationDerivation, VariationOptions, VariationRecipe } from './contract.ts';
import { variation } from './variation.ts';

/**
 * AX-3 provisional: the arguments a warm-up tries: an octave either way, the widenings a beginner meets
 * first, the signatures up to two sharps or flats, the position on the fifth or the fourth, quarters and halves dotted, the
 * home note alone or with the fifth, minor or major.
 */
export const WARM_UP_ARGS: Readonly<Record<PlayedKind, readonly number[]>> = { octave: [1, -1], widen: [3, 4, 5], key: [0, 1, -1, 2, -2], shift: [4, 3, -3, -4], dotted: [4, 2], held: [1, 5], mode: [3, 0] };

export interface WarmUp {
  readonly pair: Pair;
  /** The pair's bars as written, played first. */
  readonly plain: KnownPhrase;
  /** The same bars changed, played next; the student echoes `echo` of them. */
  readonly changed: KnownPhrase;
  /** The answer's bars: what the student plays back. */
  readonly echo: BarSpan;
  readonly derivation: VariationDerivation;
  readonly recipe: VariationRecipe;
}

/**
 * A warm-up of the change `kind` on one of the book's pairs: the pairs and the change's arguments are tried in an order the
 * seed draws, and the first variation that passes is taken; null when none does (the character then skips the warm-up).
 */
export function warmUpFor(kind: PlayedKind, book: readonly { pair: Pair; chart: Chart }[], seed: string, options: VariationOptions = {}): WarmUp | null {
  const random = new Random(`warm-up#${kind}#${seed}`);
  for (const { pair, chart } of random.shuffle(book)) {
    const bars = { from: pair.question.bars.from, to: pair.answer.bars.to };
    const plain = { chart, bars };
    for (const arg of random.shuffle(WARM_UP_ARGS[kind])) {
      const change = { kind, arg } as Change;
      const made = variation(change, plain, seed, options);
      if (!made.ok) continue;
      return {
        pair,
        plain,
        changed: made.phrase,
        echo: pair.answer.bars,
        derivation: made.derivation,
        recipe: { schemaVersion: 1, piece: pair.piece, bars, change, seed },
      };
    }
  }
  return null;
}
