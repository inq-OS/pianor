/**
 * A character's habits (ft_1_25.AC8, AC9): what draws it to other places at an hour of the sky or in a wind, and what it
 * begins to do only once the student has played enough for it. A habit only pulls, as `likes` do: whatever the hour the
 * student plays at, everybody can be met somewhere. Pure; the numbers are content. AX-3 provisional.
 */
import { z } from 'zod';
import type { CharacterId } from '../contracts';
import { SKY_PHASES, type SkyPhase } from '../sky/skyPhase';
import type { Weather } from '../sky/weather';
import type { Wind } from '../sky/wind';
import type { PlayedWith } from './company';
import type { WorldState } from './worldState';
import { placeKindSchema, type PlaceKind } from '../world/placeKind';

/** The moment an outing starts: the sky and the wind on the picture, and how many times today the characters have moved. */
export interface Moment { readonly move: number; readonly phase: SkyPhase; readonly wind: Wind; readonly weather: Weather }

/** What the student has done by playing: in all, and for this character. */
export interface Deeds {
  readonly minutes: number;
  /** Pieces learned. */
  readonly learned: number;
  /** The character has taught it a phrase; it has made the character well (ft_1_73). */
  readonly taught: boolean;
  readonly well: boolean;
}

/** What a walk out on the island is settled by, all of it as it stood when the student set out, so nobody moves while they are out. */
export interface Outing extends Omit<Deeds, 'taught' | 'well'> { readonly moment: Moment; readonly world: Pick<WorldState, 'met' | 'helped' | 'carried' | 'band'>; /** The minute of the day it began at; absent, any. */ readonly minute?: number; /** What the student played with characters, for who is out and how many (`company.ts`); absent, all who come. */ readonly played?: PlayedWith; /** The player's own level; absent, the first. */ readonly level?: number }
/** The first outing of a plain day of a student who has done nothing yet. */
export const PLAIN_OUTING: Outing = { moment: { move: 0, phase: 'day', wind: 1, weather: 'clear' }, world: { met: {} }, minutes: 0, learned: 0 };
/** The minutes played in a day after which the characters move on (once for each). */
export const MOVE_MINUTES = 10;

export const habitSchema = z.strictObject({
  /** The hours of the sky and the winds it holds in; absent, all. */
  when: z.exactOptional(z.strictObject({ phases: z.exactOptional(z.array(z.enum(SKY_PHASES)).min(1)), winds: z.exactOptional(z.array(z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])).min(1)) })),
  /** What the student must have done first, all of it. */
  after: z.exactOptional(z.strictObject({ minutes: z.exactOptional(z.int().positive()), learned: z.exactOptional(z.int().positive()), taught: z.exactOptional(z.literal(true)), well: z.exactOptional(z.literal(true)) })),
  /** How much each kind of place draws it then; 0 keeps it away. A kind not named draws as before. */
  likes: z.partialRecord(placeKindSchema, z.number().min(0)),
});
export type Habit = z.infer<typeof habitSchema>;

type Likes = Readonly<Partial<Record<PlaceKind, number>>>;

/** The deeds that count for `id`. */
function deedsFor(id: CharacterId, { world, minutes, learned }: Outing): Deeds {
  return { minutes, learned, taught: (world.met[id]?.taught.length ?? 0) > 0, well: world.helped?.[id]?.wellOn !== undefined };
}

export function habitHolds({ when, after }: Habit, moment: Moment, deeds: Deeds): boolean {
  if (when?.phases && !when.phases.includes(moment.phase)) return false;
  if (when?.winds && !when.winds.includes(moment.wind)) return false;
  if (after === undefined) return true;
  return deeds.minutes >= (after.minutes ?? 0) && deeds.learned >= (after.learned ?? 0) && (!after.taught || deeds.taught) && (!after.well || deeds.well);
}

/** `who` as it is drawn on this outing: its `likes`, and over them each habit that holds, the later in its file the stronger. */
export function onOuting<T extends { readonly id: CharacterId; readonly likes?: Likes | undefined; readonly habits?: readonly Habit[] | undefined }>(who: T, outing: Outing): T & { readonly likes: Likes } {
  const holds = (who.habits ?? []).filter((h) => habitHolds(h, outing.moment, deedsFor(who.id, outing)));
  return { ...who, likes: Object.assign({}, who.likes, ...holds.map((h) => h.likes)) as Likes };
}

/** How many more pieces the student learns before `who` takes up its next habit that waits for them alone; null when none does. */
export function tunesAwaited(who: { readonly habits?: readonly Habit[] | undefined }, learned: number): number | null {
  const left = (who.habits ?? []).flatMap((h) => (h.after?.learned !== undefined && Object.keys(h.after).length === 1 && h.after.learned > learned ? [h.after.learned - learned] : []));
  return left.length > 0 ? Math.min(...left) : null;
}
