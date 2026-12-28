/**
 * Who plays when (ft_1_83 rule 7, step 2): a tune goes round three times, and the student says in which rounds each musician plays,
 * so who begins, who joins and who ends. The student plays in all of them. Pure.
 */
import { STUDENT, type Seats } from './seats.ts';
import { JOBS, type Job } from './tune.ts';

/** `AX-3 provisional:` how often a tune goes round when somebody rests in one of them: a beginning, a middle and an end. */
export const ROUNDS = 3;

/** The rounds, counted from 0, in which the musician on a job is silent; a job without any plays in all. */
export type Rests = Readonly<Partial<Record<Job, readonly number[]>>>;

export const restsIn = (rests: Rests, job: Job, round: number): boolean => rests[job]?.includes(round) ?? false;

/** The musician on `job` plays in `round` where it rested, or rests where it played. */
export function flipRound(rests: Rests, job: Job, round: number): Rests {
  const { [job]: own = [], ...others } = rests;
  const next = own.includes(round) ? own.filter((r) => r !== round) : [...own, round].sort((a, b) => a - b);
  return next.length > 0 ? { ...others, [job]: next } : others;
}

/** Who plays in the round after `played` ones, the form beginning anew after its last: the student always, a musician unless it rests. */
export function seatsInRound(seats: Seats, rests: Rests, played: number): Seats {
  const round = played % ROUNDS;
  return Object.fromEntries(JOBS.flatMap((job) => {
    const who = seats[job];
    return who === undefined || (who !== STUDENT && restsIn(rests, job, round)) ? [] : [[job, who]];
  }));
}

/** How many rounds the tune as it is set has: one where the same play in all of them, for it would only be heard again. */
export function roundsOf(seats: Seats, rests: Rests): number {
  const first = seatsInRound(seats, rests, 0);
  return Array.from({ length: ROUNDS }, (_, round) => seatsInRound(seats, rests, round)).some((now) => JOBS.some((job) => now[job] !== first[job])) ? ROUNDS : 1;
}
