/**
 * The suggestions a student was shown (core_26 rules 4 and 5), one record a day it changed or was shown again: what keeps the
 * suggestion the same all day, lets one nobody takes rest, and tells real play whether it was any good (core_24). Kept in the
 * profile. Pure.
 */
import { z } from 'zod';
import { storedDaySchema, type DayString } from '../contracts';
import { shiftDay } from '../plans/give';
import { choosePiece, roundedStep, standingOf, SUGGEST_RULES, type OfferedPiece, type SuggestRules } from './nextPiece';

export const suggestedSchema = z.object({
  day: storedDaySchema,
  piece: z.string().min(1),
  /** How big a step it was then (`stepTo`), so a report can tell steps too big from steps too small. */
  step: z.number(),
  /** A known piece with stages still to win, as nothing new was left. */
  again: z.literal(true).exactOptional(),
  /** The student took it in hand while it was suggested: picked it, or played a note of it in learning. */
  taken: z.literal(true).exactOptional(),
});
export type Suggested = z.infer<typeof suggestedSchema>;

/** The most records kept, the oldest out first: about a year of days. */
export const MAX_SUGGESTED = 400;

/**
 * The pieces resting on `today`: shown on `restAfter` days in a row and not taken, until `restDays` days after the last of
 * them. Another piece's day between ends the row, and so does a rest.
 */
export function resting(log: readonly Suggested[], today: DayString, rules: SuggestRules = SUGGEST_RULES): Set<string> {
  const out = new Set<string>();
  let row = 0;
  log.forEach((s, i) => {
    const before = log[i - 1];
    row = s.taken ? 0 : before?.piece === s.piece && !before.taken && s.day <= shiftDay(before.day, rules.restDays) ? row + 1 : 1;
    if (row >= rules.restAfter && s.day < today && today <= shiftDay(s.day, rules.restDays)) out.add(s.piece);
  });
  return out;
}

/** Whether `piece` is today's suggestion and not taken yet: only looked at, it leaves the piece in hand as it is until a note of it is played. */
export function onlySuggested(log: readonly Suggested[], piece: string, today: DayString): boolean {
  const last = log.at(-1);
  return last?.piece === piece && last.day === today && !last.taken;
}

/** The log with today's suggestion marked as taken when `piece`, just taken in hand, is the one; the same log when not. */
export function withTaken(log: readonly Suggested[], piece: string, today: DayString): readonly Suggested[] {
  return onlySuggested(log, piece, today) ? [...log.slice(0, -1), { ...log.at(-1)!, taken: true }] : log;
}

export interface SuggestInput {
  readonly offered: readonly OfferedPiece[];
  /** The student's levels (`heldLevels`), and the ladders play or the placing round gives a level on. */
  readonly levels: Readonly<Record<string, number>>;
  readonly levelled: ReadonlySet<string>;
  /** The pieces learned, or played whole well enough (`knownShare`), and those with every stage won. */
  readonly known: ReadonlySet<string>;
  readonly won: ReadonlySet<string>;
  /** The pieces they know that are not offered: they tell where the student stands, and are never suggested. */
  readonly beside?: readonly OfferedPiece[] | undefined;
  readonly inHand?: string | undefined;
  /** The next part of the song the piece in hand belongs to, once that piece is won (ft_1_36 rule 15): it goes before every other piece. */
  readonly follows?: OfferedPiece | undefined;
  readonly log: readonly Suggested[];
  readonly today: DayString;
}

/**
 * Today's suggestion: the one shown already today while it can still be taken, so it does not jump about, else a new choice.
 * `log` is the log to keep, the same one when nothing changed. Null when no piece is left to suggest.
 */
export function suggestToday(input: SuggestInput, rules: SuggestRules = SUGGEST_RULES): { readonly shown: Suggested; readonly log: readonly Suggested[] } | null {
  const { offered, known, won, inHand, log, today } = input;
  const last = log.at(-1);
  // a song begun goes on part by part, unless the student left that part lying for days
  const { follows } = input, rest = resting(log, today, rules);
  const standing = standingOf({ levels: input.levels, levelled: input.levelled, offered, known, beside: input.beside }, rules);
  if (follows !== undefined && !rest.has(follows.id)) {
    if (last?.day === today && last.piece === follows.id) return { shown: last, log };
    const shown: Suggested = { day: today, piece: follows.id, step: roundedStep(follows, standing, rules) };
    return { shown, log: [...log, shown].slice(-MAX_SUGGESTED) };
  }
  if (last?.day === today && last.piece !== inHand && !won.has(last.piece) && (last.again || !known.has(last.piece)) && offered.some((p) => p.id === last.piece)) return { shown: last, log };
  const choice = choosePiece({ offered, standing, known, won, inHand, resting: rest }, rules);
  if (choice === null) return null;
  const shown: Suggested = { day: today, ...choice };
  return { shown, log: [...log, shown].slice(-MAX_SUGGESTED) };
}

/**
 * Whether the piece in hand is being worked on, so nothing else is suggested: some stage is still to win, and it was taken in
 * hand (`since`) or last practised, in any stage, within `workDays` days.
 */
export function workedOn(hand: { readonly since?: DayString | undefined; readonly lastDay: DayString | null; readonly won: boolean }, today: DayString, rules: SuggestRules = SUGGEST_RULES): boolean {
  return !hand.won && [hand.since, hand.lastDay].some((day) => day && today <= shiftDay(day, rules.workDays));
}

