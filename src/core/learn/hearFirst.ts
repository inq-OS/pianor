import { START_PROGRESS, type LearnProgress, type LearnSettings } from './progress';

/** Whether a new piece sounds once before it is learned (ft_1_32 rule 25): unless the teacher switched it off for the player. */
export function hearFirstOn(settings: Pick<LearnSettings, 'hearFirst'>): boolean {
  return settings.hearFirst !== false;
}

/** What decides whether a piece sounds now. */
export interface HearFirstFacts {
  readonly piece: string;
  readonly settings: Pick<LearnSettings, 'hearFirst'>;
  /** Where the player is in learning the piece. */
  readonly progress: LearnProgress;
  /** The pieces already played to the player this way, whether to their end or not. */
  readonly heard: readonly string[];
  /** How many times the player played the piece to its end outside learning. */
  readonly completions: number;
}

/**
 * Whether the whole piece is played to the student as it is opened in Learn (ft_1_32 rule 25): once a piece, only before its
 * learning began. `AX-3 provisional:` a piece the student has played to its end is known by ear, so it is not played either.
 */
export function hearsFirst({ piece, settings, progress, heard, completions }: HearFirstFacts): boolean {
  const begun = progress.lastDay !== START_PROGRESS.lastDay || progress.step > START_PROGRESS.step || progress.learnedAt !== undefined;
  return hearFirstOn(settings) && !begun && completions === 0 && !heard.includes(piece);
}
