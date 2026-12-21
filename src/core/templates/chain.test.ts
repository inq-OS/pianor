// Covers core_21.AC25: the constrained chain draws what drawing again until the checks pass would give, with no draw thrown away.
import { describe, expect, it } from 'vitest';
import { Random } from '../random';
import { ExactChain, FAILED, type ChainModel } from './chain';

/** A toy chain: three steps over the letters a, b, c with uneven chances; no letter twice in a row, and it must end on c. */
const LETTERS = ['a', 'b', 'c'] as const;
const CHANCE = [0.5, 0.3, 0.2];
const toy: ChainModel<string> = {
  length: 3,
  each(_at, state, visit) {
    LETTERS.forEach((l, i) => visit(CHANCE[i]!, state === i ? FAILED : i, 1, () => l));
  },
  accept: (state) => state === 2,
};

/** Every sequence the base model can draw, with its chance, and whether it keeps the constraints. */
function enumerate(): Map<string, number> {
  const kept = new Map<string, number>();
  for (const x of [0, 1, 2]) for (const y of [0, 1, 2]) for (const z of [0, 1, 2]) {
    if (x === y || y === z || z !== 2) continue;
    kept.set([x, y, z].map((i) => LETTERS[i]).join(''), CHANCE[x]! * CHANCE[y]! * CHANCE[z]!);
  }
  return kept;
}

describe('the constrained chain (core_21 rule 22)', () => {
  it('core_21.AC25 its mass is the chance the base model keeps every constraint', () => {
    const total = [...enumerate().values()].reduce((a, b) => a + b, 0);
    expect(new ExactChain(toy).mass(0, 99)).toBeCloseTo(total, 12);
  });

  it('core_21.AC25 its draws follow the base model conditioned on the constraints, and never break one', () => {
    const kept = enumerate();
    const total = [...kept.values()].reduce((a, b) => a + b, 0);
    const chain = new ExactChain(toy);
    const random = new Random('chain');
    const counts = new Map<string, number>();
    const n = 20_000;
    for (let i = 0; i < n; i++) {
      const word = chain.sample(random, 99)!.join('');
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
    expect([...counts.keys()].every((w) => kept.has(w))).toBe(true);
    for (const [word, p] of kept) expect(Math.abs((counts.get(word) ?? 0) / n - p / total), word).toBeLessThan(0.015);
  });

  it('core_21.AC25 a chain no sequence can keep gives no draw', () => {
    const never: ChainModel<string> = { ...toy, accept: () => false };
    expect(new ExactChain(never).sample(new Random('x'), 99)).toBeNull();
  });

  it('core_21.AC25 sums taken over options that lead on alike, or shared by chains with the same steps ahead, draw the same as each chain on its own', () => {
    // a and b lead on alike once a letter may follow itself: one state stands for both
    const loose: ChainModel<string> = {
      length: 3,
      each: (_at, _state, visit) => LETTERS.forEach((l, i) => visit(CHANCE[i]!, i, 1, () => l)),
      accept: (state) => state === 2,
    };
    const alike: ChainModel<string> = {
      ...loose,
      alike: {
        each: (_at, _state, visit) => {
          visit(CHANCE[0]! + CHANCE[1]!, 0, 1);
          visit(CHANCE[2]!, 2, 1);
        },
        of: (state) => (state === 1 ? 0 : state),
      },
    };
    const layers = new Map<number, Map<number, number>>();
    const shared = (at: number) => {
      if (!layers.has(at)) layers.set(at, new Map());
      return layers.get(at)!;
    };
    const draws = (chain: ExactChain<string>) => {
      const random = new Random('alike');
      return Array.from({ length: 50 }, () => chain.sample(random, 99)!.join(''));
    };
    const alone = draws(new ExactChain(loose));
    expect(new Set(alone).size).toBeGreaterThan(4);
    expect(draws(new ExactChain(alike))).toEqual(alone);
    expect(draws(new ExactChain(loose, shared))).toEqual(alone);
    expect(draws(new ExactChain(alike, shared))).toEqual(alone);
  });
});
