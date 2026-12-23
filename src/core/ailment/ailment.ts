/**
 * The ailments characters ask help with (ft_1_73): who is unwell today and how far the student's help has come. Pure.
 *
 * Under an ailment lies a musical need, shared by every character who has it; its picture is the character's own, in its
 * file, and its name and cause are in the character's talk (rule 4). Nothing here reads a mistake or a day away: an ailment
 * comes of itself and waits as it is (rule 3).
 */
import { z } from 'zod';
import type { CharacterId, DayString } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import type { WorldState } from '../island/worldState';
import { Random } from '../random';

/** The musical needs: `reach`, the tune no longer fits the keys within reach and is played in another key (ft_1_72); `home`, it stops before its end and is brought to its home note (ft_1_75). */
const NEEDS = ['reach', 'home'] as const;
export type AilmentNeed = (typeof NEEDS)[number];
/** The pictures drawn for them (`ui/pixel/ailmentArt.ts`). */
const PICTURES = ['broken-branch', 'sore-throat', 'far-home'] as const;
export type AilmentPicture = (typeof PICTURES)[number];

export interface Ailment {
  readonly need: AilmentNeed;
  readonly picture: AilmentPicture;
}
export const ailmentSchema: z.ZodType<Ailment> = z.strictObject({ need: z.enum(NEEDS), picture: z.enum(PICTURES) });

/** AX-3 provisional: a character is well after `rounds` counted rounds, and asks again `wellDays` days after that at the earliest. */
export const AILMENT_RULES = { rounds: 3, wellDays: 3 };

/** What of a character this reads. */
export interface Ailing {
  readonly id: CharacterId;
  readonly ailment?: Ailment;
  /** Here for the day only: its turn comes before those who live here. */
  readonly visitor?: boolean;
}

/** The counted rounds played for `id` since it was last well. */
export function helpedWith(world: WorldState, id: CharacterId): number {
  return world.helped?.[id]?.rounds ?? 0;
}

/**
 * The one character unwell on `day` among those standing on the island, whose need the student can answer (`can`); null when
 * nobody is, or when one was made well today. One helped in part comes first, then a visitor; else the day draws one, the same all day.
 */
export function unwellToday(cast: Iterable<Ailing>, world: WorldState, day: DayString, can: ReadonlySet<AilmentNeed>, player: string): CharacterId | null {
  const today = dayNumber(day), since = (id: CharacterId) => { const well = world.helped?.[id]?.wellOn; return well === undefined ? Infinity : today - dayNumber(well); };
  if (Object.keys(world.helped ?? {}).some((id) => since(id) === 0)) return null;
  const ailing = [...cast].filter((c) => c.ailment !== undefined && can.has(c.ailment.need) && since(c.id) >= AILMENT_RULES.wellDays);
  if (ailing.length === 0) return null;
  const sorted = (of: readonly Ailing[]) => of.map((c) => c.id).sort(), visitors = sorted(ailing.filter((c) => c.visitor === true));
  return sorted(ailing).find((id) => helpedWith(world, id) > 0) ?? new Random(`unwell#${player}#${day}`).pick(visitors.length > 0 ? visitors : sorted(ailing));
}

/** The world after a round played for `id`: a counted one helps, the last of `AILMENT_RULES.rounds` makes it well; one that did not count changes nothing. */
export function helpRound(world: WorldState, id: CharacterId, counted: boolean, day: DayString): WorldState {
  if (!counted) return world;
  const kept = world.helped?.[id], rounds = (kept?.rounds ?? 0) + 1;
  const next = rounds >= AILMENT_RULES.rounds ? { rounds: 0, wellOn: day } : { ...kept, rounds };
  return { ...world, helped: { ...world.helped, [id]: next } };
}
