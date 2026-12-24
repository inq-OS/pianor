/**
 * What a band plays under a piece the student reads (ft_1_81 rule 16, the first step of ft_1_83): notes by job, on the piece's
 * own ticks. A job is a part of the music and says nothing about who plays it: the screen gives each job to an instrument, a
 * character may take it later. Pure: `game/band/BandPlayer.ts` puts the score on the clock of the play.
 */

import type { Breath } from './playing.ts';
import type { Job } from './tune.ts';

/** The jobs in the band of a song, which has no second voice (ft_1_81 rule 16); a tune of the student's band has all four (`tune.ts`). */
export const SONG_JOBS = ['tune', 'chords', 'bass'] as const satisfies readonly Job[];

export interface BandNote {
  readonly job: Job;
  readonly midi: number;
  readonly velocity: number;
  /** Where it begins and ends on the played chart, in ticks and parts of one: a swung or strummed note lies between them, as it is heard. */
  readonly tick: number;
  readonly end: number;
}

/** What is handed over at once: a note to the instrument of its job, or a musician's breath, which joins its notes itself. */
export type Handed = BandNote | Breath;
/** In the order they begin. */
export type BandScore = readonly Handed[];

/** The jobs left to the band when the student takes one. */
export const jobsWithout = (taken: Job): Job[] => SONG_JOBS.filter((job) => job !== taken);
