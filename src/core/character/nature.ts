/**
 * A character's musical nature as a grown-up may turn it (ft_1_82 rule 3, ft_1_50): the five dials of its `manner.json`,
 * each from 0 to 1. Only what differs from the content's own is kept, in the cast setting (`core/island/cast.ts`). Pure.
 */
import { z } from 'zod';

/** The dials, in the order they are shown and kept. */
export const DIALS = ['pace', 'talk', 'firm', 'high', 'wander'] as const;
export type Dial = (typeof DIALS)[number];
/** Every dial set. */
export type Dials = Readonly<Record<Dial, number>>;
/** The dials changed; one left out is the content's. */
export type Nature = { readonly [K in Dial]?: number };

const dial = z.number().min(0).max(1).exactOptional();
export const natureSchema = z.object({ pace: dial, talk: dial, firm: dial, high: dial, wander: dial });

/** The places a dial can stand on, and how far one press of a step moves it: less is not heard. `AX-3 provisional:` both. */
export const DIAL_GRID = 0.05;
export const DIAL_STEP = 0.1;

/** Whole hundredths, so 0.1 and 0.2 make 0.3. */
const tidy = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;

/** The value under the point `fraction` of the way along a dial's track. */
export const dialAt = (fraction: number): number => tidy(Math.round(Math.min(1, Math.max(0, fraction)) / DIAL_GRID) * DIAL_GRID);

/** One press of a step from `value`, never past either end. */
export const dialStepped = (value: number, by: -1 | 1): number => tidy(value + by * DIAL_STEP);

/** The dials a character plays by: `nature` over the content's own. */
export function dialsOf(own: Dials, nature: Nature | undefined): Dials {
  return Object.fromEntries(DIALS.map((d) => [d, nature?.[d] ?? own[d]])) as Record<Dial, number>;
}

/** `nature` with one dial turned; one back at the content's own is dropped, and none left is no nature. */
export function turned(nature: Nature | undefined, dial: Dial, value: number, own: Dials): Nature | undefined {
  const next = { ...nature, [dial]: value };
  const kept = DIALS.filter((d) => next[d] !== undefined && next[d] !== own[d]);
  return kept.length === 0 ? undefined : Object.fromEntries(kept.map((d) => [d, next[d]]));
}
