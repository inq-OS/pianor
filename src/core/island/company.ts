/**
 * Which characters are out on the island, and how many (ft_1_25.AC12 to AC15): each has a level the student raises by playing with it (its
 * questions, its tunes, what it asks for), well and on many days. A beginner meets two, each in a place of its own; those of a high level
 * may stand together and bring new ones, and the ones of a low level come more often, so that they catch up. A level never falls. Pure.
 */
import { z } from 'zod';
import { helpGoesOn } from '../ailment/ailment';
import { storedDaySchema, type CharacterId, type DayString } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import { Random } from '../random';
import { tuneUnderWay } from './carriedTunes';
import type { WorldState } from './worldState';

/** The numbers in force: tunables on the System config page (ft_1_63), read at call time. AX-3 provisional. */
export const COMPANY_RULES = {
  /** A day with a character is worth a level where at least this share of the notes was right at the first try... */
  well: 0.9,
  /** ...half a level from this share on, and a quarter below it. */
  fair: 0.75,
  /** Notes a day with a character needs before it is worth anything. */
  notes: 4,
  /** So many are out at once at first... */
  first: 2,
  /** ...and so many once two have the level at which characters stand together. */
  most: 3,
  /** From this level on a character may stand in one place with another who has it too, and each who reaches it brings a new one. */
  together: 5,
  /** The same ones are out for so many days: a stay. */
  stayDays: 3,
  /** One the student has not seen for so many days comes whatever its level, so that nobody is held back for good. */
  longest: 14,
};
export type CompanyRules = Readonly<typeof COMPANY_RULES>;

/** What was played with a character: the levels it is worth so far, and of the last day of it the notes, those right at the first try and its share of the levels. */
export const playedWithSchema = z.object({ points: z.number().nonnegative(), on: storedDaySchema, of: z.int().nonnegative(), right: z.int().nonnegative(), worth: z.number().min(0).max(1) });
export type PlayedWith = Readonly<Record<CharacterId, z.infer<typeof playedWithSchema>>>;

/** Notes played with a character, and those of them right at the first try. */
export interface PlayedNotes { readonly of: number; readonly right: number }

const worthOf = ({ of, right }: PlayedNotes, rules: CompanyRules): number =>
  (of < rules.notes ? 0 : right >= of * rules.well ? 1 : right >= of * rules.fair ? 0.5 : 0.25);

/** The record with `right` of `of` notes more played with `id` on `day`. What the day was worth already it keeps, however the rest of it goes (AX-1.1). */
export function withPlayed(played: PlayedWith, id: CharacterId, day: DayString, { of, right }: PlayedNotes, rules: CompanyRules = COMPANY_RULES): PlayedWith {
  if (of <= 0) return played;
  const before = played[id], today = before?.on === day ? before : { of: 0, right: 0, worth: 0 };
  const sum = { of: today.of + of, right: today.right + Math.min(right, of) }, worth = Math.max(today.worth, worthOf(sum, rules));
  return { ...played, [id]: { points: (before?.points ?? 0) + worth - today.worth, on: day, ...sum, worth } };
}

/** The record as `plays` make it, for a save from before it was kept. */
export function fromPlays(plays: readonly (PlayedNotes & { readonly at: string; readonly by: CharacterId })[], dayOf: (iso: string) => DayString): PlayedWith {
  return [...plays].sort((a, b) => (a.at < b.at ? -1 : 1)).reduce<PlayedWith>((played, play) => withPlayed(played, play.by, dayOf(play.at), play), {});
}

/** The level of `id` with the student, 1 for one never played with. */
export const levelWith = (played: PlayedWith, id: CharacterId): number => 1 + Math.floor(played[id]?.points ?? 0);

/** Who is out on a day: `order` those the student may meet, the first to come first, `most` of them at once; those of `together` may share a place. */
export interface Company { readonly order: readonly CharacterId[]; readonly most: number; readonly together: ReadonlySet<CharacterId> }

/** What of the world says who is known and what is left open. */
type CompanyWorld = Pick<WorldState, 'met' | 'helped' | 'carried' | 'band'>;

/** Whether `id` waits for something the student has begun: help under way, a tune on its way to it, an evening whose day has come. */
function waits(world: CompanyWorld, id: CharacterId, day: DayString): boolean {
  const evening = world.band?.evenings?.[id];
  return helpGoesOn(world, id, day) || tuneUnderWay(world)?.to === id || (evening !== undefined && evening.playedOn === undefined && evening.on <= day);
}

/**
 * The company on `day` of the characters `may` meet by now, in the order they come to the island. Whoever was met stays known; `first` are
 * known from the start and one more for each who has the level `together`. First come those the student left something open with, who leave a
 * place for somebody else; then one who is new; then those seen in this stay, so that who was met yesterday is found again; then one of
 * those not seen for `longest`; then the others by a draw of the stay in which each level above the lowest halves the chance.
 */
export function companyOn(day: DayString, played: PlayedWith, may: readonly CharacterId[], world: CompanyWorld, rules: CompanyRules = COMPANY_RULES): Company {
  const level = (id: CharacterId) => levelWith(played, id), high = may.filter((id) => level(id) >= rules.together), most = high.length >= 2 ? rules.most : rules.first;
  const met = may.filter((id) => world.met[id] !== undefined), fresh = may.filter((id) => !met.includes(id)).slice(0, Math.max(0, rules.first + high.length - met.length));
  const lowest = Math.min(...met.map(level)), stay = Math.floor(dayNumber(day) / rules.stayDays), begun = stay * rules.stayDays;
  const seen = (id: CharacterId) => dayNumber(world.met[id]!.lastDay);
  // each its own draw, so that a level gained by one moves nobody else
  const draws = new Map(met.map((id) => [id, Random.derive('company', id, stay).next() ** (2 ** (level(id) - lowest))]));
  const known = [...met].sort((a, b) => draws.get(b)! - draws.get(a)!);
  const open = known.filter((id) => waits(world, id, day)).slice(0, Math.max(0, most - 1)), here = known.filter((id) => seen(id) >= begun);
  // by a draw without the level, not the longest unseen first: one the student passes by, or who is out when they are not, would keep the turn
  const turn = (id: CharacterId) => Random.derive('missed', id, stay).next(), missed = known.filter((id) => begun - seen(id) > rules.longest).sort((a, b) => turn(b) - turn(a)).slice(0, 1);
  return { order: [...new Set([...open, ...fresh, ...here, ...missed, ...known])], most, together: new Set(high) };
}
