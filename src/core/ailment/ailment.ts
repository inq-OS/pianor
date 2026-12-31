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
import type { MODE_COLOURS } from '../variation';

/** The musical needs: `reach`, the tune no longer fits the keys within reach and is played in another key (ft_1_72); `home`, it stops before its end and is brought to its home note (ft_1_75); `colour`, it is played in the other colour, minor or major (ft_1_76); `pulse`, its pace sways and it is played evenly (ft_1_77); `join`, it falls into single notes and is played joined (ft_1_91); `ear`, notes are missing from its page and are found by ear (ft_1_92); `pace`, it runs away and is held slow (ft_1_96). */
const NEEDS = ['reach', 'home', 'colour', 'pulse', 'join', 'ear', 'pace'] as const;
export type AilmentNeed = (typeof NEEDS)[number];
/** The pictures drawn for them (`ui/pixel/ailmentArt.ts`). */
const PICTURES = ['broken-branch', 'sore-throat', 'far-home', 'lone-boat', 'grey-sky', 'rough-sea', 'leaking-bellows', 'washed-notebook', 'wide-awake', 'lost-nestling', 'snapped-string'] as const;
export type AilmentPicture = (typeof PICTURES)[number];

/** The colours a character may ask for on a grey day: company in minor, cheering up in major (rule 9). A mode by its name, so the others can come. */
const WISHES = ['minor', 'major'] as const satisfies readonly (keyof typeof MODE_COLOURS)[];

/** What a character may be unwell with; its picture is its own and tells it from the character's others. */
export interface Ailment {
  readonly need: AilmentNeed;
  readonly picture: AilmentPicture;
  /** The colour it asks its tune in, for the need `colour`. */
  readonly wish?: (typeof WISHES)[number];
}
export const ailmentPictureSchema = z.enum(PICTURES);
export const ailmentSchema: z.ZodType<Ailment> = z.strictObject({ need: z.enum(NEEDS), picture: ailmentPictureSchema, wish: z.exactOptional(z.enum(WISHES)) })
  .refine((a) => (a.need === 'colour') === (a.wish !== undefined), 'an ailment of colour, and no other, says which colour it wishes');
/** All a character may be unwell with, one of them on a day. */
export const ailmentsSchema: z.ZodType<readonly Ailment[]> = z.array(ailmentSchema).min(1).refine((all) => new Set(all.map((a) => a.picture)).size === all.length, 'each ailment of a character has its own picture');

/**
 * AX-3 provisional: a character is well after `rounds` counted rounds, and asks again `wellDays` days after that at the
 * earliest. One helped in part is the one who asks on the day of the last round and up to `waitDays` days in all; then others have their turn too.
 */
export const AILMENT_RULES = { rounds: 3, wellDays: 3, waitDays: 3 };

/** What of a character this reads. */
export interface Ailing {
  readonly id: CharacterId;
  readonly ailments?: readonly Ailment[];
  /** Here for the day only: its turn comes before those who live here. */
  readonly visitor?: boolean;
}

/** The counted rounds played for `id` since it was last well. */
export function helpedWith(world: Pick<WorldState, 'helped'>, id: CharacterId): number {
  return world.helped?.[id]?.rounds ?? 0;
}

/** Whether `id` was helped in part within the last `AILMENT_RULES.waitDays` days, `day` counted: it is the one who asks. Help from before its day was kept (`on`) is long ago. */
export function helpGoesOn(world: Pick<WorldState, 'helped'>, id: CharacterId, day: DayString): boolean {
  const on = world.helped?.[id]?.on;
  if (on === undefined || helpedWith(world, id) === 0) return false;
  const days = dayNumber(day) - dayNumber(on);
  // a day still to come is a clock that was wrong
  return days >= 0 && days < AILMENT_RULES.waitDays;
}

/**
 * The one character unwell on `day` among those standing on the island, whose need the student can answer (`can`); null when
 * nobody is, or when one was made well today. One helped in part these days (`helpGoesOn`) comes first, the last helped of two, then a visitor; else the day draws one, the same all day.
 */
export function unwellToday(cast: Iterable<Ailing>, world: WorldState, day: DayString, can: ReadonlySet<AilmentNeed>, player: string): CharacterId | null {
  const today = dayNumber(day), since = (id: CharacterId) => { const well = world.helped?.[id]?.wellOn; return well === undefined ? Infinity : today - dayNumber(well); };
  if (Object.keys(world.helped ?? {}).some((id) => since(id) === 0)) return null;
  const ailing = [...cast].filter((c) => c.ailments?.some((a) => can.has(a.need)) && since(c.id) >= AILMENT_RULES.wellDays);
  if (ailing.length === 0) return null;
  const sorted = (of: readonly Ailing[]) => of.map((c) => c.id).sort(), visitors = sorted(ailing.filter((c) => c.visitor === true));
  const begun = sorted(ailing).filter((id) => helpGoesOn(world, id, day)), lastOn = (id: CharacterId) => dayNumber(world.helped![id]!.on!);
  return begun.sort((a, b) => lastOn(b) - lastOn(a))[0] ?? new Random(`unwell#${player}#${day}`).pick(visitors.length > 0 ? visitors : sorted(ailing));
}

/**
 * What `who` is unwell with on `day`, of what the student can answer (`can`); null when nothing. The one it was helped with in part
 * until it is well; else the day draws one, never the one of the last time where it has another, and of another need where it can; the same all day.
 */
export function ailmentToday(who: Ailing, world: WorldState, day: DayString, can: ReadonlySet<AilmentNeed>, player: string): Ailment | null {
  const open = (who.ailments ?? []).filter((a) => can.has(a.need)), last = lastAilment(who, world);
  if (open.length === 0) return null;
  // help begun before the ailment was kept with it was for the character's first
  if (helpedWith(world, who.id) > 0) return open.find((a) => a.picture === last?.picture) ?? open[0]!;
  const others = open.filter((a) => a.need !== last?.need), fresh = others.length > 0 ? others : open.filter((a) => a.picture !== last?.picture);
  const from = fresh.length > 0 ? fresh : open;
  const random = new Random(`ailment#${player}#${day}#${who.id}`), need = random.pick([...new Set(from.map((a) => a.need))]);
  return random.pick(from.filter((a) => a.need === need));
}

/** What `who` was last helped with; null when it never was. */
export function lastAilment(who: Ailing, world: WorldState): Ailment | null {
  const of = world.helped?.[who.id]?.of;
  return who.ailments?.find((a) => a.picture === of) ?? null;
}

/** The world after a round played for `id`, unwell with `of`: a counted one helps, the last of `AILMENT_RULES.rounds` makes it well; one that did not count changes nothing. */
export function helpRound(world: WorldState, id: CharacterId, counted: boolean, day: DayString, of: AilmentPicture): WorldState {
  if (!counted) return world;
  const kept = world.helped?.[id], rounds = (kept?.rounds ?? 0) + 1;
  const next = rounds >= AILMENT_RULES.rounds ? { rounds: 0, wellOn: day, of } : { ...kept, rounds, on: day, of };
  return { ...world, helped: { ...world.helped, [id]: next } };
}
