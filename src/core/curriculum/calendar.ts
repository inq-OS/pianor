/**
 * The teacher's calendar of one player (ft_1_26.AC4): a month's days, what stands on each (deadlines, tests, her lessons and
 * notes), and her entries put on, changed and taken off. Pure; the entries are the curriculum's `calendar`.
 */
import type { DayString, PieceId } from '../contracts';
import type { Assignment } from '../plans/assignment';
import { HELPERS_PLAN_ID } from '../plans/helper';
import { playerAssignments } from '../plans/give';
import { isTestDay } from '../island/teacher';
import type { CalendarEntry, Curriculum } from './curriculum';
import { dayNumber } from './evaluate';

const DAY_MS = 86_400_000;
const dayAt = (n: number): DayString => new Date(n * DAY_MS).toISOString().slice(0, 10);

/** Her own words on a day are at most this long. */
export const MAX_ENTRY_TEXT = 120;

/** The month of `day`, or of the day `by` months on, as its first day. */
export function monthOf(day: DayString, by = 0): DayString {
  const [y, m] = day.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 10);
}

/** The weeks that show the month of `day`, Monday first, whole: with the days of the months before and after that they hold. */
export function monthWeeks(day: DayString): DayString[][] {
  const first = dayNumber(monthOf(day)), next = dayNumber(monthOf(day, 1));
  // day 0 of the Unix epoch was a Thursday, three days after a Monday
  const monday = first - ((((first + 3) % 7) + 7) % 7);
  const weeks: DayString[][] = [];
  for (let n = monday; n < next; n += 7) weeks.push(Array.from({ length: 7 }, (_, i) => dayAt(n + i)));
  return weeks;
}

/** An entry of hers, with its place in the calendar. */
export interface OwnEntry {
  readonly at: number;
  readonly kind: 'lesson' | 'note';
  readonly text: string;
}

export interface CalendarDay {
  /** The pieces due that day. */
  readonly due: readonly PieceId[];
  /** The plans and lessons given to the player that are due that day; a helper has its own days and page. */
  readonly given: readonly Assignment[];
  /** The tests ordered or asked for, by time, and the weekly test day (no time, no piece). */
  readonly tests: readonly { readonly time?: string; readonly piece?: PieceId }[];
  /** Her lessons, then her notes, as she put them on. */
  readonly own: readonly OwnEntry[];
}

/** What stands on `day` for `player`. A weekly test day is shown from `today` on: which days they were before is not kept. */
export function calendarDay(curriculum: Curriculum, day: DayString, today: DayString, player: string): CalendarDay {
  const entries = curriculum.calendar.map((entry, at) => ({ entry, at })).filter(({ entry }) => entry.day === day);
  const ordered = entries.filter(({ entry }) => entry.kind === 'test')
    .map(({ entry: { time, piece } }) => ({ ...(time === undefined ? {} : { time }), ...(piece === undefined ? {} : { piece }) }))
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
  const due = [
    ...curriculum.pieces.filter((p) => p.deadline === day).map((p) => p.piece),
    ...entries.flatMap(({ entry }) => (entry.kind === 'deadline' && entry.piece !== undefined ? [entry.piece] : [])),
  ];
  const own = (kind: OwnEntry['kind']) => entries.filter(({ entry }) => entry.kind === kind).map(({ entry, at }) => ({ at, kind, text: entry.text ?? '' }));
  return {
    due: [...new Set(due)],
    given: playerAssignments(curriculum, player).filter((a) => a.due === day && a.plan !== HELPERS_PLAN_ID),
    tests: [...(day >= today && isTestDay(curriculum, day) ? [{}] : []), ...ordered],
    own: [...own('lesson'), ...own('note')],
  };
}

const cleaned = (text: string): string => text.trim().replace(/\s+/g, ' ').slice(0, MAX_ENTRY_TEXT);
const entryOf = (day: DayString, kind: OwnEntry['kind'], text: string): CalendarEntry => ({ day, kind, ...(text === '' ? {} : { text }) });

/** A lesson or a note put on `day`. A lesson needs no words; a note without any changes nothing. */
export function addEntry(curriculum: Curriculum, day: DayString, kind: OwnEntry['kind'], text: string): Curriculum {
  const words = cleaned(text);
  if (kind === 'note' && words === '') return curriculum;
  return { ...curriculum, calendar: [...curriculum.calendar, entryOf(day, kind, words)] };
}

/** New words for her entry at place `at`; a note left without any is taken off. */
export function editEntry(curriculum: Curriculum, at: number, text: string): Curriculum {
  const old = curriculum.calendar[at];
  if (old === undefined || (old.kind !== 'lesson' && old.kind !== 'note')) return curriculum;
  const words = cleaned(text);
  if (old.kind === 'note' && words === '') return removeEntry(curriculum, at);
  const { kind, day } = old;
  return { ...curriculum, calendar: curriculum.calendar.map((entry, i) => (i === at ? entryOf(day, kind, words) : entry)) };
}

/** Her entry at place `at` taken off; a test or a deadline there stays, since the page of its own sets it. */
export function removeEntry(curriculum: Curriculum, at: number): Curriculum {
  const old = curriculum.calendar[at];
  if (old === undefined || (old.kind !== 'lesson' && old.kind !== 'note')) return curriculum;
  return { ...curriculum, calendar: curriculum.calendar.filter((_, i) => i !== at) };
}

/** Where the entry that was `was`, at place `at`, stands now; its own words may have been changed since, which keeps its place. -1 when it is gone. */
export function placeOf(curriculum: Curriculum, was: CalendarEntry, at: number, count: number): number {
  const now = curriculum.calendar.indexOf(was);
  return now >= 0 ? now : curriculum.calendar.length >= count ? at : -1;
}

/** An entry taken off, put back at the place it had. */
export function restoreEntry(curriculum: Curriculum, at: number, entry: CalendarEntry): Curriculum {
  return { ...curriculum, calendar: [...curriculum.calendar.slice(0, at), entry, ...curriculum.calendar.slice(at)] };
}

/** The lesson a new one starts from: the newest up to `today` with words in it, or null. */
export function lastLesson(curriculum: Curriculum, today: DayString): { day: DayString; text: string } | null {
  let last: { day: DayString; text: string } | null = null;
  for (const { kind, day, text } of curriculum.calendar) {
    if (kind === 'lesson' && text !== undefined && day <= today && (last === null || day >= last.day)) last = { day, text };
  }
  return last;
}
