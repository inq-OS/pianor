/**
 * The made questions a concept character asks (core_21 rule 27, ft_1_52): the seam between the generator and the exchange.
 * A source answers a request by ladder, level, count and seed with checked pairs, each held inside its level's band of load:
 * the books' band where they give one (rule 25), else the pairs' own (`selfBand`). The generator's by-ear boards passed
 * (rule 13, d262), so a pair inside its band is held; a level too thin to draw its own band gives pairs not held. Pure; the same request and seed give the same questions.
 */
import type { Chart } from '../chart';
import type { Pair } from '../phrases/index.ts';
import { poolFor, PoolRequestError, type PoolContext } from './instantiate.ts';

export interface MadeRequest {
  readonly ladder: string;
  readonly level: number;
  readonly count: number;
  readonly seed: string;
  /** The student's levels on the other ladders; a ladder not given keeps the generator's company. */
  readonly levels?: Readonly<Record<string, number>>;
}

export interface MadeQuestion {
  readonly id: string;
  readonly pair: Pair;
  readonly chart: Chart;
  readonly level: number;
  /** Held inside its level's band of load, by a generator whose boards passed: fit to ask. */
  readonly held: boolean;
}

export type MadeSource = (request: MadeRequest) => readonly MadeQuestion[];

/** A source of made questions over one repository and set of ladders; a ladder or level the generator cannot serve gives none. */
export function madeSource(context: PoolContext): MadeSource {
  return (request) => {
    let result;
    try {
      result = poolFor({ ladder: request.ladder, level: request.level, count: request.count, seed: request.seed, ...(request.levels ? { levels: request.levels } : {}) }, context);
    } catch (error) {
      if (error instanceof PoolRequestError) return [];
      throw error;
    }
    const held = result.held !== 'none';
    return result.pairs.map((p) => ({ id: p.id, pair: p.pair, chart: p.chart, level: request.level, held }));
  };
}
