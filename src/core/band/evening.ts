/**
 * An evening a musician of the student's band asks them to (ft_1_83, "Events"): the first is the fisherman's fire on the knoll.
 * He asks, a day is agreed, the student plays their part and he plays another; the day waits for the student, however long. Pure.
 */
import type { CharacterId, DayString } from '../contracts';
import type { WorldState } from '../island/worldState';
import { shiftDay } from '../plans/give';
import { countMark, MARK } from '../text/marks';
import { BAND_STAGES } from './persuade.ts';
import { JOBS, type Job } from './tune.ts';

/** `AX-3 provisional:` the days from the asking to the evening, how often the tune goes round, and the share of a round's notes that holds the band together. */
export const EVENING_RULES = { days: 3, rounds: 2, share: 0.6 };

/** Where the student stands with the evening of a musician: it `asks`; the agreed day is yet to come and `nears`; it is `tonight`; the day went by and it `kept` the fire for them. */
export const EVENING_STAGES = ['asks', 'nears', 'tonight', 'kept'] as const;
export type EveningStage = (typeof EVENING_STAGES)[number];

/**
 * All that a talk with a musician may be about: how far it is won, a round of its asking just counted with `more` to come, its
 * part just played to it with a wrong key (`again`), its evening, and what the band just played over: `played`, or fallen `apart`
 * on the way (an evening, or a round of its asking).
 */
export const BAND_MOMENTS = [...BAND_STAGES, 'more', 'again', ...EVENING_STAGES, 'played', 'apart'] as const;
export type BandMoment = (typeof BAND_MOMENTS)[number];

/** The evening of `id`, who has joined the band; null for one who has not, and once it was played. */
export function eveningStage(world: WorldState, id: CharacterId, day: DayString): EveningStage | null {
  if (world.band?.musicians[id]?.joinedOn === undefined) return null;
  const evening = world.band.evenings?.[id];
  if (!evening) return 'asks';
  if (evening.playedOn !== undefined) return null;
  return day < evening.on ? 'nears' : day === evening.on ? 'tonight' : 'kept';
}

const withEvening = (world: WorldState, id: CharacterId, evening: NonNullable<NonNullable<WorldState['band']>['evenings']>[string]): WorldState =>
  ({ ...world, band: { ...world.band, musicians: world.band?.musicians ?? {}, evenings: { ...world.band?.evenings, [id]: evening } } });

/** The student said yes: the day is set. One already agreed or played stays as it is. */
export function agreeEvening(world: WorldState, id: CharacterId, day: DayString): WorldState {
  return eveningStage(world, id, day) === 'asks' ? withEvening(world, id, { on: shiftDay(day, EVENING_RULES.days) }) : world;
}

/** How a tune went that the band played together: the notes of the student's part that came in time, of how many. */
export interface TogetherRound {
  readonly right: number;
  readonly of: number;
}

/** Whether the band stayed together: enough of the notes of all its rounds came. */
export function heldTogether(rounds: readonly TogetherRound[]): boolean {
  const right = rounds.reduce((sum, r) => sum + r.right, 0), of = rounds.reduce((sum, r) => sum + r.of, 0);
  return rounds.length >= EVENING_RULES.rounds && right >= of * EVENING_RULES.share;
}

/** `right` notes of `of`, for the player to read: with a tick where that was enough, else how many would have been. */
export const shareMark = (right: number, of: number, enough: boolean): string => (enough ? `${MARK.right} ${countMark(right, of)}` : `${countMark(right, of)} ${MARK.atLeast}${pageNeeds(of)}`);

/** The notes that came in time over all rounds, told so (`shareMark`). */
export function togetherMark(rounds: readonly TogetherRound[]): string {
  const sum = (of: keyof TogetherRound): number => rounds.reduce((all, r) => all + r[of], 0);
  return `${MARK.lap}${EVENING_RULES.rounds} ${shareMark(sum('right'), sum('of'), heldTogether(rounds))}`;
}

/** How many of a page's notes must be right on time for it to count for the musician who laid it before the student: as many as hold the band together. */
export const pageNeeds = (notes: number): number => Math.max(1, Math.ceil(notes * EVENING_RULES.share));

/** Whether a page a musician laid before the student was read at sight (`pageNeeds`). */
export const pageRead = ({ rightOnTime, notes }: { readonly rightOnTime: number; readonly notes: number }): boolean => rightOnTime >= pageNeeds(notes);

/** The world after the evening of `id` was played on `day`; one that fell apart, or was left, stays to be played, and nothing is lost. */
export function playedEvening(world: WorldState, id: CharacterId, day: DayString, rounds: readonly TogetherRound[]): WorldState {
  const stage = eveningStage(world, id, day);
  if ((stage !== 'tonight' && stage !== 'kept') || !heldTogether(rounds)) return world;
  return withEvening(world, id, { ...world.band!.evenings![id]!, playedOn: day });
}

/** Who heard the student's band to the end on a day before `day` and would ask it again (the name it makes, "Seats"): the news takes a night. */
export const hostsWon = (world: WorldState, day: DayString): CharacterId[] => Object.entries(world.band?.evenings ?? {}).flatMap(([id, { playedOn }]) => (playedOn === undefined || playedOn >= day ? [] : [id]));

/** The part `musician` takes beside the student's: the tune if the student has another, else the next job its instrument can do; null when it has only the student's own. */
export function jobBeside(jobs: readonly Job[], student: Job): Job | null {
  return JOBS.find((job) => job !== student && jobs.includes(job)) ?? null;
}
