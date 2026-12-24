/**
 * When a character asks for a tune it taught again (ft_1_22.AC17): shortly before the student is likely to have forgotten it.
 * The days come from the recall schedule (core_15, FSRS), read anew from the day the tune was taught and its first whole play
 * of each later day, so nothing is stored (d092) and a play in the room counts as much as one for the character. Pure.
 */
import type { DayString, PieceId } from '../contracts';
import { PLAYED_WELL } from '../analysis/sectionPlan';
import { newSchedule, nextSchedule, type CardSchedule, type Rating } from '../recall/fsrs';

export interface TaughtTune {
  readonly piece: PieceId;
  readonly taughtOn: DayString;
  /** The first whole play of each day and the share of its notes right first try, oldest first. */
  readonly plays: readonly { readonly day: DayString; readonly share: number }[];
}

const noon = (day: DayString): string => `${day}T12:00:00.000Z`;

/** AX-3 provisional: every note right is good, a play well enough to count is hard, less is forgotten. */
const ratingOf = (share: number): Rating => (share >= 1 ? 3 : share >= PLAYED_WELL.accuracy ? 2 : 1);

/** The day the tune is asked for again; learning it counts as a first good answer. `retention` is the share still remembered then. */
export function tuneDueOn({ taughtOn, plays }: TaughtTune, retention: number): DayString {
  const taught = nextSchedule(newSchedule(noon(taughtOn)), 3, noon(taughtOn), retention);
  const last = plays.filter(({ day }) => day > taughtOn).reduce<CardSchedule>((s, { day, share }) => nextSchedule(s, ratingOf(share), noon(day), retention), taught);
  return last.due.slice(0, 10);
}

/** Of a character's tunes the one that has waited longest past its day, or null when none is due `today`. */
export function tuneDue(tunes: readonly TaughtTune[], today: DayString, retention: number): PieceId | null {
  const due = tunes.map((tune) => ({ piece: tune.piece, on: tuneDueOn(tune, retention) })).filter(({ on }) => on <= today);
  return due.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0))[0]?.piece ?? null;
}
