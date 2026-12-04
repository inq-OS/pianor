/**
 * The recall schedule (core_15 rule 2, d327): FSRS through `ts-fsrs`, the one file that imports it, so the rest of the code
 * reads a card's schedule as plain saved values (`CardSchedule`, the `fsrs` part of the contract `RecallCard`). The scheduler
 * runs without learning steps (a card is asked at most once a day, never again ten minutes later) and without fuzz (the same
 * answers give the same days). `AX-3 provisional:` FSRS's default parameters; fitting them to the player's own review log is
 * slice 4. Time is the caller's (ISO strings), never the wall clock. Pure: no DOM, no engine.
 */
import { fsrs, generatorParameters, State, type Card, type FSRS, type Grade } from 'ts-fsrs';

/** Again, hard, good, easy: derived from what was played, never asked of the student (rule 3). */
export type Rating = 1 | 2 | 3 | 4;

/** A card's memory as saved: due time, FSRS stability (days) and difficulty, reviews, lapses and the last review's time. */
export interface CardSchedule {
  readonly due: string;
  readonly stability: number;
  readonly difficulty: number;
  readonly reps: number;
  readonly lapses: number;
  readonly last?: string;
}

const schedulers = new Map<number, FSRS>();

/** The scheduler for a recall target (0.9 is 90 percent), made once. */
function scheduler(retention: number): FSRS {
  let made = schedulers.get(retention);
  if (!made) {
    made = fsrs(generatorParameters({ request_retention: retention, enable_short_term: false, enable_fuzz: false }));
    schedulers.set(retention, made);
  }
  return made;
}

/** The saved values as a ts-fsrs card: never reviewed is New; without learning steps, every reviewed card is in Review. */
function toCard(s: CardSchedule): Card {
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    elapsed_days: 0,
    scheduled_days: s.last ? Math.max(0, Math.round((Date.parse(s.due) - Date.parse(s.last)) / 86_400_000)) : 0,
    learning_steps: 0,
    reps: s.reps,
    lapses: s.lapses,
    state: s.reps === 0 ? State.New : State.Review,
    ...(s.last ? { last_review: new Date(s.last) } : {}),
  };
}

/** A card never reviewed, first due at `due`. */
export function newSchedule(due: string): CardSchedule {
  return { due, stability: 0, difficulty: 0, reps: 0, lapses: 0 };
}

/** The schedule after a review at `at` rated `rating`; a time before the last review (a clock set back) counts as the last review's. */
export function nextSchedule(s: CardSchedule, rating: Rating, at: string, retention: number): CardSchedule {
  const when = s.last && Date.parse(at) < Date.parse(s.last) ? s.last : at;
  const { card } = scheduler(retention).next(toCard(s), new Date(when), rating as Grade);
  return { due: card.due.toISOString(), stability: card.stability, difficulty: card.difficulty, reps: card.reps, lapses: card.lapses, last: when };
}

/** The chance the card is recalled at `at` (FSRS retrievability, 0..1): core_14's recall strength; 0 before the first review. */
export function retrievability(s: CardSchedule, at: string): number {
  if (s.reps === 0 || !s.last) return 0;
  return scheduler(0.9).get_retrievability(toCard(s), new Date(Math.max(Date.parse(at), Date.parse(s.last))), false);
}
