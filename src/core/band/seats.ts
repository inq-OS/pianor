/**
 * Who does which job when the student's band plays in their room (ft_1_83 rules 2 to 4): the student on one, each musician won
 * on one its instrument can do, or resting; a job nobody has is left out. The student chooses, nothing here picks for them but
 * the first arrangement. Pure.
 */
import type { CharacterId } from '../contracts';
import type { WorldState } from '../island/worldState';
import { JOBS, type Job } from './tune.ts';

export const STUDENT = 'student';
/** Who sits on a job: `STUDENT`, or a musician of the band by its id. */
export type Sitter = CharacterId;
export type Seats = Readonly<Partial<Record<Job, Sitter>>>;

/** A musician won: the jobs its instrument can do, and the one it joined with. */
export interface Member {
  readonly character: CharacterId;
  readonly jobs: readonly Job[];
  readonly job?: Job | undefined;
}

export const jobAt = (seats: Seats, who: Sitter): Job | null => JOBS.find((job) => seats[job] === who) ?? null;
const freeJobs = (seats: Seats): Job[] => JOBS.filter((job) => seats[job] === undefined);
const canDo = (members: readonly Member[], who: Sitter, job: Job): boolean => who === STUDENT || (members.find((m) => m.character === who)?.jobs.includes(job) ?? false);

/** The first arrangement: each musician on the job it joined with, those who find it taken on the next free one they can do, and the student on the highest job left. */
export function firstSeats(members: readonly Member[]): Seats {
  const seats: Partial<Record<Job, Sitter>> = {};
  const take = (who: CharacterId, jobs: readonly Job[]) => {
    const free = freeJobs(seats), own = jobs.find((job) => free.includes(job));
    // the last free job stays the student's
    if (own !== undefined && free.length > 1) seats[own] = who;
  };
  for (const { character, job } of members) if (job !== undefined) take(character, [job]);
  for (const { character, jobs } of members) if (jobAt(seats, character) === null) take(character, jobs);
  return { ...seats, [freeJobs(seats)[0]!]: STUDENT };
}

/** The arrangement the student left, as far as it still holds: whoever is not in the band or cannot do its job rests, and the student has a job. */
export function seatsOf(kept: Seats | undefined, members: readonly Member[]): Seats {
  if (!kept) return firstSeats(members);
  const seats = Object.fromEntries(JOBS.flatMap((job) => {
    const who = kept[job];
    return who !== undefined && canDo(members, who, job) && jobAt(kept, who) === job ? [[job, who]] : [];
  })) as Partial<Record<Job, Sitter>>;
  if (jobAt(seats, STUDENT) === null) seats[freeJobs(seats)[0] ?? 'tune'] = STUDENT;
  return seats;
}

/**
 * `who` takes `job`, or with null nobody does. Whoever had the job changes places with them when it can; else a musician rests, and
 * the student goes to the highest job that is free. Asked only for what `sittersFor` offers.
 */
export function seat(seats: Seats, job: Job, who: Sitter | null, members: readonly Member[]): Seats {
  const before = seats[job], next: Partial<Record<Job, Sitter>> = { ...seats };
  delete next[job];
  if (who === null || who === before) return who === before ? seats : next;
  const from = jobAt(seats, who);
  if (from !== null) delete next[from];
  next[job] = who;
  if (before !== undefined && from !== null && canDo(members, before, from)) next[from] = before;
  else if (before === STUDENT) next[freeJobs(next)[0]!] = STUDENT;
  return next;
}

/** Who may take `job` now, the student first, and null for nobody; the student always keeps a job of their own. */
export function sittersFor(seats: Seats, job: Job, members: readonly Member[]): (Sitter | null)[] {
  const students = seats[job] === STUDENT;
  const able = members.filter((m) => m.jobs.includes(job) && (!students || jobAt(seats, m.character) !== null || freeJobs(seats).length > 0)).map((m) => m.character);
  return [STUDENT, ...able, ...(students ? [] : [null])];
}

/** The seats as they are played: with `both` hands the student has the chords beside the tune, and whoever sat on them rests. */
export const playedSeats = (seats: Seats, both: boolean): Seats => (both && seats.tune === STUDENT ? { ...seats, chords: STUDENT } : seats);

/** The band in the student's room: the tune, who does which job, and whether the student plays the fuller part. */
export type BandRoom = NonNullable<NonNullable<WorldState['band']>['room']>;

/** The world with the band's room left so. */
export const keepRoom = (world: WorldState, room: BandRoom): WorldState => ({ ...world, band: { ...world.band, musicians: world.band?.musicians ?? {}, room } });
