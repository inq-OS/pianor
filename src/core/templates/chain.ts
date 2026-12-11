/**
 * Exact sampling from a finite Markov chain under constraints (core_21 rule 22): the constrained Markov chain of Pachet,
 * Roy and Barbieri (IJCAI 2011). A chain gives, at each step and state, the options its base model would draw with their
 * probabilities, and the state each leads to, or none where a constraint fails. A backward pass sums the mass of every way
 * to the end that keeps every constraint (arc consistency with the probabilities kept), so a forward draw weighted by that
 * mass never meets a dead end and follows the base model conditioned on the constraints: what drawing again until every
 * check passes would give, without the draws thrown away. States are whole numbers, so the sums stay cheap. Pure.
 */
import type { Random } from '../random.ts';

/** A state after a failed constraint: no way on. */
export const FAILED = -1;

/** One option of a step: its base probability, the state it leads to (or `FAILED`), the steps it takes, what it chose. */
export type ChainVisit<C> = (p: number, next: number, skip: number, choice: () => C) => void;

export interface ChainModel<C> {
  /** The number of steps. */
  readonly length: number;
  /** Calls `visit` once for each option the base model has at step `at` in `state`. */
  each(at: number, state: number, visit: ChainVisit<C>): void;
  /** Whether a state at the end keeps the constraints that look at the whole sequence. */
  accept(state: number): boolean;
}

export class ExactChain<C> {
  private readonly memo: Map<number, number>[];

  constructor(private readonly model: ChainModel<C>) {
    this.memo = Array.from({ length: model.length }, () => new Map<number, number>());
  }

  /** The probability that the base model, from `state` at step `at`, reaches the end keeping every constraint. */
  mass(at: number, state: number): number {
    if (state === FAILED) return 0;
    if (at >= this.model.length) return this.model.accept(state) ? 1 : 0;
    const memo = this.memo[at]!;
    const known = memo.get(state);
    if (known !== undefined) return known;
    let sum = 0;
    this.model.each(at, state, (p, next, skip) => {
      if (p > 0 && next !== FAILED) sum += p * this.mass(at + skip, next);
    });
    memo.set(state, sum);
    return sum;
  }

  /** One sequence of choices drawn from the base model conditioned on the constraints; null where none keeps them. */
  sample(random: Random, start: number): C[] | null {
    if (!(this.mass(0, start) > 0)) return null;
    const choices: C[] = [];
    let state = start;
    for (let at = 0; at < this.model.length; ) {
      const options: (readonly [{ next: number; skip: number; choice: () => C }, number])[] = [];
      this.model.each(at, state, (p, next, skip, choice) => {
        const w = p > 0 && next !== FAILED ? p * this.mass(at + skip, next) : 0;
        if (w > 0) options.push([{ next, skip, choice }, w]);
      });
      const o = random.weighted(options);
      choices.push(o.choice());
      state = o.next;
      at += o.skip;
    }
    return choices;
  }
}
