/**
 * What the placing round leaves in the save (ft_1_74 rules 5, 7 and 8): the levels it found, kept apart from the ones earned
 * by playing until play confirms them, so the teacher can take them back; when Kiur brings the round; and the last round for
 * the teacher's page. All optional (d069): a save without it reads as a round never offered. Pure.
 */
import { z } from 'zod';

const levels = z.record(z.string().min(1), z.int().min(1));

export const placingSchema = z.object({
  /** The teacher's word: bring it on the next visit, or never; absent, Kiur decides (rule 7). */
  when: z.enum(['next', 'never']).optional(),
  /** Kiur has offered the tunes and they wait in the room: he does not ask again. */
  waiting: z.literal(true).optional(),
  /** The level found on each ladder; one that play has earned since counts as earned. */
  found: levels.optional(),
  /** The last round: its day, playing time and tunes; how many rounds ran to their end; the levels it found above those held. */
  last: z.object({ day: z.iso.date(), ms: z.int().min(0), tunes: z.int().min(0), rounds: z.int().min(0), more: z.boolean(), levels }).optional(),
});
export type Placing = z.infer<typeof placingSchema>;

/** One round as it ended or was left. */
export interface PlacedRound {
  readonly day: string;
  readonly ms: number;
  readonly tunes: number;
  /** It ended by itself; one left before that waits in the room to go on. */
  readonly over: boolean;
  /** The time ran out while nearly every tune still came out right: another day would find more. */
  readonly more: boolean;
  /** The levels given that are above those held before it. */
  readonly levels: Readonly<Record<string, number>>;
}

/** The higher of two sets of levels, ladder by ladder. */
export function higherOf(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const [id, level] of Object.entries(b)) if (level > (out[id] ?? 0)) out[id] = level;
  return out;
}

/** The save after a round: its levels found, the sheets gone once it is over, and the teacher's "next visit" with them. */
export function keepRound(placing: Placing, round: PlacedRound): Placing {
  if (round.tunes === 0 && !round.over) return placing;
  const { when, waiting, found, last } = placing;
  const next: Placing = {
    ...(when === 'never' || (when === 'next' && !round.over) ? { when } : {}),
    ...(waiting && !round.over ? { waiting } : {}),
    last: { day: round.day, ms: Math.round(round.ms), tunes: round.tunes, rounds: (last?.rounds ?? 0) + (round.over ? 1 : 0), more: round.over && round.more, levels: { ...round.levels } },
  };
  const all = higherOf(found ?? {}, round.levels);
  return Object.keys(all).length > 0 ? { ...next, found: all } : next;
}

/** When Kiur brings the round, set by the teacher; "next visit" lets him ask again though the tunes wait already, and "never" hides them until it is lifted. */
export function setWhen(placing: Placing, when: 'kiur' | 'next' | 'never'): Placing {
  const { waiting, found, last } = placing;
  const kept: Placing = { ...(found ? { found } : {}), ...(last ? { last } : {}) };
  return { ...kept, ...(waiting ? { waiting } : {}), ...(when === 'kiur' ? {} : { when }) };
}

/** The found levels taken back: what was earned by playing stays, and so does the last round's line. */
export function takeBack(placing: Placing): Placing {
  const { when, waiting, last } = placing;
  return { ...(when ? { when } : {}), ...(waiting ? { waiting } : {}), ...(last ? { last } : {}) };
}

/** Kiur has offered the tunes: they wait in the room, and the teacher's "next visit" is done. */
export const offered = (placing: Placing): Placing => ({ ...setWhen(placing, 'kiur'), waiting: true });
