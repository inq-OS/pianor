/**
 * Is one score's order of a labelled set better than another's, or is the difference luck (core_08 rule 18,
 * program-difficulty 4.4)? Both scores order the same pieces, so the difference is taken pair by pair, and the pieces are
 * drawn again with replacement, book by book, to see how far it moves with other pieces of the same kind (a paired
 * bootstrap). A set cut into many short stretches almost always has one that falls by chance, so a stretch refuses a score
 * only when its loss is clear after that many looks. Pure: the same set and seed give the same answer.
 */
import { Random } from '../../src/core/random';
import { stretchesOf, type OrderedItem } from './bench';

/** AX-3 provisional: how often a score no better than the reference may pass by luck. */
export const GATE_LUCK = 0.1;
/** AX-3 provisional: how often a score no worse than the reference may be refused for a stretch, over all stretches together. */
export const GATE_HARM = 0.05;
/** A stretch with fewer pieces than this is printed and refuses nothing: drawing so few again says little about others. */
export const GATE_MIN_PIECES = 10;
const DRAWS = 4000;

export interface Gain {
  name: string;
  pieces: number;
  pairs: number;
  /** Share of pairs in order, the score's less the reference's. */
  gain: number;
  /** Where the gain lies for eight sets in ten like this one. */
  low: number;
  high: number;
  /** The loss is clear, after counting how many stretches were looked at. */
  harmed: boolean;
}

export interface Verdict {
  accepted: boolean;
  whole: Gain;
  stretches: Gain[];
}

/** 1, a half or 0: whether `value` puts a pair in the order of its labels. */
const right = (gap: number, difference: number) => (difference === 0 ? 0.5 : Math.sign(difference) === Math.sign(gap) ? 1 : 0);

/** The items' `score` measure against their `reference` measure, over the whole set and each of its stretches. */
export function pairedGate(items: readonly OrderedItem[], score: string, reference: string, options: { acrossBooks: boolean; seed?: string; draws?: number }): Verdict {
  const { seed = 'paired gate', draws = DRAWS } = options;
  const place = new Map(items.map((it, i) => [it, i]));
  const stretches = stretchesOf(items, options).map((s) => {
    const first: number[] = [], second: number[] = [], differs: number[] = [];
    for (const group of s.groups) {
      group.forEach((a, i) => {
        for (const b of group.slice(i + 1)) {
          const gap = b.label - a.label;
          if (gap === 0) continue;
          first.push(place.get(a)!);
          second.push(place.get(b)!);
          differs.push(right(gap, b.measures[score]! - a.measures[score]!) - right(gap, b.measures[reference]! - a.measures[reference]!));
        }
      });
    }
    return { name: s.name, pieces: s.groups.reduce((n, g) => n + g.length, 0), first, second, differs, drawn: [] as number[] };
  });
  const gainWith = (s: (typeof stretches)[number], times: readonly number[]) => {
    let sum = 0, count = 0;
    for (let p = 0; p < s.differs.length; p++) {
      const weight = times[s.first[p]!]! * times[s.second[p]!]!;
      sum += weight * s.differs[p]!;
      count += weight;
    }
    return count > 0 ? sum / count : Number.NaN;
  };
  const books = new Set(items.map((it) => it.book)).size;
  // what is drawn again: a piece with every grade it has. Pieces of a book are drawn from that book, a piece under several graders from all
  const pieces = new Map<string | number, { from: string; at: number[] }>();
  items.forEach((it, i) => {
    const key = it.piece === undefined ? i : it.piece;
    const known = pieces.get(key);
    if (known) known.at.push(i);
    else pieces.set(key, { from: it.piece === undefined ? it.book : '', at: [i] });
  });
  const pools = [...new Set([...pieces.values()].map((p) => p.from))].map((from) => [...pieces.values()].filter((p) => p.from === from).map((p) => p.at));
  const random = new Random(seed);
  for (let draw = 0; draw < draws; draw++) {
    const times = items.map(() => 0);
    for (const pool of pools) for (let k = 0; k < pool.length; k++) for (const i of random.pick(pool)) times[i]!++;
    for (const s of stretches) {
      const gain = gainWith(s, times);
      if (!Number.isNaN(gain)) s.drawn.push(gain);
    }
  }
  const once = items.map(() => 1);
  const looks = stretches.filter((s) => s.pieces >= GATE_MIN_PIECES).length;
  const gains = stretches.map((s): Gain => {
    const sorted = s.drawn.sort((a, b) => a - b);
    const at = (share: number) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? Number.NaN;
    return { name: s.name, pieces: s.pieces, pairs: s.differs.length, gain: gainWith(s, once), low: at(GATE_LUCK), high: at(1 - GATE_LUCK), harmed: s.pieces >= GATE_MIN_PIECES && at(1 - GATE_HARM / looks) < 0 };
  });
  const whole = books > 1 ? gains.at(-1)! : gains[0]!;
  return { accepted: whole.low > 0 && !gains.some((g) => g.harmed), whole, stretches: gains };
}
