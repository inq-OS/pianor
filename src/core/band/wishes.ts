/**
 * The evenings a musician of the student's band asks for with wishes (ft_1_83, "Events"): a kind of tune and, once the band has
 * seats for it, a musician by its instrument. A wish is made from what the student can do already and one thing just out of
 * reach. The band comes as the student set it up in their room; a wish missed is only not there. Pure.
 */
import type { CharacterId, DayString, PieceId } from '../contracts';
import type { EveningRecord, Wish, WorldState } from '../island/worldState';
import { shiftDay } from '../plans/give';
import { EVENING_RULES, hostsWon, heldTogether, withEvening, type TogetherRound } from './evening.ts';
import { askedRounds, bandMembers } from './persuade.ts';
import { ROUNDS, seatsInRound, type Rests } from './rounds.ts';
import { STUDENT, jobAt, type Seats } from './seats.ts';
import { JOBS, PARTS, TUNE_KINDS, partPieceId, type TuneKind } from './tune.ts';

/**
 * `AX-3 provisional:` the days to an evening that asks for something the student has yet to win or learn, the days after an
 * evening until its host asks again, the days a host waiting past the agreed day keeps the others from asking (it may be one
 * the student cannot meet), and how many hosts must have heard the band for each musician's seat beside the student.
 */
export const WISH_RULES = { daysFar: 6, againAfter: 4, holds: 7, seats: [0, 1, 3] };

/** How often the tune goes round at such an evening: the rounds the student set in the room, each once. */
export const WISH_ROUNDS = ROUNDS;

/** How many musicians sit beside the student at an evening: more once more hosts have heard the band to the end. */
export const seatsWon = (world: WorldState, day: DayString): number => WISH_RULES.seats.filter((hosts) => hostsWon(world, day).length >= hosts).length;

/** What there is to wish for: the musicians of the island, the band's tunes with their kinds, and whether the student has learned a part. */
export interface WishBook {
  readonly musicians: readonly CharacterId[];
  readonly tunes: readonly { readonly id: string; readonly kind: TuneKind }[];
  readonly learned: (part: PieceId) => boolean;
}

/** The kinds of tune the student can play a part of. */
const kindsLearned = ({ tunes, learned }: WishBook): ReadonlySet<TuneKind> => new Set(tunes.filter(({ id }) => PARTS.some((part) => learned(partPieceId(id, part)))).map(({ kind }) => kind));

const wishesBefore = (world: WorldState): Wish[] => Object.values(world.band?.evenings ?? {}).flatMap(({ wish }) => (wish ? [wish] : []));

/** What a host asks for next of `all`: never again what it asked for `last` while there is anything else, of the rest what the hosts' last wishes `asked` for least, in turn after `last` where several are. */
function nextWish<T>(all: readonly T[], asked: readonly (T | undefined)[], last: T | undefined, within: (one: T) => boolean): T | undefined {
  const from = last === undefined ? 0 : all.indexOf(last) + 1, inTurn = [...all.slice(from), ...all.slice(0, from)].filter(within), others = inTurn.filter((one) => one !== last);
  const left = others.length > 0 ? others : inTurn, times = left.map((one) => asked.filter((a) => a === one).length);
  return left[times.indexOf(Math.min(...times))];
}

/**
 * What `host` would like to hear, at most one thing of it out of reach: a musician the student has met and not won yet, with a
 * kind of tune they can play; else one of the band, with a kind they have no part of yet. While the band has one seat it is the
 * kind of tune alone. A musician still to be won is asked for until it is won, the one furthest on the way first; beyond that a host asks for the same kind, or the same musician, twice running only where there is no other.
 */
export function wishOf(world: WorldState, host: CharacterId, day: DayString, book: WishBook): Wish {
  const before = wishesBefore(world), last = world.band?.evenings?.[host]?.wish, won = new Set(bandMembers(world).map((m) => m.character)), others = book.musicians.filter((id) => id !== host);
  const kinds = TUNE_KINDS.filter((kind) => book.tunes.some((tune) => tune.kind === kind)), learned = kindsLearned(book), asked = before.map((w) => w.kind);
  const can = kinds.some((kind) => learned.has(kind)), far = kinds.some((kind) => !learned.has(kind));
  const near = seatsWon(world, day) < 2 ? [] : others.filter((id) => !won.has(id) && (world.met[id]?.taught.length ?? 0) > 0);
  // the one furthest on the way into the band
  const next = near.reduce<CharacterId | undefined>((best, id) => (best === undefined || askedRounds(world, id) > askedRounds(world, best) ? id : best), undefined);
  const pick = (within: (kind: TuneKind) => boolean): TuneKind => nextWish(kinds, asked, last?.kind, within) ?? TUNE_KINDS[0];
  if (next !== undefined) return { kind: pick((kind) => !can || learned.has(kind)), with: next };
  const here = seatsWon(world, day) < 2 ? undefined : nextWish(others, before.map((w) => w.with), last?.with, (id) => won.has(id));
  return { kind: pick((kind) => !far || !learned.has(kind)), ...(here === undefined ? {} : { with: here }) };
}

