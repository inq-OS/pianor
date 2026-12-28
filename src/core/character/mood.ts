/**
 * A character's mood of the day (ft_1_73 rule 6): places on dials, never major or minor. Built: colour, in notches from
 * the character's usual music, darker above 0 and brighter below, which its made phrases follow (`modeShares`). Pure.
 */
import { z } from 'zod';
import { Random } from '../random';

/** A character's `mood`: how far from its usual place each dial may stand on a day, in notches; 0 or absent, it never moves. */
export const moodSchema = z.strictObject({ colour: z.int().min(0).max(3) });
export type MoodTrait = z.infer<typeof moodSchema>;

/** The place of the colour dial on `day`: the usual one likeliest, the far ones rarest, the same all day for the same player. */
export function colourToday(who: { readonly id: string; readonly mood?: MoodTrait }, day: string, player: string): number {
  const reach = who.mood?.colour ?? 0;
  if (reach === 0) return 0;
  const places = Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach);
  return new Random(`mood#${player}#${day}#${who.id}`).weighted(places.map((at) => [at, reach + 1 - Math.abs(at)] as const));
}
