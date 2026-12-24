/**
 * What a band plays under a piece the student reads (ft_1_81 rule 16, the first step of ft_1_83): notes by job, on the piece's
 * own ticks. A job is a part of the music and says nothing about who plays it: the screen gives each job to an instrument, a
 * character may take it later. Pure: `game/band/BandPlayer.ts` puts the score on the clock of the play.
 */

/** The parts a band shares out. */
export const JOBS = ['tune', 'chords', 'bass'] as const;
export type Job = (typeof JOBS)[number];

export interface BandNote {
  readonly job: Job;
  readonly midi: number;
  readonly velocity: number;
  /** Where it begins and ends on the played chart, in ticks and parts of one: a swung or strummed note lies between them, as it is heard. */
  readonly tick: number;
  readonly end: number;
}

/** In the order they begin. */
export type BandScore = readonly BandNote[];

/** The jobs left to the band when the student takes one. */
export const jobsWithout = (taken: Job): Job[] => JOBS.filter((job) => job !== taken);