/** Whether a wish asks for something the student has yet to win or to learn. */
const isFar = (world: WorldState, wish: Wish, book: WishBook): boolean => !kindsLearned(book).has(wish.kind) || (wish.with !== undefined && world.band?.musicians[wish.with]?.joinedOn === undefined);

/** Where an evening with wishes stands: its host `wishes` for one, the day nears, or the band is awaited. */
export type WishStage = 'wishes' | 'wishNears' | 'wishReady';

/**
 * The evening with wishes of `host`, a musician of the band; null while it has none to ask for: it still asks for its `own` tune,
 * another evening is agreed and not played yet (one long past its day holds nobody back), or its last one was only a few days ago.
 */
export function wishStage(world: WorldState, host: CharacterId, day: DayString, own = false): WishStage | null {
  if (world.band?.musicians[host]?.joinedOn === undefined) return null;
  const evenings = world.band.evenings ?? {}, evening = evenings[host];
  if (evening && evening.playedOn === undefined) return !evening.wish ? null : day < evening.on ? 'wishNears' : 'wishReady';
  if (own && !evening) return null;
  if (evening?.playedOn !== undefined && day < shiftDay(evening.playedOn, WISH_RULES.againAfter)) return null;
  return Object.values(evenings).some((e) => e.playedOn === undefined && day < shiftDay(e.on, WISH_RULES.holds)) ? null : 'wishes';
}

/** The student said yes to `wish`: the day is set, later where something of it is yet to be won or learned. */
export function agreeWish(world: WorldState, host: CharacterId, day: DayString, wish: Wish, book: WishBook, own = false): WorldState {
  if (wishStage(world, host, day, own) !== 'wishes') return world;
  const before = world.band?.evenings?.[host], heardOn = before?.heardOn ?? before?.playedOn;
  return withEvening(world, host, { on: shiftDay(day, isFar(world, wish, book) ? WISH_RULES.daysFar : EVENING_RULES.days), wish, ...(heardOn === undefined ? {} : { heardOn }) });
}

/** The evening with wishes that is agreed and yet to be played, that of `host` where it has one, else the last agreed, and who hosts it; null when there is none. */
export function wishAhead(world: WorldState, host?: CharacterId): { readonly host: CharacterId; readonly on: DayString; readonly wish: Wish } | null {
  const agreed = Object.entries(world.band?.evenings ?? {}).flatMap(([id, { on, wish, playedOn }]) => (wish && playedOn === undefined ? [{ host: id, on, wish }] : []));
  return agreed.find((one) => one.host === host) ?? agreed.sort((a, b) => (a.on < b.on ? 1 : -1))[0] ?? null;
}

/** Who comes to the evening of `host` of the band as it is set in the room: where more have a job than there are `seats` beside the student, the one wished for first, then the host, then from the tune down. */
export function comingAlong(room: Seats, seats: number, host: CharacterId, wish: Wish): Seats {
  const rank = (who: CharacterId): number => (who === wish.with ? 0 : who === host ? 1 : 2);
  const playing = JOBS.flatMap((job) => { const who = room[job]; return who === undefined || who === STUDENT ? [] : [who]; });
  const come = new Set([...playing].sort((a, b) => rank(a) - rank(b)).slice(0, seats));
  return Object.fromEntries(JOBS.flatMap((job) => { const who = room[job]; return who !== undefined && (who === STUDENT || come.has(who)) ? [[job, who]] : []; }));
}

/** Which of a host's wishes come true with these musicians, resting as `rests` has it, and this kind of tune: one who rests in every round is not heard. `with` is null where it wished for nobody. */
export const wishMet = (wish: Wish, seats: Seats, rests: Rests, kind: TuneKind | null): { readonly kind: boolean; readonly with: boolean | null } =>
  ({ kind: wish.kind === kind, with: wish.with === undefined ? null : Array.from({ length: WISH_ROUNDS }, (_, round) => seatsInRound(seats, rests, round)).some((heard) => jobAt(heard, wish.with!) !== null) });

export const allMet = (met: ReturnType<typeof wishMet>): boolean => met.kind && met.with !== false;

/** The world after the evening of `host` was played on `day`, `full` with all it wished; one that fell apart, or was left, stays to be played. */
export function playedWish(world: WorldState, host: CharacterId, day: DayString, rounds: readonly TogetherRound[], full: boolean): WorldState {
  if (wishStage(world, host, day) !== 'wishReady' || !heldTogether(rounds, WISH_ROUNDS)) return world;
  const evening: EveningRecord = world.band!.evenings![host]!;
  return withEvening(world, host, { ...evening, playedOn: day, ...(full ? { full: true } : {}) });
}
