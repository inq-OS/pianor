/**
 * How a character's nature shows in how it moves (ft_1_24.AC13): the dials of its music (ft_1_82) turned into its step, its
 * rests and how it meets others, so who is heard slow and of few words is seen so too. One without music of its own is of the
 * middle, 1 in everything. Pure. AX-3 provisional: the numbers.
 */
import type { Dials } from './nature';

/** Each a share of what is usual (`STROLL`, `NOTICE`). */
export interface Bearing {
  /** How fast it walks, and how long it rests between walks. */
  readonly step: number;
  readonly rest: number;
  /** How much it keeps to its own place. */
  readonly home: number;
  /** How long until it turns, how long it listens, and from how far it looks up at who comes by. */
  readonly react: number;
  readonly listen: number;
  readonly near: number;
}

export const PLAIN_BEARING: Bearing = { step: 1, rest: 1, home: 1, react: 1, listen: 1, near: 1 };

/** Each share at a dial's 0 and at its 1; the middle is 1. */
export const BEARING = {
  /** Slow to quick. */
  pace: { step: [0.6, 1.4], rest: [1.7, 0.3], react: [1.6, 0.4] },
  /** Few words to many: one of few words listens long, one of many looks up from far. */
  talk: { listen: [1.5, 0.5], near: [0.6, 1.4] },
  /** Keeps to its tunes and its place, to making up its own way. */
  wander: { home: [1.6, 0.4] },
} as const;

const between = ([low, high]: readonly [number, number], at: number): number => low + (high - low) * at;

export function bearingOf(dials: Pick<Dials, 'pace' | 'talk' | 'wander'> | undefined): Bearing {
  if (!dials) return PLAIN_BEARING;
  const { pace, talk, wander } = dials;
  return {
    step: between(BEARING.pace.step, pace), rest: between(BEARING.pace.rest, pace), react: between(BEARING.pace.react, pace),
    listen: between(BEARING.talk.listen, talk), near: between(BEARING.talk.near, talk), home: between(BEARING.wander.home, wander),
  };
}
